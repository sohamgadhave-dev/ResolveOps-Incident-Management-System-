import { model, Schema } from 'mongoose';
export interface AuditData {
  entityType: string;
  entityId: string;
  actorId: string;
  action: string;
  previousValue?: unknown;
  newValue?: unknown;
  eventKey?: string;
  createdAt: Date;
}
const schema = new Schema<AuditData>(
  {
    entityType: { type: String, required: true },
    entityId: { type: String, required: true },
    actorId: { type: String, required: true },
    action: { type: String, required: true },
    previousValue: Schema.Types.Mixed,
    newValue: Schema.Types.Mixed,
    eventKey: { type: String, unique: true, sparse: true },
    createdAt: { type: Date, default: Date.now, immutable: true },
  },
  { versionKey: false },
);
schema.index({ entityType: 1, entityId: 1, createdAt: 1 });
export const AuditModel = model<AuditData>('AuditLog', schema);
