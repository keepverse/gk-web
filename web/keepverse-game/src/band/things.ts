import { goodPicture, itemImage } from '#art';
import { h, type Say } from '#kit';
import type { BroughtView, ItemView, PayView, ThingView } from '#port';

/** The picture of anything that can be carried, by its id. */
export type Looks = (id: string) => string;
const goods = new Map<string, string>();
export const goodImage: Looks = id => { let url = goods.get(id); if (!url) goods.set(id, (url = `data:image/svg+xml,${encodeURIComponent(goodPicture(id))}`)); return url; };
/** Gear is drawn from what is known of it, everything else is a good. */
export function looksOf(items: Iterable<ItemView>): Looks { const gear = new Map([...items].map(i => [i.id, itemImage(i, i.rarity)])); return id => gear.get(id) ?? goodImage(id); }

/** A piece of gear that is told whole is drawn as what it is, though nobody has it any more. */
export const imageOf = (t: ThingView, looks: Looks = goodImage): string => (t.item ? itemImage(t.item, t.item.rarity) : looks(t.id));

/** One kind of thing and how many: a picture with its number. With `named` among `more` its name can be read as well. */
export const thing = (t: ThingView, looks?: Looks, more = ''): HTMLElement => h('span', { class: `thing ${more}`, title: t.name }, h('img', { src: imageOf(t, looks), alt: '', draggable: 'false' }), h('b', null, t.n), h('span', { class: 'sr' }, ` ${t.name}`));
export const things = (list: readonly ThingView[], looks?: Looks, more = ''): HTMLElement => h('span', { class: `things ${more}` }, ...list.map(t => thing(t, looks)));

/** A price in kind: "14 Ore", or "all 8 Hides and 3 Tools". */
export const inKind = (way: readonly PayView[], say: Say): string => { const each = way.map(t => (t.all ? say(t.n === 1 ? 'market.yourOne' : 'market.all', { n: t.n, name: t.name }) : `${t.n} ${t.name}`)); return each.length > 1 ? say('legion.and', { a: each.slice(0, -1).join(', '), b: each.at(-1)! }) : each[0] ?? ''; };

/** "12 Ore, 3 Salt and 1 Oil". */
export function told(list: readonly ThingView[], say: Say): string {
  const each = list.map(t => `${t.n} ${t.name}`);
  return each.length > 1 ? say('legion.and', { a: each.slice(0, -1).join(', '), b: each.at(-1)! }) : each[0] ?? '';
}
/** What the last fight took from the band, each kind of loss with its own word; null when it took nothing. */
export function losses(last: BroughtView | null | undefined, say: Say): HTMLElement | null {
  const all = ([['burden.stolen', last?.stolen], ['burden.lost', last?.lost]] as const).filter(([, list]) => list?.length);
  return all.length ? h('div', { class: 'losses' }, ...all.map(([word, list]) => h('p', null, h('span', null, say(word)), things(gathered(list!), undefined, 'named')))) : null;
}
/** The same things once each, whatever heap they lie in, under the name of the largest. */
export const gathered = (list: readonly ThingView[]): ThingView[] => { const sum = new Map<string, ThingView>(); for (const t of [...list].sort((a, b) => b.n - a.n)) sum.set(t.id, { id: t.id, name: sum.get(t.id)?.name ?? t.name, n: (sum.get(t.id)?.n ?? 0) + t.n, item: t.item }); return [...sum.values()].sort((a, b) => b.n - a.n); };
