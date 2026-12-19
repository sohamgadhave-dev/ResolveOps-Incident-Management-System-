import { describe, expect, it } from 'vitest';
import {
  assertTransition,
  canAccess,
  deadlineFor,
  slaState,
} from '../src/domain/incident.js';
import { escapeRegex } from '../src/repositories/incidents.js';
import { IncidentService } from '../src/services/incidents.js';
import type { IncidentRepository } from '../src/repositories/incidents.js';
import type { UsersRepository } from '../src/repositories/users.js';
import type { IncidentData } from '../src/models/incident.js';

const reporter = { id: 'a'.repeat(24), role: 'REPORTER' as const };
const engineer = { id: 'b'.repeat(24), role: 'ENGINEER' as const };
const admin = { id: 'c'.repeat(24), role: 'ADMIN' as const };
const now = new Date('2026-01-01T00:00:00Z');
function setup() {
  const records = new Map<string, IncidentData>();
  const events: string[] = [];
  const repo = {
    transaction: async (fn: (session: object) => Promise<unknown>) => fn({}),
    nextId: async () => 'INC-2026-0001',
    create: async (data: IncidentData) => {
      records.set(data.incidentId, data);
      return data;
    },
    find: async (id: string) => records.get(id) ?? null,
    update: async (
      id: string,
      version: number,
      changes: Partial<IncidentData>,
    ) => {
      const old = records.get(id)!;
      if (old.version !== version) throw new Error('Conflict');
      const updated = { ...old, ...changes, version: version + 1 };
      records.set(id, updated);
      return updated;
    },
    audit: async (event: { action: string }) => {
      events.push(event.action);
    },
  };
  const users = {
    findById: async (id: string) =>
      id === engineer.id ? { ...engineer, isActive: true } : null,
  };
  return {
    service: new IncidentService(
      repo as unknown as IncidentRepository,
      users as unknown as UsersRepository,
      () => now,
    ),
    events,
  };
}
const input = {
  title: 'Payment API failure',
  description: 'Payment requests are failing for all users.',
  affectedService: 'Payments',
  category: 'API_FAILURE',
  priority: 'P1',
};
describe('incident rules', () => {
  it('calculates deadlines for each priority and displays SLA states', () => {
    for (const [priority, hours] of [
      ['P1', 2],
      ['P2', 8],
      ['P3', 24],
      ['P4', 72],
    ] as const) {
      expect(deadlineFor(now, priority).getTime() - now.getTime()).toBe(
        hours * 3600000,
      );
    }
    const incident = {
      createdAt: now,
      slaDeadline: deadlineFor(now, 'P1'),
      status: 'OPEN' as const,
      slaBreachedAt: null,
    };
    expect(slaState(incident, now)).toBe('ON_TRACK');
    expect(slaState(incident, new Date('2026-01-01T01:40:00Z'))).toBe(
      'DUE_SOON',
    );
    expect(slaState(incident, new Date('2026-01-01T02:00:00Z'))).toBe(
      'OVERDUE',
    );
  });
  it('rejects invalid transitions and scopes access', () => {
    expect(() => assertTransition('OPEN', 'RESOLVED')).toThrow();
    expect(
      canAccess(reporter, {
        reporterId: reporter.id,
        assignedEngineerId: engineer.id,
      }),
    ).toBe(true);
    expect(
      canAccess(engineer, {
        reporterId: reporter.id,
        assignedEngineerId: null,
      }),
    ).toBe(false);
  });
  it('escapes search metacharacters', () => {
    expect(new RegExp(escapeRegex('API (503).*')).test('API (503).*')).toBe(
      true,
    );
    expect(new RegExp(escapeRegex('API (503).*')).test('API 503 error')).toBe(
      false,
    );
  });
  it('assigns, investigates, resolves and preserves history on reopening', async () => {
    const { service, events } = setup();
    const created = await service.create(reporter, input);
    const id = created.incidentId;
    await expect(service.start(engineer, id)).rejects.toThrow();
    await expect(
      service.assign(admin, id, { engineerId: 'd'.repeat(24) }),
    ).rejects.toThrow();
    await service.assign(admin, id, { engineerId: engineer.id });
    await service.start(engineer, id);
    await expect(
      service.resolve(engineer, id, { rootCause: '', resolutionSummary: '' }),
    ).rejects.toThrow();
    await service.resolve(engineer, id, {
      rootCause: 'Dependency unavailable',
      resolutionSummary: 'Restored dependency health',
    });
    const reopened = await service.reopen(reporter, id);
    expect(reopened.status).toBe('REOPENED');
    expect(reopened.resolutionHistory).toHaveLength(1);
    expect(events).toEqual([
      'INCIDENT_CREATED',
      'ENGINEER_ASSIGNED',
      'STATUS_CHANGED',
      'INCIDENT_RESOLVED',
      'INCIDENT_REOPENED',
    ]);
  });
  it('protects incident records from other reporters and engineers', async () => {
    const { service } = setup();
    const created = await service.create(reporter, input);
    await expect(
      service.get({ id: 'd'.repeat(24), role: 'REPORTER' }, created.incidentId),
    ).rejects.toThrow();
    await expect(service.get(engineer, created.incidentId)).rejects.toThrow();
  });
});
