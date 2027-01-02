import { expect, test } from 'vitest';
import { fixtureClient } from './index.ts';

test('the press takes whom it is given, and nobody else', async () => {
  const client = fixtureClient(), before = await client.read('fusion'), people = await client.read('people'), free = people.slice(1).filter(p => !p.marches && !p.locked);
  const pair = before.book.find(b => b.of.every(k => free.some(p => p.kind === k?.kind)))!, [a, b] = pair.of.map(k => free.find(p => p.kind === k!.kind)!);
  // A preview changes nobody.
  expect((await client.preview('fusion.make', { first: a!.id, second: b!.id, keep: [] })).picks.length).toBeGreaterThan(0);
  expect(await client.read('people')).toEqual(people);
  const who = await client.send('fusion.make', { first: a!.id, second: b!.id, keep: [] }), after = await client.read('people');
  expect(after.some(p => p.id === a!.id || p.id === b!.id)).toBe(false);
  expect(after.find(p => p.id === who)!.from).toBe(`${a!.name} and ${b!.name}`);
  expect((await client.read('fusion')).people.find(p => p.who === who)!.given).toEqual([a!.name, b!.name]);
});

test('a star takes as many of one rung as the page says', async () => {
  const client = fixtureClient(), { people } = await client.read('fusion'), all = await client.read('people'), free = people.filter(p => all.some(x => x.id === p.who && !x.marches && !x.locked)), one = free.find(p => free.filter(x => x.rung === p.rung).length > p.takes!)!;
  const given = free.filter(x => x.rung === one.rung && x !== one).slice(0, one.takes!).map(x => x.who);
  await expect(client.send('fusion.star', { who: one.who, given: given.slice(1) })).rejects.toThrow('takes');
  expect((await client.send('fusion.star', { who: one.who, given })).people.find(p => p.who === one.who)).toMatchObject({ stars: one.stars + 1, given: expect.arrayContaining([]) });
  expect((await client.read('people')).some(p => given.includes(p.id))).toBe(false);
});
