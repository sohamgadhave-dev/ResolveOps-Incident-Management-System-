import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import type { UsersRepository, UserRecord } from '../src/repositories/users.js';
import type { UserData } from '../src/models/user.js';

class MemoryUsers implements UsersRepository {
  records = new Map<string, UserRecord>();
  async findByEmail(email: string) {
    return [...this.records.values()].find((u) => u.email === email) ?? null;
  }
  async findById(id: string) {
    return this.records.get(id) ?? null;
  }
  async create(data: UserData) {
    const user = { ...data, id: randomBytes(12).toString('hex') };
    this.records.set(user.id, user);
    return user;
  }
  async list() {
    return [...this.records.values()];
  }
  async update(
    id: string,
    data: { name?: string; isActive?: boolean; incrementVersion?: boolean },
  ) {
    const user = this.records.get(id);
    if (!user) return null;
    if (data.name !== undefined) user.name = data.name;
    if (data.isActive !== undefined) user.isActive = data.isActive;
    if (data.incrementVersion) user.tokenVersion++;
    return user;
  }
}
const origin = 'http://localhost:5173';
function setup() {
  const users = new MemoryUsers();
  const app = createApp({
    frontendOrigin: origin,
    isReady: () => true,
    auth: {
      users,
      jwtSecret: 'j'.repeat(32),
      csrfSecret: 'c'.repeat(32),
      production: false,
    },
  });
  return { users, agent: request.agent(app), app };
}
async function csrf(agent: ReturnType<typeof request.agent>) {
  const response = await agent.get('/api/v1/auth/csrf');
  return response.body.data.token as string;
}
const account = {
  name: 'Reporter',
  email: 'reporter@example.com',
  password: 'long-password-123',
};

describe('authentication', () => {
  it('registers reporters, rejects role escalation and duplicate emails', async () => {
    const { agent, users } = setup();
    const token = await csrf(agent);
    const post = (body: object) =>
      agent
        .post('/api/v1/auth/register')
        .set('Origin', origin)
        .set('X-CSRF-Token', token)
        .send(body);
    expect((await post({ ...account, role: 'ADMIN' })).status).toBe(400);
    const created = await post(account);
    expect(created.status).toBe(201);
    expect(created.body.data.role).toBe('REPORTER');
    expect(created.body.data.passwordHash).toBeUndefined();
    expect((await users.findByEmail(account.email))?.passwordHash).not.toBe(
      account.password,
    );
    expect((await post(account)).status).toBe(409);
  });
  it('authenticates, protects admin routes and invalidates logout tokens', async () => {
    const { agent } = setup();
    const token = await csrf(agent);
    const post = (path: string, body: object) =>
      agent
        .post('/api/v1' + path)
        .set('Origin', origin)
        .set('X-CSRF-Token', token)
        .send(body);
    await post('/auth/register', account);
    expect(
      (
        await post('/auth/login', {
          email: account.email,
          password: 'incorrect-password',
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await post('/auth/login', {
          email: account.email,
          password: account.password,
        })
      ).status,
    ).toBe(200);
    expect((await agent.get('/api/v1/auth/me')).status).toBe(200);
    expect((await agent.get('/api/v1/users')).status).toBe(403);
    expect((await post('/auth/logout', {})).status).toBe(200);
    expect((await agent.get('/api/v1/auth/me')).status).toBe(401);
  });
  it('rejects missing CSRF and invalid input', async () => {
    const { agent } = setup();
    expect(
      (await agent.post('/api/v1/auth/register').send(account)).status,
    ).toBe(403);
    const token = await csrf(agent);
    const response = await agent
      .post('/api/v1/auth/register')
      .set('Origin', origin)
      .set('X-CSRF-Token', token)
      .send({ ...account, email: 'bad', password: 'short' });
    expect(response.status).toBe(400);
  });
  it('rejects disabled accounts and revoked sessions', async () => {
    const { agent, users } = setup();
    const token = await csrf(agent);
    const post = (path: string, body: object) =>
      agent
        .post('/api/v1' + path)
        .set('Origin', origin)
        .set('X-CSRF-Token', token)
        .send(body);
    await post('/auth/register', account);
    await post('/auth/login', {
      email: account.email,
      password: account.password,
    });
    const user = await users.findByEmail(account.email);
    await users.update(user!.id, { isActive: false, incrementVersion: true });
    expect((await agent.get('/api/v1/auth/me')).status).toBe(401);
    expect(
      (
        await post('/auth/login', {
          email: account.email,
          password: account.password,
        })
      ).status,
    ).toBe(401);
  });
});
