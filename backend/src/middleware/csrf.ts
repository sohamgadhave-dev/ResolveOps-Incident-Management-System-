import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { RequestHandler, CookieOptions } from 'express';
import { AppError } from '../utils/errors.js';

export function cookieOptions(production: boolean): CookieOptions {
  return { httpOnly: true, secure: production, sameSite: 'lax', path: '/' };
}

export function createCsrf(
  secret: string,
  origin: string,
  production: boolean,
) {
  const sign = (nonce: string) =>
    createHmac('sha256', secret).update(nonce).digest('hex');
  const issue: RequestHandler = (_req, res) => {
    const nonce = randomBytes(32).toString('hex');
    const token = nonce + '.' + sign(nonce);
    res.cookie('resolveops_csrf', token, cookieOptions(production));
    res.json({ success: true, data: { token } });
  };
  const verify: RequestHandler = (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const header = req.get('X-CSRF-Token');
    const cookie: unknown = req.cookies.resolveops_csrf;
    const parts = header?.split('.');
    if (
      req.get('Origin') !== origin ||
      typeof cookie !== 'string' ||
      !header ||
      cookie !== header ||
      !parts ||
      parts.length !== 2 ||
      !/^[a-f\d]{64}$/.test(parts[0] ?? '') ||
      !/^[a-f\d]{64}$/.test(parts[1] ?? '')
    )
      return next(new AppError(403, 'CSRF_INVALID', 'Invalid request token'));
    const expected = Buffer.from(sign(parts[0]!), 'hex');
    const actual = Buffer.from(parts[1]!, 'hex');
    if (!timingSafeEqual(expected, actual))
      return next(new AppError(403, 'CSRF_INVALID', 'Invalid request token'));
    next();
  };
  return { issue, verify };
}
