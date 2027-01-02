import { h, type Say } from '#kit';
import type { BackView, BurdenView } from '#port';

/** How many they are: "40", or "40 + 8" when something worn lends eight more for a fight. */
export const counted = (b: Pick<BackView, 'bodies' | 'lent'>, say: Say): HTMLElement => h('b', b.lent > 0 ? { title: say('burden.lent', { n: b.lent }) } : null, b.bodies, b.lent > 0 ? h('i', { class: 'lent' }, ` + ${b.lent}`) : null);

/** How full every back is, as a row of little packs: one for each in the line, filled as far as it is full. */
export function backs({ line, levels }: Pick<BurdenView, 'line' | 'levels'>, say: Say): HTMLElement {
  const of = levels.map(l => ({ name: l.name, n: line.filter(b => b.level.id === l.id).length })).filter(x => x.n);
  return h('span', { class: 'backs', role: 'img', 'aria-label': say('camp.backs', { what: of.map(x => `${x.n} ${x.name}`).join(', ') }) }, ...line.map(b => h('i', { class: `at-${Math.min(2, levels.findIndex(l => l.id === b.level.id))}`, style: `--full:${b.share}%` })));
}
