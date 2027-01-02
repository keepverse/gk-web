import { expect, test } from 'vitest';
import type { BattleView } from '#port';
import { reachOf } from './reading.ts';

const at = (q: number) => ({ q, r: 0 }), actor = (id: string, side: string, q: number, hp = 9) => ({ id, side, at: at(q), hp: { now: hp, max: 9 } }), skill = (id: string, ready: boolean, ...targets: number[]) => ({ id, ready, targets: targets.map(at) });
const view = { actors: [actor('me', 'warband', 0), actor('friend', 'warband', 1), actor('near', 'enemy', 2), actor('far', 'enemy', 4), actor('dead', 'enemy', 3, 0)], choices: { actor: 'me', move: [], skills: [skill('mend', true, 1), skill('strike', true, 2, 3), skill('hook', true, 2, 4), skill('tired', false, 2, 4)] } } as unknown as BattleView;

test('whom one reaches are living enemies a ready skill may be aimed at, those first whom most skills reach', () => {
  expect(reachOf(view, 'me').map(r => [r.who.id, ...r.by.map(s => s.id)])).toEqual([['near', 'strike', 'hook'], ['far', 'hook']]);
  expect(reachOf(view, 'friend')).toEqual([]);
});
