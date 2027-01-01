import type { BattleCommand, Hex } from '#port';

const at = (q: number, r: number): Hex => ({ q, r });
const use = (skill: string, h: Hex): BattleCommand => ({ do: 'skill', skill: `skill.${skill}`, at: h });
const go = (h: Hex): BattleCommand => ({ do: 'move', to: h });
const end: BattleCommand = { do: 'end' };

/** One whole fight from the opening to the win: a shove into fire, a death by burning, a charge into the rim,
 *  a ward, a sweep that lights the brush. Films, screenshots and the test all play it. */
export const demo: readonly BattleCommand[] = [
  go(at(1, 1)), use('strike', at(2, 1)), end,
  go(at(0, 0)), use('strike', at(1, 0)), end,
  use('rally', at(1, 0)), use('shoulder-charge', at(4, -2)), end,
  use('strike', at(1, 0)), go(at(1, -1)), end,
  go(at(2, -3)), use('stone-oath', at(2, -3)), use('cinder-sweep', at(2, -4)), end,
  go(at(1, -3)), use('strike', at(1, -4)),
];
