import { expect, test } from 'vitest';
import type { BattleEvent } from '#port';
import { demo, fixtureClient } from './index.ts';

test('the demo fight is won, and every preview equals what then happens', async () => {
  const client = fixtureClient(), seen = new Set<BattleEvent['type']>();
  let view = await client.read('battle');
  for (const command of demo) {
    const before = new Map(view.actors.map(a => [a.id, a.hp.now]));
    const preview = await client.preview('battle.act', command), step = await client.send('battle.act', command);
    for (const o of preview.outcomes) {
      const own = step.events.filter(e => 'actor' in e && e.actor === o.actor && (e.type === 'Hit' || e.type === 'Impact'));
      if (own.length) expect((own.at(-1) as { hp: number }).hp).toBe(o.hp.after);
      expect(o.hp.before).toBe(before.get(o.actor));
    }
    expect([...step.events].map(e => e.beat)).toEqual([...step.events].map(e => e.beat).sort((a, b) => a - b));
    step.events.forEach(e => seen.add(e.type));
    view = step.view;
  }
  expect(view.result).toBe('won');
  for (const type of ['Moved', 'Hit', 'Impact', 'Tick', 'Ground', 'BodyFell', 'ActorFell', 'Ward', 'Ended'] as const) expect(seen).toContain(type);
});

test('a refused command changes nothing', async () => {
  const client = fixtureClient(), before = await client.read('battle');
  await expect(client.send('battle.act', { do: 'move', to: { q: 4, r: 0 } })).rejects.toThrow('Out of reach');
  expect(await client.read('battle')).toEqual(before);
});

test('the field can be seen as it would be after a move, and seeing it moves nobody', async () => {
  const client = fixtureClient(), now = await client.read('battle'), { actor, move } = now.choices!, to = move.at(-1)!;
  const then = await client.preview('battle.act', { do: 'move', to }, 'battle');
  expect(then.actors.find(a => a.id === actor)!.at).toEqual(to);
  expect(await client.read('battle')).toEqual(now);
});

test('a pack is put down before the fight or for a turn, and an enemy who takes it is over the rim with it when it said, unless it falls', async () => {
  const client = fixtureClient(), before = await client.read('battle'), troop = before.actors.find(a => a.id === 'troop')!, goods = troop.facts.filter(f => f.kind?.startsWith('good.'));
  expect(troop.carries && !troop.down && goods.length > 0).toBe(true);
  const seen = await client.preview('battle.down', { who: ['troop'] });
  expect(seen.piles).toEqual([{ at: troop.at, owner: 'troop', side: 'warband', holds: goods, by: null, off: null }]);
  expect((await client.read('battle')).piles).toEqual([]);
  expect((await client.send('battle.down', { who: ['troop'] })).view.piles).toEqual(seen.piles);
  // It may still be changed until the first order is given.
  expect((await client.send('battle.down', { who: [] })).view.piles).toEqual([]);
  expect((await client.read('battle')).choices!.canPutDown).toBe(true);
  const { view, events } = await client.send('battle.act', { do: 'down' });
  expect(events[0]).toMatchObject({ type: 'PutDown', actor: 'hero' });
  expect(view.actors.find(a => a.id === 'hero')).toMatchObject({ carries: false, down: true });
  await expect(client.send('battle.down', { who: ['troop'] })).rejects.toThrow('The fight is on');
  let now = view; const all: BattleEvent[] = [...events];
  for (let n = 0; n < 8 && !now.result; n++) {
    const due = now.piles.filter(p => p.by && p.off === 1), step = await client.send('battle.act', { do: 'end' });
    all.push(...step.events);
    // Each of ours acts in between, so its turn may not have come yet.
    for (const p of due) if (step.events.some(e => e.type === 'Turn' && e.actor === p.by)) expect(step.events.some(e => (e.type === 'CarriedOff' || e.type === 'Dropped') && e.owner === p.owner)).toBe(true);
    now = step.view;
  }
  expect(all.some(e => e.type === 'TakenUp')).toBe(true);
  expect(all.some(e => e.type === 'CarriedOff')).toBe(true);
  for (const p of now.piles) expect(all.some(e => (e.type === 'PutDown' || e.type === 'LeftBehind') && e.actor === p.owner)).toBe(true);
});
