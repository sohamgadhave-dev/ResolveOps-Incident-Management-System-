import type { RequestHandler } from 'express';
import type { AuthService } from '../services/auth.js';
import type { Role } from '../models/user.js';
import type { UserRecord } from '../repositories/users.js';
import { AppError } from '../utils/errors.js';

declare global {
  // Express exposes request augmentation through its global namespace.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: UserRecord;
    }
  }
}

export function authenticate(service: AuthService): RequestHandler {
  return async (req, _res, next) => {
    const token: unknown = req.cookies.resolveops_auth;
    if (typeof token !== 'string')
      throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
    req.user = await service.authenticate(token);
    next();
  };
}

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user)
      return next(new AppError(401, 'UNAUTHENTICATED', 'Please sign in'));
    if (!roles.includes(req.user.role))
      return next(new AppError(403, 'FORBIDDEN', 'Permission denied'));
    next();
  };
}
