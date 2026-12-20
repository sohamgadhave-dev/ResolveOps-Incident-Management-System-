import mongoose, { type ClientSession, type QueryFilter } from 'mongoose';
import {
  IncidentModel,
  CounterModel,
  type IncidentData,
} from '../models/incident.js';
import { AuditModel } from '../models/audit.js';
import type { AuditData } from '../models/audit.js';
import type { Actor } from '../domain/incident.js';
import type { z } from 'zod';
import type { listSchema } from '../validators/incident.js';
import { AppError } from '../utils/errors.js';

export type IncidentQuery = z.infer<typeof listSchema>;
export function accessFilter(actor: Actor) {
  return actor.role === 'ADMIN'
    ? {}
    : actor.role === 'REPORTER'
      ? { reporterId: actor.id }
      : { assignedEngineerId: actor.id };
}
export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
export class IncidentRepository {
  async transaction<T>(work: (session: ClientSession) => Promise<T>) {
    return mongoose.connection.transaction(work);
  }
  async nextId(now: Date) {
    const year = String(now.getUTCFullYear());
    const counter = await CounterModel.findOneAndUpdate(
      { _id: year },
      { $inc: { sequence: 1 } },
      { upsert: true, returnDocument: 'after' },
    );
    return 'INC-' + year + '-' + String(counter!.sequence).padStart(4, '0');
  }
  async create(data: IncidentData, session: ClientSession) {
    const [doc] = await IncidentModel.create([data], { session });
    return doc!.toObject();
  }
  async find(id: string, session?: ClientSession) {
    return IncidentModel.findOne({ incidentId: id })
      .session(session ?? null)
      .lean<IncidentData>();
  }
  async update(
    id: string,
    version: number,
    changes: Partial<IncidentData>,
    session: ClientSession,
  ) {
    const doc = await IncidentModel.findOneAndUpdate(
      { incidentId: id, version },
      { $set: changes, $inc: { version: 1 } },
      { returnDocument: 'after', runValidators: true, session },
    ).lean<IncidentData>();
    if (!doc)
      throw new AppError(
        409,
        'CONFLICT',
        'Incident changed. Refresh and retry.',
      );
    return doc;
  }
  async audit(data: Omit<AuditData, 'createdAt'>, session: ClientSession) {
    await AuditModel.create([{ ...data, createdAt: new Date() }], { session });
  }
  async list(actor: Actor, query: IncidentQuery) {
    const filter: QueryFilter<IncidentData> = { ...accessFilter(actor) };
    for (const key of ['category', 'priority', 'status'] as const)
      if (query[key]) filter[key] = query[key];
    if (query.engineerId && actor.role === 'ADMIN')
      filter.assignedEngineerId = query.engineerId;
    if (query.search)
      filter.$or = [
        { title: { $regex: escapeRegex(query.search), $options: 'i' } },
        { incidentId: { $regex: escapeRegex(query.search), $options: 'i' } },
      ];
    if (query.from || query.to)
      filter.createdAt = {
        ...(query.from ? { $gte: new Date(query.from) } : {}),
        ...(query.to ? { $lte: new Date(query.to) } : {}),
      };
    const sort =
      query.sort === 'oldest'
        ? { createdAt: 1 as const }
        : { createdAt: -1 as const };
    // Priority codes sort lexically in their severity order.
    const order =
      query.sort === 'priority'
        ? { priority: 1 as const, createdAt: -1 as const }
        : sort;
    const [items, total] = await Promise.all([
      IncidentModel.find(filter)
        .sort(order)
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean<IncidentData[]>(),
      IncidentModel.countDocuments(filter),
    ]);
    return { items, total, page: query.page, limit: query.limit };
  }
}
