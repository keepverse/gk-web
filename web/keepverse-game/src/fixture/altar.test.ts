import { expect, test } from 'vitest';
import { fixtureClient } from './index.ts';
import { altar as recorded, legion, people } from './pages.ts';

test('the toy altar is the recorded one until somebody is called, and a look at the legion pays nothing', async () => {
  const client = fixtureClient(), offer = recorded.bodies.at(-1)!;
  expect(await client.read('altar')).toEqual(recorded);
  expect(await client.read('people')).toEqual(people);
  const then = await client.preview('altar.bodies', { species: offer.kind, bodies: 1 }, 'legion');
  expect(then.stacks.some(s => s.kind === offer.kind && s.bodies === offer.have + 1)).toBe(true);
  expect(await client.read('legion')).toEqual(legion);
  expect(await client.read('altar')).toEqual(recorded);
});

test('ten who are called rest in camp with names of their own, and one of them may march', async () => {
  const client = fixtureClient(), rite = recorded.rites[0]!, { came, altar } = await client.send('altar.call', { rite: rite.id, count: 10 });
  expect(altar.souls).toBe(recorded.souls - rite.ten);
  // What is promised for the very first is kept once, and gone after it.
  const rank = (rarity: string | null) => recorded.rungs.findIndex(r => r.id === rarity);
  expect(recorded.first).not.toBeNull();
  expect(rank(came[0]!.rarity)).toBeLessThanOrEqual(recorded.rungs.findIndex(r => r.name === recorded.first));
  expect(altar.first).toBeNull();
  expect(new Set(came.map(p => p.id)).size).toBe(10);
  expect((await client.read('people')).slice(-10)).toEqual(came);
  const renamed = await client.send('person.name', { who: came[3]!.id, name: ' Old Ember ' });
  expect(renamed.find(p => p.id === came[3]!.id)!.name).toBe('Old Ember');
  const line = await client.send('legion.station', { who: came[3]!.id, marches: true });
  expect(line.leaders.find(l => l.id === came[3]!.id)!.marches).toBe(true);
  expect((await client.read('people')).find(p => p.id === came[3]!.id)!.marches).toBe(true);
});

test('anybody has a sheet of their own, and a stranger has none', async () => {
  const client = fixtureClient(), p = people.find(x => x.rarity)!, sheet = await client.read(`hero/${p.id}`);
  expect([sheet.hero.name, sheet.hero.species, sheet.hero.level]).toEqual([p.name, p.kind, p.level]);
  expect((await client.read(`tree/${p.id}`)).nodes.length).toBeGreaterThan(0);
  await expect(client.read('hero/nobody')).rejects.toThrow('nobody of that name');
});
