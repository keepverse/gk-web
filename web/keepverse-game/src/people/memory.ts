import { itemImage } from '#art';
import { h, type Say } from '#kit';
import type { ContractView, GraveView, LeftView } from '#port';
import { deedsOf, type Bond } from './bond.ts';

/** How somebody ended, in one sentence. */
export const endOf = (g: GraveView, say: Say): string => (!g.where ? say('parting.way') : g.by ? say('parting.struck', { by: g.by, where: g.where }) : say('parting.wound', { where: g.where }));

/** What they did, as much as is told at a grave: how long they marched, and the best of it. */
export const praiseOf = (g: GraveView, bond: Bond, say: Say, most = 3, own = false): string[] => { const r = bond.renown.find(x => x.who === g.id), [marched, ...did] = deedsOf(r, say, own); return [...(r?.fights ? [marched!.text] : []), ...did.filter(d => d.kind !== 'fell').slice(0, most).map(d => d.text)]; };

const where = (l: LeftView, contracts: readonly ContractView[], say: Say): string => {
  const title = contracts.find(c => c.id === l.offer)?.title;
  return l.where === 'gone' ? say('parting.gone') : l.where === 'field' ? say('parting.field') : l.where === 'captain' ? [say('parting.captain', { by: l.by ?? '' }), title ? say('parting.offer', { title }) : ''].filter(Boolean).join(' ') : l.by ? say('parting.homeBy', { by: l.by }) : say('parting.home');
};
/** What they wore, thing by thing, and where it is now. Null for one who wore nothing. */
export const thingsOf = (g: GraveView, contracts: readonly ContractView[], say: Say): HTMLElement | null => (g.left.length ? h('div', { class: 'relics' }, h('h2', null, say('parting.wore')), ...g.left.map((l, i) => h('p', { class: `relic-${l.where}`, style: `--i:${i}` }, h('img', { src: itemImage(l.item, l.item.rarity), alt: '' }), h('span', null, h('b', null, l.item.name), ` ${where(l, contracts, say)}.`)))) : null);
