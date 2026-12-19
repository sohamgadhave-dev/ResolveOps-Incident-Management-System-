import { model, Schema } from 'mongoose';
import {
  categories,
  priorities,
  statuses,
  type Category,
  type Priority,
  type Status,
} from '../domain/incident.js';

export interface ResolutionRecord {
  rootCause: string;
  summary: string;
  resolvedAt: Date;
  resolvedBy: string;
}
export interface IncidentData {
  incidentId: string;
  title: string;
  description: string;
  affectedService: string;
  category: Category;
  priority: Priority;
  status: Status;
  reporterId: string;
  assignedEngineerId: string | null;
  slaDeadline: Date;
  slaBreachedAt: Date | null;
  isEscalated: boolean;
  escalatedAt: Date | null;
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
  rootCause: string | null;
  resolutionSummary: string | null;
  resolutionHistory: ResolutionRecord[];
  aiAnalysisStatus: 'NOT_STARTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  embedding?: number[];
  embeddingModel?: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}
const resolution = new Schema(
  {
    rootCause: { type: String, required: true },
    summary: { type: String, required: true },
    resolvedAt: { type: Date, required: true },
    resolvedBy: { type: String, required: true },
  },
  { _id: false },
);
const schema = new Schema<IncidentData>(
  {
    incidentId: { type: String, required: true, unique: true },
    title: { type: String, required: true, maxlength: 160 },
    description: { type: String, required: true, maxlength: 10000 },
    affectedService: { type: String, required: true, maxlength: 160 },
    category: { type: String, enum: categories, required: true },
    priority: { type: String, enum: priorities, required: true },
    status: { type: String, enum: statuses, required: true },
    reporterId: { type: String, required: true },
    assignedEngineerId: { type: String, default: null },
    slaDeadline: { type: Date, required: true },
    slaBreachedAt: { type: Date, default: null },
    isEscalated: { type: Boolean, default: false },
    escalatedAt: { type: Date, default: null },
    acknowledgedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
    rootCause: { type: String, default: null },
    resolutionSummary: { type: String, default: null },
    resolutionHistory: { type: [resolution], default: [] },
    aiAnalysisStatus: {
      type: String,
      enum: ['NOT_STARTED', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'NOT_STARTED',
    },
    embedding: { type: [Number], select: false, default: undefined },
    embeddingModel: { type: String, select: false },
    version: { type: Number, default: 0 },
  },
  { timestamps: true },
);
schema.index({ reporterId: 1, createdAt: -1 });
schema.index({ assignedEngineerId: 1, status: 1 });
schema.index({ status: 1, slaDeadline: 1 });
schema.index({ priority: 1, createdAt: -1 });
export const IncidentModel = model<IncidentData>('Incident', schema);
export const CounterModel = model(
  'Counter',
  new Schema({ _id: String, sequence: { type: Number, default: 0 } }),
);
