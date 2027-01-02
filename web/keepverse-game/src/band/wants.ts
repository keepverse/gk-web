import { peddlerFace } from '#art';
import { h, type Say } from '#kit';
import type { PeddlerView } from '#port';
import { goodImage } from './things.ts';

/** What a peddler craves and has had enough of, each with its name. */
export function wants(p: PeddlerView, say: Say): HTMLElement {
  const row = (kind: string, goods: PeddlerView['craves'], word: string) => h('p', { class: kind }, h('b', null, word), ...goods.map(g => h('span', null, h('img', { src: goodImage(g.id), alt: '', title: g.name, draggable: 'false' }), g.name)));
  return h('span', { class: 'wants' }, row('craves', p.craves, say('market.craves')), row('enough', p.enough, say('market.enough')));
}
/** When they come: "after 2 more fights", or that they are here. */
export const comes = (p: PeddlerView, say: Say): string => (p.fights === 0 ? say('market.here') : say(p.fights === 1 ? 'market.comesOne' : 'market.comes', { n: p.fights }));

/** Who comes after the one who is here, and what they will want. */
export const following = (p: PeddlerView, say: Say): HTMLElement => h('div', { class: 'following' }, h('img', { class: 'face', src: peddlerFace(p.name), alt: '' }), h('span', { class: 'who' }, h('b', null, say('market.then', { name: p.name })), h('small', null, comes(p, say))), wants(p, say));
