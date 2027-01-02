import { expect, test } from 'vitest';
import { figureOf, omenArt, plainInks, printOf, thingPicture } from '#art';
import { fixtureClient } from '#fixture';
import living from '../../fixture/living-later.json';

test('whatever stands on the land has a drawing of its own in every state, and nothing stands in for a missing one', async () => {
  const maps = await Promise.all([fixtureClient().read('map'), fixtureClient(true).read('map')]);
  for (const p of [...maps.flatMap(m => m.pieces), ...living.pieces]) if (p.kind === 'wild') { expect(figureOf(p.what).poses.rest).toBeDefined(); expect(printOf(p.what)).not.toBe(''); } else expect(thingPicture(p.what, p.state)).toContain('<svg');
  const states = { 'thing.moon-cap': ['Full grown', 'Eaten', 'Cut'], 'thing.fallen-star': ['Still warm', 'Cold', 'A hole in the ground'] };
  for (const [id, all] of Object.entries(states)) expect(new Set(all.map(s => thingPicture(id, s))).size).toBe(all.length);
  for (const o of maps.flatMap(m => m.omens)) expect(omenArt(o.lays).draw(plainInks)).toContain('<svg');
  expect(() => thingPicture('thing.nothing', 'Full grown')).toThrow('no drawing');
  expect(() => thingPicture('thing.moon-cap', 'Painted')).toThrow('no drawing');
  expect(() => printOf('species.nobody')).toThrow('no tracks');
});
