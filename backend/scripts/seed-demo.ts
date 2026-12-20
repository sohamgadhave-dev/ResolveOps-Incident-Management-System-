import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { parseEnvironment } from '../src/config/env.js';
import { registrationSchema } from '../src/services/auth.js';
import { MongoUsersRepository } from '../src/repositories/users.js';
import { IncidentRepository } from '../src/repositories/incidents.js';
import { IncidentService } from '../src/services/incidents.js';
import { KnowledgeModel } from '../src/models/knowledge.js';
import { GeminiProvider, sanitize } from '../src/integrations/ai.js';
import type { Actor, Category, Priority } from '../src/domain/incident.js';

if (
  process.env.NODE_ENV === 'production' ||
  process.env.ALLOW_DEMO_SEED !== 'true'
)
  throw new Error(
    'Demo seeding requires ALLOW_DEMO_SEED=true in a non-production environment',
  );
const config = parseEnvironment(process.env);
const password = registrationSchema.parse({
  name: 'Demo',
  email: 'demo@example.test',
  password: process.env.DEMO_PASSWORD,
}).password;
const users = new MongoUsersRepository();
const repo = new IncidentRepository();
try {
  await mongoose.connect(config.MONGODB_URI);
  const passwordHash = await bcrypt.hash(password, 12);
  const accounts = [
    ['Demo Administrator', 'admin@resolveops.example', 'ADMIN'],
    ['Alex Engineer', 'alex@resolveops.example', 'ENGINEER'],
    ['Jordan Engineer', 'jordan@resolveops.example', 'ENGINEER'],
    ['Taylor Reporter', 'taylor@resolveops.example', 'REPORTER'],
    ['Morgan Reporter', 'morgan@resolveops.example', 'REPORTER'],
  ] as const;
  const actors: Actor[] = [];
  for (const [name, email, role] of accounts) {
    const existing = await users.findByEmail(email);
    if (existing && existing.role !== role)
      throw new Error('Existing demo account has an unexpected role');
    const user =
      existing ??
      (await users.create({
        name,
        email,
        role,
        passwordHash,
        isActive: true,
        tokenVersion: 0,
      }));
    actors.push({ id: user.id, role });
  }
  const [admin, engineer, engineer2, reporter, reporter2] = actors as [
    Actor,
    Actor,
    Actor,
    Actor,
    Actor,
  ];
  const examples: {
    title: string;
    service: string;
    category: Category;
    priority: Priority;
    hours: number;
    state: 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED';
    cause?: string;
    resolution?: string;
  }[] = [
    {
      title: 'Synthetic payment API unavailable',
      service: 'Payments',
      category: 'API_FAILURE',
      priority: 'P1',
      hours: 1.8,
      state: 'OPEN',
    },
    {
      title: 'Synthetic database connection failures',
      service: 'Accounts',
      category: 'DATABASE_ISSUE',
      priority: 'P2',
      hours: 10,
      state: 'IN_PROGRESS',
    },
    {
      title: 'Synthetic login errors',
      service: 'Identity',
      category: 'AUTHENTICATION_ISSUE',
      priority: 'P2',
      hours: 2,
      state: 'ASSIGNED',
    },
    {
      title: 'Synthetic network latency',
      service: 'Gateway',
      category: 'NETWORK_ISSUE',
      priority: 'P3',
      hours: 8,
      state: 'RESOLVED',
      cause: 'An upstream dependency was unavailable.',
      resolution:
        'Restored dependency connectivity and verified service health.',
    },
    {
      title: 'Synthetic deployment regression',
      service: 'Web app',
      category: 'DEPLOYMENT_FAILURE',
      priority: 'P3',
      hours: 48,
      state: 'RESOLVED',
      cause: 'Deployment configuration was inconsistent.',
      resolution: 'Corrected the configuration and verified the deployment.',
    },
  ];
  for (const [index, example] of examples.entries()) {
    if (
      await repo
        .list(admin, {
          search: example.title,
          page: 1,
          limit: 1,
          sort: 'newest',
        })
        .then((r) => r.total > 0)
    )
      continue;
    const created = new Date(Date.now() - example.hours * 3600000);
    let now = created;
    const service = new IncidentService(repo, users, () => now);
    const incident = await service.create(index % 2 ? reporter2 : reporter, {
      title: example.title,
      description:
        'Synthetic demonstration report for ' +
        example.service +
        '. Users observed a reproducible service failure.',
      affectedService: example.service,
      category: example.category,
      priority: example.priority,
    });
    const assigned = index % 2 ? engineer2 : engineer;
    if (example.state !== 'OPEN')
      await service.assign(admin, incident.incidentId, {
        engineerId: assigned.id,
      });
    if (['IN_PROGRESS', 'RESOLVED'].includes(example.state)) {
      now = new Date(created.getTime() + 5 * 60000);
      await service.start(assigned, incident.incidentId);
    }
    if (example.state === 'RESOLVED') {
      now = new Date(created.getTime() + 30 * 60000);
      await service.resolve(assigned, incident.incidentId, {
        rootCause: example.cause,
        resolutionSummary: example.resolution,
      });
      const content = sanitize(
        example.title + '\n' + example.cause + '\n' + example.resolution,
      );
      const entry = await KnowledgeModel.findOneAndUpdate(
        { sourceIncidentId: incident.incidentId },
        {
          $setOnInsert: {
            sourceIncidentId: incident.incidentId,
            title: example.title,
            category: example.category,
            rootCause: example.cause,
            verifiedResolution: example.resolution,
            sanitizedContent: content,
            indexingStatus: 'PENDING',
            approvalStatus: 'PENDING',
          },
        },
        { upsert: true, returnDocument: 'after' },
      );
      if (process.env.SEED_INDEX_KNOWLEDGE === 'true') {
        const provider = new GeminiProvider(
          config.GEMINI_API_KEY,
          config.GEMINI_MODEL,
          config.EMBEDDING_MODEL,
          config.EMBEDDING_DIMENSIONS,
        );
        const embedding = await provider.embed(content, false);
        await KnowledgeModel.updateOne(
          { _id: entry._id },
          {
            $set: {
              embedding,
              embeddingModel: provider.embeddingModel,
              dimensions: provider.dimensions,
              indexingStatus: 'READY',
              approvalStatus: 'APPROVED',
            },
          },
        );
      }
    }
  }
  console.log(
    'Synthetic demonstration data prepared. Existing records were preserved.',
  );
} finally {
  await mongoose.disconnect();
}
