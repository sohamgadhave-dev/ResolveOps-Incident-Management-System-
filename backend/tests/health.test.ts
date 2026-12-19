import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { parseEnvironment } from '../src/config/env.js';

describe('API foundation', () => {
  it('reports readiness with security headers', async () => {
    const response = await request(
      createApp({
        frontendOrigin: 'http://localhost:5173',
        isReady: () => true,
      }),
    ).get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ready');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });
  it('reports unavailable when the database is disconnected', async () => {
    const response = await request(
      createApp({
        frontendOrigin: 'http://localhost:5173',
        isReady: () => false,
      }),
    ).get('/api/v1/health');
    expect(response.status).toBe(503);
  });
  it('returns structured errors for unknown routes', async () => {
    const response = await request(
      createApp({
        frontendOrigin: 'http://localhost:5173',
        isReady: () => true,
      }),
    ).get('/missing');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
  it('rejects missing secrets without exposing values', () => {
    expect(() => parseEnvironment({})).toThrow('Invalid environment variables');
  });
});
