import { expect, test } from 'vitest';
import { fixtureClient } from './index.ts';

const wait = async (client: ReturnType<typeof fixtureClient>) => client.send('land.end', {});

test('in the living land nights bring what was foretold, and changing that ground turns it away', async () => {
  const client = fixtureClient(true), before = await client.read('map');
  await client.send('land.halt', {});
  const first = await wait(client), second = await wait(client);
  expect(first.map.omens).toEqual(before.omens.map(o => ({ ...o, in: o.in - 1 })));
  expect(second.told.filter(t => ['came', 'foretold'].includes(t.what)).map(t => t.whom)).toEqual(['rule.wildfire', 'rule.thorns']);
  expect(second.map.tracks.every(t => t.age < 4)).toBe(true);
  const [omen] = second.map.omens;
  await client.send('land.go', { to: omen!.at });
  await wait(client);
  const turned = await client.send('land.do', { deed: 'deed.work', to: omen!.at });
  expect(turned.told.map(t => t.what)).toEqual(['changed', 'averted']);
  expect(turned.map.omens).toEqual([]);
});

test('creatures who would come along cost what was foreseen, and hostile ones force a fight', async () => {
  const client = fixtureClient(true), herd = async (what: string) => (await client.read('map')).pieces.find(p => p.what === what && !p.hearsay)!;
  await client.send('land.go', { to: { q: 22, r: 5 } });
  const harts = await herd('species.ash-hart');
  await expect(client.preview('land.welcome', { whom: harts.id })).rejects.toThrow('not noticed you');
  const near = await client.send('land.go', { to: harts.at });
  expect(near.told.some(t => t.what === 'willing' && t.who === harts.id)).toBe(true);
  const two = await client.preview('land.welcome', { whom: harts.id, bodies: 2 }), all = await client.preview('land.welcome', { whom: harts.id });
  expect([two.bodies, two.of, all.bodies]).toEqual([2, harts.bodies, harts.bodies]);
  const { map } = await client.send('land.welcome', { whom: harts.id, bodies: 2 });
  expect(map.legions[0]!.stacks.find(s => s.kind === harts.what)?.bodies).toBe(2);
  expect(map.pieces.find(p => p.id === harts.id)).toMatchObject({ bodies: harts.bodies - 2, asks: null });
  await wait(client);
  await client.send('land.go', { to: { q: 25, r: 7 } });
  const met = await client.send('land.go', { to: (await herd('species.gryphon')).at });
  expect([met.place, met.told.at(-1)?.what]).toEqual(['battle', 'attacked']);
});
