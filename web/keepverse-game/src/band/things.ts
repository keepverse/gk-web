import { goodPicture, itemImage } from '#art';
import { h, type Say } from '#kit';
import type { ItemView, ThingView } from '#port';

/** The picture of anything that can be carried, by its id. */
export type Looks = (id: string) => string;
const goods = new Map<string, string>();
export const goodImage: Looks = id => { let url = goods.get(id); if (!url) goods.set(id, (url = `data:image/svg+xml,${encodeURIComponent(goodPicture(id))}`)); return url; };
/** Gear is drawn from what is known of it, everything else is a good. */
export function looksOf(items: Iterable<ItemView>): Looks { const gear = new Map([...items].map(i => [i.id, itemImage(i, i.rarity)])); return id => gear.get(id) ?? goodImage(id); }

/** One kind of thing and how many: a picture with its number. */
export const thing = (t: ThingView, looks: Looks = goodImage, more = ''): HTMLElement => h('span', { class: `thing ${more}`, title: t.name }, h('img', { src: looks(t.id), alt: '', draggable: 'false' }), h('b', null, t.n), h('span', { class: 'sr' }, ` ${t.name}`));
export const things = (list: readonly ThingView[], looks?: Looks, more = ''): HTMLElement => h('span', { class: `things ${more}` }, ...list.map(t => thing(t, looks)));

/** "12 Ore, 3 Salt and 1 Oil". */
export function told(list: readonly ThingView[], say: Say): string {
  const each = list.map(t => `${t.n} ${t.name}`);
  return each.length > 1 ? say('legion.and', { a: each.slice(0, -1).join(', '), b: each.at(-1)! }) : each[0] ?? '';
}
/** The same things once each, whatever heap they lie in. */
export const gathered = (list: readonly ThingView[]): ThingView[] => { const sum = new Map<string, ThingView>(); for (const t of list) sum.set(t.id, { id: t.id, name: t.name, n: (sum.get(t.id)?.n ?? 0) + t.n }); return [...sum.values()].sort((a, b) => b.n - a.n); };
