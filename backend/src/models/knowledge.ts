import { model, Schema } from 'mongoose';
import { categories, type Category } from '../domain/incident.js';
export interface KnowledgeData {
  sourceIncidentId: string;
  title: string;
  category: Category;
  sanitizedContent: string;
  rootCause: string;
  verifiedResolution: string;
  embedding?: number[];
  embeddingModel?: string;
  dimensions?: number;
  indexingStatus: 'PENDING' | 'READY' | 'FAILED';
  approvalStatus: 'PENDING' | 'APPROVED' | 'DISABLED';
  createdAt: Date;
  updatedAt: Date;
}
const schema = new Schema<KnowledgeData>(
  {
    sourceIncidentId: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    category: { type: String, enum: categories, required: true },
    sanitizedContent: { type: String, required: true },
    rootCause: { type: String, required: true },
    verifiedResolution: { type: String, required: true },
    embedding: { type: [Number], select: false, default: undefined },
    embeddingModel: String,
    dimensions: Number,
    indexingStatus: {
      type: String,
      enum: ['PENDING', 'READY', 'FAILED'],
      default: 'PENDING',
    },
    approvalStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'DISABLED'],
      default: 'PENDING',
    },
  },
  { timestamps: true },
);
schema.index({ approvalStatus: 1, indexingStatus: 1 });
export const KnowledgeModel = model<KnowledgeData>('KnowledgeEntry', schema);
