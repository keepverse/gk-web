import { h, type Say } from '#kit';
import type { PeddlerView } from '#port';
import { goodImage } from './things.ts';

/** What a peddler craves and has had enough of, as pictures behind what they give for it. */
export function wants(p: PeddlerView, say: Say): HTMLElement {
  const row = (kind: string, percent: number, goods: PeddlerView['craves'], word: string) => h('p', { class: kind, 'aria-label': `${word}: ${goods.map(g => g.name).join(', ')}` }, h('b', null, `${percent}%`), ...goods.map(g => h('img', { src: goodImage(g.id), alt: '', title: g.name, draggable: 'false' })));
  return h('span', { class: 'wants' }, row('craves', p.craved, p.craves, say('market.craves')), row('enough', p.had, p.enough, say('market.enough')));
}
/** When they come: "after 2 more fights", or that they are here. */
export const comes = (p: PeddlerView, say: Say): string => (p.fights === 0 ? say('market.here') : say(p.fights === 1 ? 'market.comesOne' : 'market.comes', { n: p.fights }));
