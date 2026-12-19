import { model, Schema } from 'mongoose';
const schema = new Schema(
  {
    incidentId: { type: String, required: true, index: true },
    kind: {
      type: String,
      enum: ['ANALYSIS', 'RECOMMENDATION'],
      required: true,
    },
    data: { type: Schema.Types.Mixed, required: true },
    modelIdentifier: { type: String, required: true },
  },
  { timestamps: true },
);
schema.index({ incidentId: 1, kind: 1, createdAt: -1 });
export const AnalysisModel = model('AiAnalysis', schema);
