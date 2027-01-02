import { expect, test } from 'vitest';
import type { ActorView } from '#port';
import { placeOf } from './body.ts';

const actor = (id: string, side: ActorView['side'], rank: ActorView['rank']) => ({ id, side, rank }) as ActorView;

test('only stacks of the player have a place in the line, and two of one kind have two', () => {
  expect(['troops', 'troops-2', 'troops-8'].map(id => placeOf(actor(id, 'warband', 'troop')))).toEqual([1, 2, 8]);
  expect(placeOf(actor('hero', 'warband', 'hero'))).toBeNull();
  expect(placeOf(actor('foe-3', 'enemy', 'troop'))).toBeNull();
});
