import { expect, test } from 'vitest';
import type { BattleEvent, Hex } from '#port';
import { score } from './score.ts';

const at = (q: number, r: number): Hex => ({ q, r });
const places = new Map([['a', at(0, 0)], ['b', at(2, 0)]]);
const hit = (beat: number, by: string, actor: string, source: string): BattleEvent => ({ beat, source, type: 'Hit', actor, by, amount: 5, hp: 10, ward: 0, tags: ['Melee'], boosts: [] });

test('steps of one walk join, and start where the actor stood', () => {
  const [walk, ...rest] = score([{ beat: 1, source: 'move', type: 'Moved', actor: 'a', path: [at(1, 0)], how: 'walk' }, { beat: 2, source: 'move', type: 'Moved', actor: 'a', path: [at(1, 1)], how: 'walk' }], places);
  expect(rest).toHaveLength(0);
  expect(walk).toMatchObject([{ path: [at(0, 0), at(1, 0), at(1, 1)] }]);
});

test('something that happens on the way splits the walk, in order', () => {
  const cues = score([
    { beat: 1, source: 'move', type: 'Moved', actor: 'a', path: [at(1, 0)], how: 'pushed' }, { beat: 1, source: 'ground.ember', type: 'Status', actor: 'a', status: { id: 'status.burning', stacks: 1, left: 2 }, gone: false },
    { beat: 1, source: 'move', type: 'Moved', actor: 'a', path: [at(1, 1)], how: 'pushed' },
  ], places);
  expect(cues.map(c => c[0]!.type)).toEqual(['Moved', 'Status', 'Moved']);
  expect(cues[2]).toMatchObject([{ path: [at(1, 0), at(1, 1)] }]);
});

test('a skill swings once; an answer gets a swing of its own', () => {
  const acted: BattleEvent = { beat: 1, source: 's', type: 'Acted', actor: 'a', skill: 's', tags: [], at: at(2, 0), area: [], target: null };
  const cues = score([acted, hit(2, 'a', 'b', 's'), hit(2, 'a', 'c', 's'), hit(3, 'b', 'a', 'riposte')], places);
  expect(cues.map(c => c.map(x => x.type))).toEqual([['Acted'], ['Hit', 'Hit'], ['Swing'], ['Hit']]);
  expect(cues[2]).toMatchObject([{ actor: 'b', target: 'a', source: 'riposte' }]);
});
