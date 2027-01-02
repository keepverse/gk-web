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
