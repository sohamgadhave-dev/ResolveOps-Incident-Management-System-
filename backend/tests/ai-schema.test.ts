import { describe, expect, it } from 'vitest';
import {
  analysisSchema,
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
});
