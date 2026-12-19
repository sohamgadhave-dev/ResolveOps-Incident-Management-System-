import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { UsersRepository, UserRecord } from '../repositories/users.js';
import { AppError } from '../utils/errors.js';

export const credentialsSchema = z
  .object({
    email: z
      .email()
      .max(254)
      .transform((s) => s.trim().toLowerCase()),
    password: z
      .string()
      .min(12)
      .refine(
        (s) => Buffer.byteLength(s, 'utf8') <= 72,
        'Password must be at most 72 bytes',
      ),
  })
  .strict();
export const registrationSchema = credentialsSchema
  .extend({ name: z.string().trim().min(1).max(100) })
  .strict();

export class AuthService {
  constructor(
    private users: UsersRepository,
    private secret: string,
  ) {}
  async register(input: unknown, role: 'REPORTER' | 'ENGINEER' = 'REPORTER') {
    const data = registrationSchema.parse(input);
    if (await this.users.findByEmail(data.email))
      throw new AppError(409, 'EMAIL_EXISTS', 'Email is already registered');
    const passwordHash = await bcrypt.hash(data.password, 12);
    try {
      return await this.users.create({
        name: data.name,
        email: data.email,
        passwordHash,
        role,
        isActive: true,
        tokenVersion: 0,
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      )
        throw new AppError(409, 'EMAIL_EXISTS', 'Email is already registered');
      throw error;
    }
  }
  async login(input: unknown) {
    const data = credentialsSchema.parse(input);
    const user = await this.users.findByEmail(data.email);
    if (
      !user ||
      !user.isActive ||
      !(await bcrypt.compare(data.password, user.passwordHash))
    )
      throw new AppError(
        401,
        'INVALID_CREDENTIALS',
        'Invalid email or password',
      );
    return {
      user,
      token: jwt.sign({ sub: user.id, ver: user.tokenVersion }, this.secret, {
        expiresIn: '30m',
        algorithm: 'HS256',
      }),
    };
  }
  async authenticate(token: string): Promise<UserRecord> {
    let payload: { sub?: string; ver?: number };
    try {
      const decoded = jwt.verify(token, this.secret, { algorithms: ['HS256'] });
      if (typeof decoded === 'string') throw new Error('Invalid token');
      payload = decoded;
    } catch {
      throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
    }
    if (!payload.sub || !/^[a-f\d]{24}$/i.test(payload.sub))
      throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
    const user = await this.users.findById(payload.sub);
    if (!user || !user.isActive || user.tokenVersion !== payload.ver)
      throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
    return user;
  }
  async logout(id: string) {
    await this.users.update(id, { incrementVersion: true });
  }
}
