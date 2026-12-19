import { z } from 'zod';
import { CommentModel } from '../models/comment.js';
import { AuditModel } from '../models/audit.js';
import type { Actor } from '../domain/incident.js';
import type { IncidentService } from './incidents.js';
import { IncidentRepository } from '../repositories/incidents.js';

const pageSchema = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();
const auditQuery = pageSchema.extend({
  entityId: z.string().max(80).optional(),
  action: z.string().max(80).optional(),
});
export class CollaborationService {
  constructor(
    private incidents: IncidentService,
    private repo: IncidentRepository,
  ) {}
  async addComment(actor: Actor, id: string, input: unknown) {
    const { content } = z
      .object({ content: z.string().trim().min(1).max(4000) })
      .strict()
      .parse(input);
    return this.repo.transaction(async (session) => {
      await this.incidents.get(actor, id, session);
      const [comment] = await CommentModel.create(
        [{ incidentId: id, authorId: actor.id, content }],
        { session },
      );
      await this.repo.audit(
        {
          entityType: 'INCIDENT',
          entityId: id,
          actorId: actor.id,
          action: 'COMMENT_ADDED',
        },
        session,
      );
      return comment!.toObject();
    });
  }
  async comments(actor: Actor, id: string, input: unknown) {
    await this.incidents.get(actor, id);
    const { page, limit } = pageSchema.parse(input);
    const [items, total] = await Promise.all([
      CommentModel.find({ incidentId: id })
        .sort({ createdAt: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      CommentModel.countDocuments({ incidentId: id }),
    ]);
    return { items, total, page, limit };
  }
  async activity(actor: Actor, id: string, input: unknown) {
    await this.incidents.get(actor, id);
    return this.events(
      { entityType: 'INCIDENT', entityId: id },
      pageSchema.parse(input),
    );
  }
  async audit(actor: Actor, input: unknown) {
    if (actor.role !== 'ADMIN')
      throw new Error('Administrator access required');
    const { entityId, action, ...page } = auditQuery.parse(input);
    return this.events(
      { ...(entityId ? { entityId } : {}), ...(action ? { action } : {}) },
      page,
    );
  }
  private async events(
    filter: { entityType?: string; entityId?: string; action?: string },
    { page, limit }: { page: number; limit: number },
  ) {
    const [items, total] = await Promise.all([
      AuditModel.find(filter)
        .sort({ createdAt: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditModel.countDocuments(filter),
    ]);
    return { items, total, page, limit };
  }
}
