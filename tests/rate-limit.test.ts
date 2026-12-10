import { describe, it, expect } from 'vitest';
import { checkRateLimit, recordFailure, recordSuccess } from '../src/lib/rate-limit';

describe('login rate limiter', () => {
  it('allows the first attempts, locks after 5 failures, and unlocks on success', () => {
    const key = 'test:' + Math.random();
    expect(checkRateLimit(key).allowed).toBe(true);
    for (let i = 0; i < 5; i++) recordFailure(key);
    expect(checkRateLimit(key).allowed).toBe(false);
    recordSuccess(key);
    expect(checkRateLimit(key).allowed).toBe(true);
  });
});
