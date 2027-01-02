import { expect, test } from 'vitest';
import { sent } from '#band';
import { fixtureClient } from '#fixture';
import type { GameClient } from '#port';

const gone = async (): Promise<never> => { throw new Error('The game server does not answer.'); };

test('a load that is refused, or a server that is gone, is told, and the page goes on with what is true', async () => {
  const client: GameClient = fixtureClient(), read = () => client.read('burden'), had = await read(), from = had.line.find(b => b.pack.some(p => !p.gear))!, good = from.pack.find(p => !p.gear)!, move = (n: number) => client.send('band.move', { good: good.id, n, from: from.id, to: 'ground' });
  const refused = await sent(move(good.n + 9), read, had);
  expect(refused).toEqual({ now: had, why: expect.stringContaining('Move from 1 to') });
  expect(await sent(gone(), gone, had)).toEqual({ now: had, why: 'The game server does not answer.' });
  // It was done, and only the answer was lost: what is shown next is what came of it.
  const lost = await sent(move(1).then(gone), read, had);
  expect(lost.why).not.toBeNull(); expect(lost.now.ground).not.toEqual(had.ground);
  expect((await sent(client.send('band.auto', null), read, lost.now)).why).toBeNull();
});

test('a barter that is refused, or a server that is gone, is told, and the scale stands for the next one', async () => {
  const client: GameClient = fixtureClient(), read = () => client.read('market'), had = await read(), take = { items: [had.gear[0]!.item.id], bodies: {} };
  const refused = await sent(client.send('market.barter', { give: { goods: {}, items: [] }, take }), read, had);
  expect(refused.why).toBeTruthy(); expect(refused.now).toEqual(had);
  expect(await sent(gone(), gone, had)).toEqual({ now: had, why: 'The game server does not answer.' });
  const { scale } = await client.preview('market.barter', { give: { goods: {}, items: [] }, take }), goods = Object.fromEntries(scale.even!.add.map(t => [t.id, t.n]));
  const agreed = await sent(client.send('market.barter', { give: { goods, items: [] }, take }), read, had);
  expect(agreed.why).toBeNull(); expect(agreed.now.gear).toHaveLength(had.gear.length - 1);
});
