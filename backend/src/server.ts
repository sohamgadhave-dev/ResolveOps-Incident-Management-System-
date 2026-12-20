import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { parseEnvironment } from './config/env.js';
import { MongoUsersRepository } from './repositories/users.js';
import { IncidentRepository } from './repositories/incidents.js';
import { IncidentService } from './services/incidents.js';
import { CollaborationService } from './services/collaboration.js';
import { AnalyticsService } from './services/analytics.js';
import { SlaMonitor } from './jobs/sla.js';
import { AiService } from './services/ai.js';
import { GeminiProvider } from './integrations/ai.js';

const config = parseEnvironment(process.env);

async function start() {
  await mongoose.connect(config.MONGODB_URI);
  const frontendOrigin =
    process.env.RENDER_EXTERNAL_URL ?? config.FRONTEND_ORIGIN;
  const users = new MongoUsersRepository();
  const repo = new IncidentRepository();
  const incidents = new IncidentService(repo, users);
  const stopMonitor = new SlaMonitor(repo).start();
  const app = createApp({
    frontendOrigin,
    isReady: () => mongoose.connection.readyState === 1,
    logging: config.NODE_ENV !== 'test',
    auth: {
      users,
      jwtSecret: config.JWT_SECRET,
      csrfSecret: config.CSRF_SECRET,
      production: config.NODE_ENV === 'production',
    },
    incidents,
    collaboration: new CollaborationService(incidents, repo),
    analytics: new AnalyticsService(),
    ai: new AiService(
      new GeminiProvider(
        config.GEMINI_API_KEY,
        config.GEMINI_MODEL,
        config.EMBEDDING_MODEL,
        config.EMBEDDING_DIMENSIONS,
      ),
      incidents,
      repo,
    ),
  });
  const server = app.listen(config.PORT, () =>
    console.log('ResolveOps API listening on port ' + config.PORT),
  );
  const shutdown = () => {
    stopMonitor();
    server.close(() => {
      void mongoose.disconnect().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

start().catch(() => {
  console.error(
    'Unable to start the API. Check the environment and database connection.',
  );
  process.exitCode = 1;
});
