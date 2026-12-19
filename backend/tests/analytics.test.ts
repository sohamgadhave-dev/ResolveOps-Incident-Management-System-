import { describe, expect, it } from 'vitest';
import { averageDuration } from '../src/services/analytics.js';

describe('duration metrics', () => {
  it('ignores missing and invalid timestamps', () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    expect(
      averageDuration([
        { createdAt, end: null },
        { createdAt, end: new Date(createdAt.getTime() - 1) },
        { createdAt, end: new Date(createdAt.getTime() + 2000) },
      ]),
    ).toBe(2000);
    expect(averageDuration([])).toBeNull();
  });
});
