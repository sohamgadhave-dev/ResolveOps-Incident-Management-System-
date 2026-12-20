import express from 'express';
import path from 'node:path';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import { errorHandler, notFound } from './middleware/errors.js';
import { authRoutes } from './routes/auth.js';
import type { UsersRepository } from './repositories/users.js';
import { incidentRoutes } from './routes/incidents.js';
import type { IncidentService } from './services/incidents.js';
import { collaborationRoutes } from './routes/collaboration.js';
import type { CollaborationService } from './services/collaboration.js';
import type { AnalyticsService } from './services/analytics.js';
import { aiRoutes } from './routes/ai.js';
import type { AiService } from './services/ai.js';
import { openApi } from './openapi.js';

export interface AppOptions {
  frontendOrigin: string;
  isReady: () => boolean;
  logging?: boolean;
  incidents?: IncidentService;
  collaboration?: CollaborationService;
  analytics?: AnalyticsService;
  ai?: AiService;
  auth?: {
    users: UsersRepository;
    jwtSecret: string;
    csrfSecret: string;
    production: boolean;
  };
}

export function createApp(options: AppOptions) {
  const app = express();
  app.disable('x-powered-by');
  if (options.logging) {
    const logger = pino({ level: 'info' });
    app.use(
      pinoHttp({
        logger,
        serializers: {
          req: (req) => ({ method: req.method }),
          res: (res) => ({ statusCode: res.statusCode }),
          err: () => ({ message: 'Request failed' }),
        },
        autoLogging: false,
      }),
    );
    app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () =>
        req.log.info(
          {
            method: req.method,
            status: res.statusCode,
            durationMs: Date.now() - start,
          },
          'Request completed',
        ),
      );
      next();
    });
  }
  app.use(helmet());
  app.use(cors({ origin: options.frontendOrigin, credentials: true }));
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());
  app.get('/api/v1/health', (_req, res) => {
    const ready = options.isReady();
    res.status(ready ? 200 : 503).json({
      success: ready,
      data: { status: ready ? 'ready' : 'unavailable' },
    });
  });
  app.get('/api/v1/openapi.json', (_req, res) => res.json(openApi));
  if (options.auth) {
    const { users, jwtSecret, csrfSecret, production } = options.auth;
    const { router, auth } = authRoutes(
      users,
      jwtSecret,
      csrfSecret,
      options.frontendOrigin,
      production,
    );
    app.use('/api/v1', router);
    if (options.incidents)
      app.use('/api/v1', incidentRoutes(options.incidents, auth, options.ai));
    if (options.ai) app.use('/api/v1', aiRoutes(options.ai, auth));
    if (options.collaboration && options.analytics)
      app.use(
        '/api/v1',
        collaborationRoutes(options.collaboration, options.analytics, auth),
      );
  }
  if (process.env.NODE_ENV === 'production') {
    const frontendDist = path.resolve(process.cwd(), '../frontend/dist');
    app.use(express.static(frontendDist));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
