import { expect, test } from 'vitest';
import { fixtureClient } from '#fixture';
import { sameHex } from '#port';
import { noticing } from './chart.ts';
import { endOf, loose, walkAt, walksOf, windOf } from './tracks.ts';

test('tracks of one night are one walk, in the order they were made', async () => {
  const map = await fixtureClient(true).read('map'), walks = walksOf(map.tracks), fresh = walks.find(w => w.age === 0)!;
  expect(walks.reduce((n, w) => n + w.path.length - 1, 0)).toBe(map.tracks.length);
  expect(walks.map(w => w.age).sort()).toEqual([0, 3]);
  expect(fresh.path.length).toBe(6);
  expect(windOf(fresh.path[0]!, endOf(fresh))).toBe('east');
  // The old ones lead into the new ones, and those to where the herd stands: none needs a word of its own.
  expect(loose(map, walks)).toEqual([]);
  expect(loose({ ...map, pieces: [] }, walks)).toEqual([fresh]);
  expect(walkAt(walks, fresh.path[0]!)).toBe(fresh);
  expect(walkAt(walks, { q: 0, r: 9 })).toBeNull();
});

test('a walk that comes back to where it began is still one walk', () => {
  const ring = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([q, r]) => ({ q: q!, r: r! })), tracks = ring.map((at, i) => ({ at, to: ring[(i + 1) % 4]!, age: 1, what: 'species.bramble-boar', name: 'Boars', bodies: 2 }));
  expect(walksOf(tracks).map(w => w.path.length)).toEqual([5]);
});

test('who would notice a legion is told only of ways that come near', async () => {
  const map = await fixtureClient(true).read('map'), us = map.legions[0]!, herd = map.pieces.find(p => p.kind === 'wild' && !p.ago)!, near = { q: herd.at.q, r: herd.at.r + us.noticedAt };
  expect(noticing(map, us, [us.at])).toEqual([]);
  expect(noticing(map, us, [us.at, near])).toEqual([{ who: herd, at: near }]);
  expect(noticing(map, { ...us, noticedAt: 0 }, [herd.at])).toEqual([]);
  expect(map.pieces.filter(p => p.hearsay).every(p => noticing(map, us, [p.at]).every(n => !sameHex(n.who.at, p.at)))).toBe(true);
});
