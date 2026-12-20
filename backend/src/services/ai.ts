import { z } from 'zod';
import { IncidentModel } from '../models/incident.js';
import { KnowledgeModel } from '../models/knowledge.js';
import { AnalysisModel } from '../models/analysis.js';
import { AuditModel } from '../models/audit.js';
import {
  accessFilter,
  escapeRegex,
  type IncidentRepository,
} from '../repositories/incidents.js';
import type { IncidentService } from './incidents.js';
import type { Actor } from '../domain/incident.js';
import type { IncidentData } from '../models/incident.js';
import {
  analysisSchema,
  filterBySimilarity,
  recommendationSchema,
  sanitize,
  type AiProvider,
} from '../integrations/ai.js';
import { AppError } from '../utils/errors.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const draftSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(10).max(10000),
    affectedService: z.string().trim().max(160).optional(),
  })
  .strict();
const content = (
  i: Pick<IncidentData, 'title' | 'description' | 'affectedService'>,
) => sanitize(i.title + '\n' + i.description + '\n' + i.affectedService);
export function validateSources(ids: string[], allowed: string[]) {
  if (ids.some((id) => !allowed.includes(id)))
    throw new AppError(
      502,
      'INVALID_AI_SOURCE',
      'AI returned an unverified source',
    );
  return [...new Set(ids)];
}
export class AiService {
  constructor(
    private provider: AiProvider,
    private incidents: IncidentService,
    private repo: IncidentRepository,
    private threshold = 0.75,
  ) {}
  private async audit(id: string, actor: string, action: string) {
    await AuditModel.create({
      entityType: 'INCIDENT',
      entityId: id,
      actorId: actor,
      action,
    });
  }
  async analyze(actor: Actor, id: string) {
    const incident = await this.incidents.get(actor, id);
    const claimed = await IncidentModel.findOneAndUpdate(
      {
        incidentId: id,
        $or: [
          { aiAnalysisStatus: { $ne: 'PROCESSING' } },
          { updatedAt: { $lt: new Date(Date.now() - 120000) } },
        ],
      },
      { $set: { aiAnalysisStatus: 'PROCESSING' }, $inc: { version: 1 } },
      { returnDocument: 'after' },
    );
    if (!claimed)
      throw new AppError(409, 'AI_PROCESSING', 'Analysis is already running');
    try {
      const data = analysisSchema.parse(
        await this.provider.analyze(content(incident)),
      );
      await this.repo.transaction(async (session) => {
        await AnalysisModel.create(
          [
            {
              incidentId: id,
              kind: 'ANALYSIS',
              data,
              modelIdentifier: this.provider.model,
            },
          ],
          { session },
        );
        await IncidentModel.updateOne(
          { incidentId: id },
          { $set: { aiAnalysisStatus: 'COMPLETED' }, $inc: { version: 1 } },
          { session },
        );
        await this.repo.audit(
          {
            entityType: 'INCIDENT',
            entityId: id,
            actorId: actor.id,
            action: 'AI_ANALYSIS_COMPLETED',
          },
          session,
        );
      });
      return data;
    } catch (error) {
      await IncidentModel.updateOne(
        { incidentId: id },
        { $set: { aiAnalysisStatus: 'FAILED' }, $inc: { version: 1 } },
      );
      if (error instanceof AppError) throw error;
      throw new AppError(
        503,
        'AI_UNAVAILABLE',
        'Analysis failed. Retry later.',
      );
    }
  }
  async latest(actor: Actor, id: string) {
    await this.incidents.get(actor, id);
    const analysis = await AnalysisModel.findOne({
      incidentId: id,
      kind: 'ANALYSIS',
    })
      .sort({ createdAt: -1 })
      .lean();
    const recommendation =
      actor.role === 'REPORTER'
        ? null
        : await AnalysisModel.findOne({
            incidentId: id,
            kind: 'RECOMMENDATION',
          })
            .sort({ createdAt: -1 })
            .lean();
    return {
      analysis: analysis?.data ?? null,
      recommendation: recommendation?.data ?? null,
    };
  }
  async ingest(id: string) {
    const incident = await this.repo.find(id);
    if (
      !incident ||
      !incident.rootCause ||
      !incident.resolutionSummary ||
      !['RESOLVED', 'CLOSED'].includes(incident.status)
    )
      return;
    const rootCause = sanitize(incident.rootCause);
    const verifiedResolution = sanitize(incident.resolutionSummary);
    const sanitizedContent = sanitize(
      incident.title + '\n' + rootCause + '\n' + verifiedResolution,
    );
    const entry = await KnowledgeModel.findOneAndUpdate(
      { sourceIncidentId: id },
      {
        $setOnInsert: {
          sourceIncidentId: id,
          title: sanitize(incident.title),
          category: incident.category,
          rootCause,
          verifiedResolution,
          sanitizedContent,
          indexingStatus: 'PENDING',
          approvalStatus: 'PENDING',
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
    if (entry.indexingStatus !== 'READY')
      await this.indexKnowledge(entry.id as string);
  }
  async indexKnowledge(id: string) {
    objectId.parse(id);
    const entry = await KnowledgeModel.findById(id);
    if (!entry)
      throw new AppError(404, 'NOT_FOUND', 'Knowledge entry not found');
    try {
      const embedding = await this.provider.embed(
        entry.sanitizedContent,
        false,
      );
      await KnowledgeModel.updateOne(
        { _id: id, updatedAt: entry.updatedAt },
        {
          $set: {
            embedding,
            embeddingModel: this.provider.embeddingModel,
            dimensions: this.provider.dimensions,
            indexingStatus: 'READY',
          },
        },
      );
    } catch (error) {
      await KnowledgeModel.updateOne(
        { _id: id },
        { $set: { indexingStatus: 'FAILED' } },
      );
      throw error;
    }
  }
  async indexIncident(id: string) {
    const incident = await this.repo.find(id);
    if (!incident) return;
    const embedding = await this.provider.embed(content(incident), false);
    await IncidentModel.updateOne(
      { incidentId: id, version: incident.version },
      { $set: { embedding, embeddingModel: this.provider.embeddingModel } },
    );
  }
  async recommendations(actor: Actor, id: string) {
    if (actor.role === 'REPORTER')
      throw new AppError(403, 'FORBIDDEN', 'Permission denied');
    const incident = await this.incidents.get(actor, id);
    const vector = await this.provider.embed(content(incident), true);
    let matches: { _id: unknown; sanitizedContent: string; score: number }[];
    try {
      matches = await KnowledgeModel.aggregate([
        {
          $vectorSearch: {
            index: 'knowledge_vector',
            path: 'embedding',
            queryVector: vector,
            numCandidates: 100,
            limit: 8,
            filter: {
              approvalStatus: 'APPROVED',
              indexingStatus: 'READY',
              embeddingModel: this.provider.embeddingModel,
            },
          },
        },
        {
          $project: {
            sanitizedContent: 1,
            score: { $meta: 'vectorSearchScore' },
          },
        },
      ]);
    } catch {
      throw new AppError(
        503,
        'VECTOR_UNAVAILABLE',
        'Vector search is unavailable',
      );
    }
    const sources = filterBySimilarity(matches, this.threshold).map((m) => ({
      id: String(m._id),
      content: sanitize(m.sanitizedContent),
    }));
    // Recheck current approval because vector indexes can lag behind writes.
    const approved = await KnowledgeModel.find({
      _id: { $in: sources.map((s) => s.id) },
      approvalStatus: 'APPROVED',
      indexingStatus: 'READY',
      embeddingModel: this.provider.embeddingModel,
    })
      .select('sanitizedContent')
      .lean();
    const safeSources = approved.map((entry) => ({
      id: String(entry._id),
      content: sanitize(entry.sanitizedContent),
    }));
    const result = recommendationSchema.parse(
      await this.provider.recommend(content(incident), safeSources),
    );
    const sourceIds = validateSources(
      result.sourceIds,
      safeSources.map((s) => s.id),
    );
    const data = {
      recommendation: result.recommendation,
      sourceIds,
      grounded: sourceIds.length > 0,
    };
    await AnalysisModel.create({
      incidentId: id,
      kind: 'RECOMMENDATION',
      data,
      modelIdentifier: this.provider.model,
    });
    await this.audit(id, actor.id, 'AI_RECOMMENDATION_COMPLETED');
    return data;
  }
  async duplicates(actor: Actor, input: unknown) {
    const draft = draftSchema.parse(input);
    const scope = accessFilter(actor);
    let vector: number[];
    try {
      vector = await this.provider.embed(
        sanitize(
          draft.title +
            '\n' +
            draft.description +
            '\n' +
            (draft.affectedService ?? ''),
        ),
        true,
      );
      const matches = await IncidentModel.aggregate<{
        incidentId: string;
        title: string;
        status: string;
        score: number;
      }>([
        {
          $vectorSearch: {
            index: 'incident_vector',
            path: 'embedding',
            queryVector: vector,
            numCandidates: 100,
            limit: 10,
            filter: { ...scope, embeddingModel: this.provider.embeddingModel },
          },
        },
        { $match: scope },
        {
          $project: {
            incidentId: 1,
            title: 1,
            status: 1,
            score: { $meta: 'vectorSearchScore' },
          },
        },
      ]);
      if (matches.length)
        return {
          mode: 'semantic',
          items: filterBySimilarity(matches, this.threshold),
        };
    } catch {
      /* Use the explicitly labeled, authorized keyword fallback. */
    }
    const words = draft.title
      .split(/\s+/)
      .filter((w) => w.length > 3)
      .slice(0, 5);
    if (!words.length) return { mode: 'keyword', items: [] };
    const items = await IncidentModel.find({
      ...scope,
      $or: words.map((w) => ({
        title: { $regex: escapeRegex(w), $options: 'i' },
      })),
    })
      .select('incidentId title status')
      .limit(10)
      .lean();
    return {
      mode: 'keyword',
      items: items.map(({ incidentId, title, status }) => ({
        incidentId,
        title,
        status,
      })),
    };
  }
  async knowledgeList(actor: Actor) {
    if (actor.role === 'REPORTER')
      throw new AppError(403, 'FORBIDDEN', 'Permission denied');
    const entries = await KnowledgeModel.find(
      actor.role === 'ADMIN'
        ? {}
        : { approvalStatus: 'APPROVED', indexingStatus: 'READY' },
    )
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return entries.map((e) => ({
      id: String(e._id),
      title: e.title,
      category: e.category,
      rootCause: e.rootCause,
      verifiedResolution: e.verifiedResolution,
      approvalStatus: e.approvalStatus,
      indexingStatus: e.indexingStatus,
      ...(actor.role === 'ADMIN'
        ? { sourceIncidentId: e.sourceIncidentId }
        : {}),
    }));
  }
  async createKnowledge(actor: Actor, input: unknown) {
    if (actor.role !== 'ADMIN')
      throw new AppError(403, 'FORBIDDEN', 'Permission denied');
    const { sourceIncidentId } = z
      .object({ sourceIncidentId: z.string().regex(/^INC-\d{4}-\d{4,}$/) })
      .strict()
      .parse(input);
    const incident = await this.incidents.get(actor, sourceIncidentId);
    if (!['RESOLVED', 'CLOSED'].includes(incident.status))
      throw new AppError(
        409,
        'INVALID_STATE',
        'Source incident must be resolved',
      );
    await this.ingest(sourceIncidentId);
    const entry = await KnowledgeModel.findOne({ sourceIncidentId }).lean();
    if (!entry)
      throw new AppError(
        409,
        'INVALID_STATE',
        'Source has no verified resolution',
      );
    return {
      id: String(entry._id),
      approvalStatus: entry.approvalStatus,
      indexingStatus: entry.indexingStatus,
    };
  }
  async knowledgeGet(actor: Actor, id: string) {
    if (actor.role === 'REPORTER')
      throw new AppError(403, 'FORBIDDEN', 'Permission denied');
    objectId.parse(id);
    const entry = await KnowledgeModel.findOne({
      _id: id,
      ...(actor.role === 'ADMIN'
        ? {}
        : { approvalStatus: 'APPROVED', indexingStatus: 'READY' }),
    }).lean();
    if (!entry)
      throw new AppError(404, 'NOT_FOUND', 'Knowledge entry not found');
    return {
      id,
      title: entry.title,
      category: entry.category,
      rootCause: entry.rootCause,
      verifiedResolution: entry.verifiedResolution,
      approvalStatus: entry.approvalStatus,
      indexingStatus: entry.indexingStatus,
      ...(actor.role === 'ADMIN'
        ? { sourceIncidentId: entry.sourceIncidentId }
        : {}),
    };
  }
  async knowledgeUpdate(actor: Actor, id: string, input: unknown) {
    if (actor.role !== 'ADMIN')
      throw new AppError(403, 'FORBIDDEN', 'Permission denied');
    objectId.parse(id);
    const data = z
      .object({
        title: z.string().trim().min(3).max(160).optional(),
        rootCause: z.string().trim().min(1).max(4000).optional(),
        verifiedResolution: z.string().trim().min(5).max(8000).optional(),
        approvalStatus: z.enum(['APPROVED', 'DISABLED', 'PENDING']).optional(),
      })
      .strict()
      .parse(input);
    const entry = await KnowledgeModel.findById(id);
    if (!entry)
      throw new AppError(404, 'NOT_FOUND', 'Knowledge entry not found');
    const edited = !!(data.title || data.rootCause || data.verifiedResolution);
    if (edited) {
      if (data.title) entry.title = sanitize(data.title);
      if (data.rootCause) entry.rootCause = sanitize(data.rootCause);
      if (data.verifiedResolution)
        entry.verifiedResolution = sanitize(data.verifiedResolution);
      entry.sanitizedContent = sanitize(
        entry.title + '\n' + entry.rootCause + '\n' + entry.verifiedResolution,
      );
      entry.approvalStatus = 'PENDING';
      entry.indexingStatus = 'PENDING';
      entry.embedding = undefined;
    } else if (data.approvalStatus) {
      if (
        data.approvalStatus === 'APPROVED' &&
        entry.indexingStatus !== 'READY'
      )
        throw new AppError(
          409,
          'NOT_INDEXED',
          'Index the entry before approval',
        );
      entry.approvalStatus = data.approvalStatus;
    }
    await entry.save();
    return {
      id,
      approvalStatus: entry.approvalStatus,
      indexingStatus: entry.indexingStatus,
    };
  }
  async reindex(actor: Actor, id: string) {
    if (actor.role !== 'ADMIN')
      throw new AppError(403, 'FORBIDDEN', 'Permission denied');
    await this.indexKnowledge(id);
    return { id, indexingStatus: 'READY' };
  }
}
