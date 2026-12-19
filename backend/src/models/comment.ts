import { model, Schema } from 'mongoose';
export interface CommentData {
  incidentId: string;
  authorId: string;
  content: string;
  createdAt: Date;
}
const schema = new Schema<CommentData>({
  incidentId: { type: String, required: true },
  authorId: { type: String, required: true },
  content: { type: String, required: true, maxlength: 4000 },
  createdAt: { type: Date, default: Date.now },
});
schema.index({ incidentId: 1, createdAt: 1 });
export const CommentModel = model<CommentData>('Comment', schema);
