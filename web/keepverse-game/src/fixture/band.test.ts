import { expect, test } from 'vitest';
import type { BurdenView } from '#port';
import { fixtureClient } from './index.ts';
import { burden as recorded, contracts, market } from './pages.ts';

const all = (v: BurdenView): Record<string, number> => { const sum: Record<string, number> = {}; for (const t of [...v.line.flatMap(b => b.pack), ...v.ground]) sum[t.id] = (sum[t.id] ?? 0) + t.n; return sum; };

test('the recorded band has something on a back, on the ground and on a cart', () => {
  expect(recorded.ground.length).toBeGreaterThan(0);
  expect(recorded.last?.taken.length).toBeGreaterThan(0);
  expect(new Set(recorded.line.map(b => b.level.id)).size).toBe(recorded.levels.length);
  expect(market.here && market.gear.length > 0 && market.people.length > 0).toBe(true);
  // The board tells what its people carry as facts that bear the id of a good.
  for (const c of contracts) expect(c.foes.some(f => f.facts.some(x => recorded.goods.some(g => g.id === x.kind)))).toBe(true);
});

test('moving a load by hand loses nothing, and a preview does nothing', async () => {
  const client = fixtureClient(), before = await client.read('burden'), from = before.line.find(b => b.share > 50)!, good = from.pack.find(p => !p.gear && p.n > 2)!;
  const seen = await client.preview('band.move', { good: good.id, n: 2, from: from.id, to: 'ground' });
  expect(all(seen)).toEqual(all(before));
  expect(await client.read('burden')).toEqual(before);
  expect(await client.send('band.move', { good: good.id, n: 2, from: from.id, to: 'ground' })).toEqual(seen);
  await expect(client.send('band.move', { good: good.id, n: good.n + 9, from: from.id, to: 'ground' })).rejects.toThrow('Move from 1 to');
  const packed = await client.send('band.auto', null);
  expect(all(packed)).toEqual(all(before));
  expect(packed.line.every(b => b.share <= 100 && b.pack.every(p => !p.byHand))).toBe(true);
});

test('the scale answers while it is not level, what makes it even does, and a barter never gives as much of everything and more of one', async () => {
  const client = fixtureClient(), m = await client.read('market'), item = m.gear[0]!.item.id, take = { items: [item], bodies: {} };
  const { scale } = await client.preview('market.barter', { give: { goods: {}, items: [] }, take });
  expect(scale.level).toBe(false);
  await expect(client.send('market.barter', { give: { goods: {}, items: [] }, take })).rejects.toThrow();
  const goods = Object.fromEntries(scale.even!.add.map(t => [t.id, t.n])), even = await client.preview('market.barter', { give: { goods, items: [] }, take });
  expect(even.scale.level).toBe(true);
  const after = await client.send('market.barter', { give: { goods, items: [] }, take });
  expect(after.gear.some(g => g.item.id === item)).toBe(false);
  expect(after.yours.reduce((n, y) => n + y.have, 0)).toBeLessThan(m.yours.reduce((n, y) => n + y.have, 0));
});
