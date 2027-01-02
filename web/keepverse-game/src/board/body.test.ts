import { expect, test } from 'vitest';
import type { ActorView } from '#port';
import { placeOf } from './body.ts';

const actor = (place: number, side: ActorView['side'], rank: ActorView['rank']) => ({ place, side, rank }) as ActorView;

test('only stacks of the player have a place in the line, and two of one kind have two', () => {
  expect([1, 2, 8].map(n => placeOf(actor(n, 'warband', 'troop')))).toEqual([1, 2, 8]);
  expect(placeOf(actor(1, 'warband', 'hero'))).toBeNull();
  expect(placeOf(actor(3, 'enemy', 'troop'))).toBeNull();
});
