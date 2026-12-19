import { Schema, model } from 'mongoose';

export const roles = ['REPORTER', 'ENGINEER', 'ADMIN'] as const;
export type Role = (typeof roles)[number];
export interface UserData {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  isActive: boolean;
  tokenVersion: number;
}

const schema = new Schema<UserData>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: roles, required: true, default: 'REPORTER' },
    isActive: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const UserModel = model<UserData>('User', schema);
