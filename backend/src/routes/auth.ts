import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import { cookieOptions, createCsrf } from '../middleware/csrf.js';
import { AuthService } from '../services/auth.js';
import { publicUser, type UsersRepository } from '../repositories/users.js';
import { AppError } from '../utils/errors.js';

export function authRoutes(
  users: UsersRepository,
  jwtSecret: string,
  csrfSecret: string,
  origin: string,
  production: boolean,
) {
  const router = Router();
  const service = new AuthService(users, jwtSecret);
  const auth = authenticate(service);
  const csrf = createCsrf(csrfSecret, origin, production);
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  });
  router.get('/auth/csrf', csrf.issue);
  router.use(csrf.verify);
  router.post('/auth/register', limiter, async (req, res) => {
    const user = await service.register(req.body);
    res.status(201).json({ success: true, data: publicUser(user) });
  });
  router.post('/auth/login', limiter, async (req, res) => {
    const { user, token } = await service.login(req.body);
    res.cookie('resolveops_auth', token, {
      ...cookieOptions(production),
      maxAge: 30 * 60 * 1000,
    });
    res.json({ success: true, data: publicUser(user) });
  });
  router.post('/auth/logout', auth, async (req, res) => {
    await service.logout(req.user!.id);
    res.clearCookie('resolveops_auth', cookieOptions(production));
    res.clearCookie('resolveops_csrf', cookieOptions(production));
    res.json({ success: true, data: null });
  });
  router.get('/auth/me', auth, (req, res) =>
    res.json({ success: true, data: publicUser(req.user!) }),
  );
  router.get('/users', auth, requireRole('ADMIN'), async (_req, res) =>
    res.json({ success: true, data: (await users.list()).map(publicUser) }),
  );
  router.get(
    '/users/engineers',
    auth,
    requireRole('ADMIN'),
    async (_req, res) =>
      res.json({
        success: true,
        data: (await users.list())
          .filter((u) => u.role === 'ENGINEER' && u.isActive)
          .map(publicUser),
      }),
  );
  router.post('/users', auth, requireRole('ADMIN'), async (req, res) => {
    const user = await service.register(req.body, 'ENGINEER');
    res.status(201).json({ success: true, data: publicUser(user) });
  });
  const idSchema = z.string().regex(/^[a-f\d]{24}$/i);
  router.patch('/users/:id', auth, requireRole('ADMIN'), async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const data = z
      .object({ name: z.string().trim().min(1).max(100) })
      .strict()
      .parse(req.body);
    const user = await users.update(id, data);
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
    res.json({ success: true, data: publicUser(user) });
  });
  router.patch(
    '/users/:id/status',
    auth,
    requireRole('ADMIN'),
    async (req, res) => {
      const id = idSchema.parse(req.params.id);
      const { isActive } = z
        .object({ isActive: z.boolean() })
        .strict()
        .parse(req.body);
      if (id === req.user!.id)
        throw new AppError(
          403,
          'FORBIDDEN',
          'Cannot change your own account status',
        );
      const user = await users.update(id, { isActive, incrementVersion: true });
      if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
      res.json({ success: true, data: publicUser(user) });
    },
  );
  return { router, auth, service };
}
