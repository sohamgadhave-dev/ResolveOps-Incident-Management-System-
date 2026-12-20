import { UserModel, type Role, type UserData } from '../models/user.js';
import type { HydratedDocument } from 'mongoose';

export interface UserRecord extends UserData {
  id: string;
}
export interface UsersRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(data: UserData): Promise<UserRecord>;
  list(): Promise<UserRecord[]>;
  update(
    id: string,
    data: { name?: string; isActive?: boolean; incrementVersion?: boolean },
  ): Promise<UserRecord | null>;
}

function mapUser(doc: HydratedDocument<UserData>): UserRecord {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash,
    role: doc.role,
    isActive: doc.isActive,
    tokenVersion: doc.tokenVersion,
  };
}

export class MongoUsersRepository implements UsersRepository {
  async findByEmail(email: string) {
    const doc = await UserModel.findOne({ email }).select('+passwordHash');
    return doc ? mapUser(doc) : null;
  }
  async findById(id: string) {
    const doc = await UserModel.findById(id).select('+passwordHash');
    return doc ? mapUser(doc) : null;
  }
  async create(data: UserData) {
    return mapUser(await UserModel.create(data));
  }
  async list() {
    const docs = await UserModel.find().sort({ createdAt: -1 }).limit(500);
    return docs.map(mapUser);
  }
  async update(
    id: string,
    data: { name?: string; isActive?: boolean; incrementVersion?: boolean },
  ) {
    const { incrementVersion, ...fields } = data;
    const doc = await UserModel.findByIdAndUpdate(
      id,
      {
        $set: fields,
        ...(incrementVersion ? { $inc: { tokenVersion: 1 } } : {}),
      },
      { returnDocument: 'after', runValidators: true },
    ).select('+passwordHash');
    return doc ? mapUser(doc) : null;
  }
}

export function publicUser(user: UserRecord) {
  const { id, name, email, role, isActive } = user;
  return { id, name, email, role, isActive };
}

export function isRole(value: string): value is Role {
  return ['REPORTER', 'ENGINEER', 'ADMIN'].includes(value);
}
