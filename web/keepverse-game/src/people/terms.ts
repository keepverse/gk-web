import { iconOf } from '#art';
import { h, svg, type Say } from '#kit';
import type { LegionView, StackView } from '#port';

/** The leadership of which there is not enough left for one more body of them. */
export const lacking = (s: StackView, legion: Pick<LegionView, 'leadership'>): readonly { id: string; name: string }[] =>
  s.short ? s.asks.filter(a => { const l = legion.leadership.find(x => x.id === a.id); return !l || l.has - l.used < a.amount; }) : [];

/** The unled ones of others trouble it: it obeys less than its own bodies explain. */
export const uneasy = (s: StackView): boolean => s.control < (100 * (s.covered + s.led)) / s.bodies - 0.2;

/** "Might", "Might and Vigour". */
export const both = (names: readonly string[], say: Say): string => (names.length > 1 ? say('legion.and', { a: names.slice(0, -1).join(', '), b: names.at(-1)! }) : names[0] ?? '');

/** One line about those who will not do as told in the next fight, or null. Slight unrest is no news. */
export function warning(legion: Pick<LegionView, 'stacks'>, say: Say): string | null {
  const unled = legion.stacks.filter(s => s.short), leaving = legion.stacks.filter(s => s.leaves), names = (list: readonly StackView[]) => both(list.map(s => s.name), say);
  if (!unled.length && !leaving.length) return null;
  return [unled.length > 2 ? say('people.unruly', { n: unled.length }) : say('people.unrulyNames', { name: names(unled) }), leaving.length ? (leaving.length === unled.length ? say('people.theyMayLeave') : say('people.mayLeave', { name: leaving.length > 2 ? leaving.length : names(leaving) })) : ''].filter(Boolean).join(' ');
}

/** One in so many, as people say it: 1.3 is three in four. */
export function often(oneIn: number): { n: number; of: number } {
  let best = { n: 1, of: Math.round(oneIn) }, miss = Infinity;
  for (const of of [2, 3, 4, 5, 10]) for (let n = 1; n < of; n++) { const m = Math.abs(n / of - 1 / oneIn) + of * 0.004; if (m < miss) { miss = m; best = { n, of }; } }
  return oneIn > 5.5 ? { n: 1, of: Math.round(oneIn) } : best;
}

/** What follows when they do not fully obey, each with its sign. */
export function follows(s: StackView, say: Say): HTMLElement[] {
  if (s.control >= 100) return [];
  const line = (icon: string, text: string) => h('li', null, svg(iconOf(icon)), h('span', null, text));
  return [
    line('skill.strike', say('legion.less', { n: Math.round(100 - s.control) })),
    ...(s.astray ? [line('mark.astray', say(often(s.astray).n === 1 ? 'legion.ownTurn' : 'legion.ownTurns', often(s.astray)))] : []),
    ...(s.wild ? [line('mark.wild', say('legion.friends'))] : []), ...(s.late ? [line('mark.hold', say('legion.last'))] : []),
    ...(s.leaves ? [line('mark.leave', say('legion.leaves', { n: s.leaves }))] : []),
  ];
}
