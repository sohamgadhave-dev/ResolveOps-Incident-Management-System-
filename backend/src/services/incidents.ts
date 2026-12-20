import type { ClientSession } from 'mongoose';
import {
  assertAccess,
  assertTransition,
  deadlineFor,
  slaState,
  type Actor,
  type Priority,
} from '../domain/incident.js';
import type { IncidentData } from '../models/incident.js';
import { IncidentRepository } from '../repositories/incidents.js';
import type { UsersRepository } from '../repositories/users.js';
import { AppError } from '../utils/errors.js';
import {
  createIncidentSchema,
  editIncidentSchema,
  assignSchema,
  resolveSchema,
  listSchema,
} from '../validators/incident.js';
import { z } from 'zod';

export class IncidentService {
  constructor(
    private repo: IncidentRepository,
    private users: UsersRepository,
    private clock: () => Date = () => new Date(),
  ) {}
  async get(actor: Actor, id: string, session?: ClientSession) {
    const incident = await this.repo.find(id, session);
    if (!incident) throw new AppError(404, 'NOT_FOUND', 'Incident not found');
    assertAccess(actor, incident);
    return incident;
  }
  present(incident: IncidentData) {
    return {
      ...incident,
      embedding: undefined,
      embeddingModel: undefined,
      slaState: slaState(incident, this.clock()),
    };
  }
  async create(actor: Actor, input: unknown) {
    if (actor.role !== 'REPORTER')
      throw new AppError(403, 'FORBIDDEN', 'Permission denied');
    const data = createIncidentSchema.parse(input);
    const now = this.clock();
    const incidentId = await this.repo.nextId(now);
    return this.repo.transaction(async (session) => {
      const incident = await this.repo.create(
        {
          ...data,
          incidentId,
          reporterId: actor.id,
          assignedEngineerId: null,
          status: 'OPEN',
          slaDeadline: deadlineFor(now, data.priority),
          slaBreachedAt: null,
          isEscalated: false,
          escalatedAt: null,
          acknowledgedAt: null,
          resolvedAt: null,
          closedAt: null,
          rootCause: null,
          resolutionSummary: null,
          resolutionHistory: [],
          aiAnalysisStatus: 'NOT_STARTED',
          version: 0,
          createdAt: now,
          updatedAt: now,
        },
        session,
      );
      await this.log(session, actor.id, incidentId, 'INCIDENT_CREATED');
      return this.present(incident);
    });
  }
  async list(actor: Actor, input: unknown) {
    const query = listSchema.parse(input);
    if (query.engineerId && actor.role !== 'ADMIN')
      throw new AppError(
        403,
        'FORBIDDEN',
        'Engineer filter requires administrator access',
      );
    if (query.from && query.to && query.from > query.to)
      throw new AppError(400, 'INVALID_RANGE', 'Invalid date range');
    const result = await this.repo.list(actor, query);
    return { ...result, items: result.items.map((item) => this.present(item)) };
  }
  private async log(
    session: ClientSession,
    actorId: string,
    entityId: string,
    action: string,
    previousValue?: unknown,
    newValue?: unknown,
  ) {
    await this.repo.audit(
      {
        entityType: 'INCIDENT',
        entityId,
        actorId,
        action,
        previousValue,
        newValue,
      },
      session,
    );
  }
  private async change(
    actor: Actor,
    id: string,
    action:
      string | ((previous: IncidentData, current: IncidentData) => string),
    apply: (incident: IncidentData) => Partial<IncidentData>,
  ) {
    return this.repo.transaction(async (session) => {
      const incident = await this.get(actor, id, session);
      const changes = apply(incident);
      const updated = await this.repo.update(
        id,
        incident.version,
        changes,
        session,
      );
      if (!incident.slaBreachedAt && updated.slaBreachedAt) {
        await this.repo.audit(
          {
            entityType: 'INCIDENT',
            entityId: id,
            actorId: 'SYSTEM',
            action: 'SLA_BREACHED',
            eventKey: 'sla:' + id,
          },
          session,
        );
      }
      const auditAction =
        typeof action === 'string' ? action : action(incident, updated);
      await this.log(
        session,
        actor.id,
        id,
        auditAction,
        {
          status: incident.status,
          priority: incident.priority,
          assignedEngineerId: incident.assignedEngineerId,
        },
        {
          status: updated.status,
          priority: updated.priority,
          assignedEngineerId: updated.assignedEngineerId,
        },
      );
      return this.present(updated);
    });
  }
  private admin(actor: Actor) {
    if (actor.role !== 'ADMIN')
      throw new AppError(403, 'FORBIDDEN', 'Administrator access required');
  }
  async edit(actor: Actor, id: string, input: unknown) {
    this.admin(actor);
    const changes = editIncidentSchema.parse(input);
    return this.change(actor, id, 'INCIDENT_EDITED', (i) => {
      if (i.status === 'CLOSED')
        throw new AppError(
          409,
          'INVALID_STATE',
          'Closed incidents cannot be edited',
        );
      return changes;
    });
  }
  async assign(actor: Actor, id: string, input: unknown) {
    this.admin(actor);
    const { engineerId } = assignSchema.parse(input);
    const engineer = await this.users.findById(engineerId);
    if (!engineer?.isActive || engineer.role !== 'ENGINEER')
      throw new AppError(400, 'INVALID_ENGINEER', 'Select an active engineer');
    return this.change(
      actor,
      id,
      (previous, current) =>
        previous.assignedEngineerId &&
        previous.assignedEngineerId !== current.assignedEngineerId
          ? 'ENGINEER_REASSIGNED'
          : 'ENGINEER_ASSIGNED',
      (i) => {
        if (['RESOLVED', 'CLOSED'].includes(i.status))
          throw new AppError(
            409,
            'INVALID_STATE',
            'Cannot assign a resolved or closed incident',
          );
        const status =
          i.status === 'OPEN' || i.status === 'REOPENED'
            ? 'ASSIGNED'
            : i.status;
        if (status !== i.status) assertTransition(i.status, status);
        return { assignedEngineerId: engineerId, status };
      },
    );
  }
  async priority(actor: Actor, id: string, priority: Priority) {
    this.admin(actor);
    return this.change(actor, id, 'PRIORITY_CHANGED', (i) => {
      if (['RESOLVED', 'CLOSED'].includes(i.status))
        throw new AppError(
          409,
          'INVALID_STATE',
          'Resolved incidents cannot be reprioritized',
        );
      return { priority, slaDeadline: deadlineFor(i.createdAt, priority) };
    });
  }
  async start(actor: Actor, id: string) {
    return this.change(actor, id, 'STATUS_CHANGED', (i) => {
      if (actor.role !== 'ENGINEER' || actor.id !== i.assignedEngineerId)
        throw new AppError(403, 'FORBIDDEN', 'Assigned engineer required');
      assertTransition(i.status, 'IN_PROGRESS');
      return {
        status: 'IN_PROGRESS',
        acknowledgedAt: i.acknowledgedAt ?? this.clock(),
      };
    });
  }
  async resolve(actor: Actor, id: string, input: unknown) {
    const data = resolveSchema.parse(input);
    return this.change(actor, id, 'INCIDENT_RESOLVED', (i) => {
      if (actor.role !== 'ENGINEER' || actor.id !== i.assignedEngineerId)
        throw new AppError(403, 'FORBIDDEN', 'Assigned engineer required');
      assertTransition(i.status, 'RESOLVED');
      const now = this.clock();
      const breach =
        i.slaBreachedAt ?? (now >= i.slaDeadline ? i.slaDeadline : null);
      return {
        status: 'RESOLVED',
        rootCause: data.rootCause,
        resolutionSummary: data.resolutionSummary,
        resolvedAt: now,
        slaBreachedAt: breach,
        isEscalated: false,
        resolutionHistory: [
          ...i.resolutionHistory,
          {
            rootCause: data.rootCause,
            summary: data.resolutionSummary,
            resolvedAt: now,
            resolvedBy: actor.id,
          },
        ],
      };
    });
  }
  async reopen(actor: Actor, id: string) {
    return this.change(actor, id, 'INCIDENT_REOPENED', (i) => {
      if (
        actor.role !== 'ADMIN' &&
        !(actor.role === 'REPORTER' && actor.id === i.reporterId)
      )
        throw new AppError(403, 'FORBIDDEN', 'Permission denied');
      assertTransition(i.status, 'REOPENED');
      return {
        status: 'REOPENED',
        resolvedAt: null,
        closedAt: null,
        rootCause: null,
        resolutionSummary: null,
      };
    });
  }
  async close(actor: Actor, id: string) {
    return this.change(actor, id, 'INCIDENT_CLOSED', (i) => {
      if (
        actor.role !== 'ADMIN' &&
        !(actor.role === 'REPORTER' && actor.id === i.reporterId)
      )
        throw new AppError(403, 'FORBIDDEN', 'Permission denied');
      assertTransition(i.status, 'CLOSED');
      return { status: 'CLOSED', closedAt: this.clock() };
    });
  }
}
export const priorityInput = z
  .object({ priority: z.enum(['P1', 'P2', 'P3', 'P4']) })
  .strict();
export const statusInput = z
  .object({ status: z.literal('IN_PROGRESS') })
  .strict();
export const incidentIdInput = z.string().regex(/^INC-\d{4}-\d{4,}$/);
