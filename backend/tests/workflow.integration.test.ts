import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { MongoUsersRepository } from '../src/repositories/users.js';
import { IncidentRepository } from '../src/repositories/incidents.js';
import { IncidentService } from '../src/services/incidents.js';
import { CollaborationService } from '../src/services/collaboration.js';
import { AnalyticsService } from '../src/services/analytics.js';
import { SlaMonitor } from '../src/jobs/sla.js';
import { IncidentModel } from '../src/models/incident.js';
import { UserModel } from '../src/models/user.js';
import { AuditModel } from '../src/models/audit.js';
import { CommentModel } from '../src/models/comment.js';

const uri = process.env.TEST_MONGODB_URI;
const dbName = 'resolveops_test_' + randomBytes(8).toString('hex');
const origin = 'http://localhost:5173';

describe.skipIf(!uri)('isolated MongoDB workflows', () => {
  const users = new MongoUsersRepository();
  const repo = new IncidentRepository();
  const incidents = new IncidentService(repo, users);
  const app = createApp({
    frontendOrigin: origin,
    isReady: () => true,
    auth: {
      users,
      jwtSecret: 'j'.repeat(32),
      csrfSecret: 'c'.repeat(32),
      production: false,
    },
    incidents,
    collaboration: new CollaborationService(incidents, repo),
    analytics: new AnalyticsService(),
  });
  const password = 'integration-test-password';
  let engineerId: string;
  beforeAll(async () => {
    if (!uri) throw new Error('Test database URI is required');
    await mongoose.connect(uri, { dbName });
    await Promise.all([
      UserModel.init(),
      IncidentModel.init(),
      AuditModel.init(),
      CommentModel.init(),
    ]);
    const passwordHash = await bcrypt.hash(password, 12);
    await users.create({
      name: 'Admin',
      email: 'admin@example.test',
      passwordHash,
      role: 'ADMIN',
      isActive: true,
      tokenVersion: 0,
    });
    engineerId = (
      await users.create({
        name: 'Engineer',
        email: 'engineer@example.test',
        passwordHash,
        role: 'ENGINEER',
        isActive: true,
        tokenVersion: 0,
      })
    ).id;
  }, 60000);
  afterAll(async () => {
    if (
      mongoose.connection.name === dbName &&
      /^resolveops_test_[a-f\d]{16}$/.test(dbName)
    )
      await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  async function session(email: string, register = false) {
    const agent = request.agent(app);
    const token = (await agent.get('/api/v1/auth/csrf')).body.data
      .token as string;
    const send = (method: 'post' | 'patch', path: string, body: object = {}) =>
      agent[method]('/api/v1' + path)
        .set('Origin', origin)
        .set('X-CSRF-Token', token)
        .send(body);
    if (register)
      expect(
        (
          await send('post', '/auth/register', {
            name: 'Reporter',
            email,
            password,
          })
        ).status,
      ).toBe(201);
    expect(
      (await send('post', '/auth/login', { email, password })).status,
    ).toBe(200);
    return { agent, send };
  }
  it('enforces ownership and completes the incident lifecycle with audit history', async () => {
    const reporter = await session('reporter@example.test', true);
    const other = await session('other@example.test', true);
    const admin = await session('admin@example.test');
    const engineer = await session('engineer@example.test');
    const created = await reporter.send('post', '/incidents', {
      title: 'Payment outage',
      description: 'Payment requests fail for all customers.',
      affectedService: 'Payments',
      category: 'API_FAILURE',
      priority: 'P1',
    });
    expect(created.status).toBe(201);
    const path = '/incidents/' + created.body.data.incidentId;
    expect((await other.agent.get('/api/v1' + path)).status).toBe(404);
    expect((await other.agent.get('/api/v1' + path + '/comments')).status).toBe(
      404,
    );
    expect(
      (await admin.send('patch', path + '/assign', { engineerId })).status,
    ).toBe(200);
    expect(
      (
        await engineer.send('patch', path + '/status', {
          status: 'IN_PROGRESS',
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await engineer.send('post', path + '/comments', {
          content: 'Investigation started',
        })
      ).status,
    ).toBe(201);
    expect(
      (
        await engineer.send('post', path + '/resolve', {
          rootCause: 'Dependency outage',
          resolutionSummary: 'Restored service health',
        })
      ).status,
    ).toBe(200);
    const reopened = await reporter.send('post', path + '/reopen');
    expect(reopened.body.data.resolutionHistory).toHaveLength(1);
    const activity = await reporter.agent.get('/api/v1' + path + '/activity');
    expect(
      activity.body.data.items.map((e: { action: string }) => e.action),
    ).toContain('INCIDENT_REOPENED');
    expect(
      (await admin.agent.get('/api/v1/analytics/overview')).body.data.total,
    ).toBeGreaterThanOrEqual(1);
  }, 60000);
  it('records an overdue breach once across repeated checks', async () => {
    const reporter = await session('sla-reporter@example.test', true);
    const created = await reporter.send('post', '/incidents', {
      title: 'Network issue',
      description: 'Network connections fail intermittently.',
      affectedService: 'Network',
      category: 'NETWORK_ISSUE',
      priority: 'P2',
    });
    const id = created.body.data.incidentId as string;
    await IncidentModel.updateOne(
      { incidentId: id },
      { $set: { slaDeadline: new Date(Date.now() - 1000) } },
    );
    const monitor = new SlaMonitor(repo);
    await monitor.check();
    await monitor.check();
    expect(await AuditModel.countDocuments({ eventKey: 'sla:' + id })).toBe(1);
    expect((await IncidentModel.findOne({ incidentId: id }))?.isEscalated).toBe(
      true,
    );
  }, 60000);
});
