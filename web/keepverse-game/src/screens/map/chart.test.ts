import { expect, test } from 'vitest';
import { isRemembered } from '#art';
import { fixtureClient } from '#fixture';
import { ageAt, apart, blanks, groundAt, hexOf, indexOf, seenTiles } from './chart.ts';

test('hexes and rows agree, and a hex nobody has seen is never taken for ground', async () => {
  const map = await fixtureClient().read('map'), tiles = seenTiles(map);
  map.ages.forEach((age, i) => { const at = hexOf(i, map.wide); expect(indexOf(map, at)).toBe(i); expect(ageAt(map, at)).toBe(age); expect(groundAt(map, at) === null).toBe(age < 0); });
  expect(tiles.length).toBe(map.ages.filter(a => a >= 0).length);
  for (const t of tiles) expect(isRemembered(t.ground)).toBe(ageAt(map, t.at) > 0);
  for (const out of [{ q: -1, r: 0 }, { q: map.wide, r: 0 }, { q: 0, r: -1 }, { q: 0, r: map.rows.length }]) { expect(indexOf(map, out)).toBe(-1); expect(groundAt(map, out)).toBeNull(); }
});

test('words about the unknown are written only where nobody has been', async () => {
  const map = await fixtureClient().read('map'), found = blanks(map, 3, 2), whole = blanks({ ...map, ages: map.ages.map(() => -1) }, 1, 3), none = blanks({ ...map, ages: map.ages.map(() => 1) }, 3, 1);
  expect(found.length).toBeGreaterThan(0);
  for (const { at, far } of found) map.ages.forEach((age, i) => { if (age >= 0) expect(apart(at, hexOf(i, map.wide))).toBeGreaterThanOrEqual(far); });
  expect(whole.length).toBe(1);
  expect(none).toEqual([]);
});
