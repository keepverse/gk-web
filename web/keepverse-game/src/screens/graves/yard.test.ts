import { describe, expect, it } from 'vitest';
import { placeOf, ROW } from './yard.ts';

describe('the yard', () => {
  it('gives every stone a place of its own, the last ones nearest to the path', () => {
    for (const all of [1, 4, ROW, ROW + 1, 23]) {
      const at = Array.from({ length: all }, (_, i) => placeOf(i, all));
      for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) { expect(a.distanceTo(b)).toBeGreaterThan(1.5); expect(b.z).toBeLessThanOrEqual(a.z); }
      expect(Math.abs(at[0]!.x + at[Math.min(all, ROW) - 1]!.x)).toBeLessThan(0.001);
    }
  });
});
