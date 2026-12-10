import { describe, it, expect } from 'vitest';
import { haversineMetres } from '../src/lib/gps';

describe('haversineMetres', () => {
  it('returns 0 for identical points', () => {
    expect(haversineMetres(-25.97, 32.57, -25.97, 32.57)).toBe(0);
  });
  it('returns a plausible distance for Maputo to Matola', () => {
    const d = haversineMetres(-25.969, 32.573, -25.962, 32.458);
    expect(d).toBeGreaterThan(10000);
    expect(d).toBeLessThan(15000);
  });
});
