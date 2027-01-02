import { expect, test } from 'vitest';
import type { BurdenView, GameClient, ItemView } from '#port';
import { afterFight } from './after.ts';
import { gathered, goodImage, imageOf } from './things.ts';

const client = (burden: Partial<BurdenView> | null) => ({ read: async () => { if (!burden) throw new Error('nobody carries anything here'); return burden; } }) as unknown as GameClient;
const last = {} as BurdenView['last'], lies = [{ id: 'good.ore', name: 'Ore', n: 3, from: 'spoils', byHand: false, gear: false }] as const;

test('a fight leads to what it left on the ground, and otherwise where the rules say', async () => {
  for (const place of ['camp', 'map'] as const) {
    expect(await afterFight(client({ last, ground: lies }), place)).toBe('burden');
    expect(await afterFight(client({ last, ground: [] }), place)).toBe(place);
    expect(await afterFight(client(null), place)).toBe(place);
  }
  // The reward comes before it, and the book of creatures has a strip of its own.
  for (const place of ['drop', 'compendium'] as const) expect(await afterFight(client({ last, ground: lies }), place)).toBe(place);
});

test('the same good in two heaps is told once', () => {
  expect(gathered([...lies, { id: 'good.salt', name: 'Salt', n: 4 }, { id: 'good.ore', name: 'Ore', n: 5 }])).toEqual([{ id: 'good.ore', name: 'Ore', n: 8 }, { id: 'good.salt', name: 'Salt', n: 4 }]);
});

test('gear that was lost is drawn as what it was, and not as a bundle', () => {
  const axe = { id: 'i7', name: 'Hook-axe', n: 1, item: { id: 'i7', base: 'base.hook-axe', fabled: null, rarity: 'wrought' } as unknown as ItemView };
  expect(imageOf(gathered([axe])[0]!)).not.toBe(goodImage('i7'));
  expect(imageOf({ ...axe, item: null })).toBe(goodImage('i7'));
});
