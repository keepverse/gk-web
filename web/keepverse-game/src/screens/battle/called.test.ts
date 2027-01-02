import { expect, test } from 'vitest';
import type { BattleView, GameClient } from '#port';
import { underTheirNames } from './called.ts';

test('a stack with a name of its own stands under it, and nobody else is renamed', async () => {
  const view = { actors: [{ name: 'Spearmen', facts: [{ name: 'The Long Row', value: '2 of 2 fights won', kind: 'companies' }] }, { name: 'Bowmen', facts: [] }], before: null } as unknown as BattleView;
  const client = underTheirNames({ read: async () => view, preview: async () => ({ path: [] }), send: async () => ({ events: [], view }) } as unknown as GameClient);
  expect((await client.read('battle')).actors.map(a => a.name)).toEqual(['The Long Row', 'Bowmen']);
  expect((await client.send('battle.act', { do: 'end' })).view.actors[0]!.name).toBe('The Long Row');
  expect(await client.preview('battle.act', { do: 'end' })).toEqual({ path: [] });
});
