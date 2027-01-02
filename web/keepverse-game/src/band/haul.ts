import { iconOf, peddlerFace } from '#art';
import { h, svg, type Say } from '#kit';
import type { HaulsView, HaulView } from '#port';
import { promised } from './promise.ts';
import { thing, told } from './things.ts';
import { share } from './share.ts';
import { comes } from './wants.ts';

/** What the people of a contract carry, in one glance: what is craved stands out, what all of it would bring there beside the
 *  other contracts, and how full it would make the band, now and after. */
export function haulOf(haul: HaulView, { peddler, band, levels }: HaulsView, say: Say): HTMLElement | null {
  if (!haul.goods.length) return null;
  // The bar is of all backs together, and the word beside it of the fullest of them.
  const now = band.share, then = Math.max(now, haul.band.share), at = Math.max(0, ...haul.line.map(b => levels.findIndex(l => l.id === b.level.id)));
  const which = (why: readonly string[]) => why.find(w => w === 'craved' || w === 'enough') ?? 'plain';
  return h('div', { class: 'haul' }, h('span', { class: 'sr' }, `${say('contracts.carry')}: `),
    h('ul', null, ...haul.goods.map(g => h('li', { class: `${which(g.why)}${g.promise ? ' promised' : ''}`, title: g.promise ? `${g.name}. ${promised(g.promise, say)}` : null }, thing(g), g.why.includes('craved') ? [svg(iconOf('mark.craved')), h('span', { class: 'sr' }, say('market.craved'))] : null, g.promise ? h('em', null, promised(g.promise, say)) : null))),
    h('p', { class: 'sum', title: say('haul.pays', { name: peddler.name, when: comes(peddler, say) }) }, h('img', { src: peddlerFace(peddler.name), alt: '' }), share(haul.share, say('haul.brings', { name: peddler.name, n: haul.share }))),
    h('p', { class: `fill at-${Math.min(2, at)}`, title: haul.line.map(b => say('burden.backShort', { name: b.named || b.bodies === 1 ? b.name : `${b.bodies} ${b.name}`, share: b.share, level: b.level.name })).join('\n') },
      h('i', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${now}%` }), h('u', { style: `left:${now}%;width:${then - now}%` }), ...levels.slice(0, -1).map(l => h('s', { style: `left:${l.upTo}%` }))),
      h('span', null, say('haul.fills', { now, then: haul.band.share })), at ? h('b', null, say('haul.worst', { n: haul.line.filter(b => b.level.id === levels[at]!.id).length, level: levels[at]!.name })) : null),
    haul.left.length ? h('p', { class: 'stays' }, say('haul.stays', { what: told(haul.left, say) })) : null);
}
