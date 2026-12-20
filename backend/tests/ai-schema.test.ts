import { describe, expect, it } from 'vitest';
import {
  analysisSchema,
  filterBySimilarity,
  GeminiProvider,
  providerFailure,
  recommendationSchema,
  sanitize,
} from '../src/integrations/ai.js';

describe('AI validation', () => {
  it('rejects malformed suggestions and invented category values', () => {
    expect(
      analysisSchema.safeParse({ suggestedCategory: 'INVALID' }).success,
    ).toBe(false);
    expect(
      recommendationSchema.safeParse({
        recommendation: 'Check logs',
        sourceIds: ['invented'],
      }).success,
    ).toBe(false);
  });
  it('redacts common credentials and email addresses', () => {
    const safe = sanitize('password=secret123 Bearer abc.def user@example.com');
    expect(safe).not.toContain('secret123');
    expect(safe).not.toContain('abc.def');
    expect(safe).not.toContain('user@example.com');
  });
  it('maps provider outages and rate limits to safe errors', () => {
    expect(providerFailure(429).code).toBe('AI_RATE_LIMIT');
    expect(providerFailure(500).code).toBe('AI_UNAVAILABLE');
  });
  it('enforces the advisory semantic similarity threshold', () => {
    expect(filterBySimilarity([{ score: 0.9 }, { score: 0.5 }], 0.75)).toEqual([
      { score: 0.9 },
    ]);
  });
  it('fails safely when Gemini credentials are not configured', async () => {
    const provider = new GeminiProvider(undefined, 'model', 'embedding', 768);
    await expect(provider.analyze('incident')).rejects.toMatchObject({
      code: 'AI_UNAVAILABLE',
    });
  });
});
