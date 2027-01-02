import { expect, test } from 'vitest';
import { speedAt } from './screw.ts';

/** Seconds from open to shut, held all the way. */
const long = (people: number, quick: boolean, from = 0) => { let at = from, s = 0; while (at < 1) { at += speedAt(at, people, quick) / 200; s += 1 / 200; } return s; };

test('two are given slowly, the last quarter slowest; a star is small news', () => {
  expect(long(2, false)).toBeGreaterThan(6);
  expect(long(2, false, 0.75)).toBeGreaterThan(long(2, false) / 3);
  for (const n of [2, 7, 11]) expect(long(n, true)).toBeLessThan(long(2, false) / 2);
});
