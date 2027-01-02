import { expect, test } from 'vitest';
import { fixtureClient } from './index.ts';
import { bond, people } from './pages.ts';

test('the toy bond is the recorded one, and looking at a rite ties nothing', async () => {
  const client = fixtureClient(), of = bond.pacts.people.find(p => p.bound && p.nextAt !== null && p.loyalty + p.brings >= p.nextAt)!;
  for (const page of ['wounds', 'pacts', 'renown', 'patron', 'captures'] as const) expect(await client.read(page)).toEqual(bond[page]);
  const then = (await client.preview('pact.ritual', { who: of.who })).people.find(p => p.who === of.who)!;
  expect([then.loyalty, then.rank]).toEqual([of.loyalty + of.brings, of.next]);
  expect(await client.read('pacts')).toEqual(bond.pacts);
  expect((await client.send('pact.ritual', { who: of.who })).people.find(p => p.who === of.who)).toEqual(then);
});

test('a wound is tended step by step until they are well, and the dead are not among the living', async () => {
  const client = fixtureClient(), worst = [...bond.wounds.hurt].sort((a, b) => b.tier - a.tier)[0]!;
  for (let tier = worst.tier - 1; tier > 0; tier--) expect((await client.send('wound.tend', { who: worst.who })).hurt.find(w => w.who === worst.who)!.tier).toBe(tier);
  expect((await client.send('wound.tend', { who: worst.who })).hurt.some(w => w.who === worst.who)).toBe(false);
  for (const g of bond.wounds.graves) { expect(people.some(p => p.id === g.id)).toBe(false); expect(bond.renown.some(r => r.who === g.id)).toBe(true); }
});
