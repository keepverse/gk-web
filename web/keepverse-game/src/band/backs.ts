import { h, type Say } from '#kit';
import type { BurdenView } from '#port';

/** How full every back is, as a row of little packs: one for each in the line, filled as far as it is full. */
export function backs({ line, levels }: Pick<BurdenView, 'line' | 'levels'>, say: Say): HTMLElement {
  const of = levels.map(l => ({ name: l.name, n: line.filter(b => b.level.id === l.id).length })).filter(x => x.n);
  return h('span', { class: 'backs', role: 'img', 'aria-label': say('camp.backs', { what: of.map(x => `${x.n} ${x.name}`).join(', ') }) }, ...line.map(b => h('i', { class: `at-${Math.min(2, levels.findIndex(l => l.id === b.level.id))}`, style: `--full:${b.share}%` })));
}
