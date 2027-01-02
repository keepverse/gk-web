import { bootPicture, goodPicture } from '#art';
import { changeLine, h, type Say } from '#kit';
import type { PoolView, StoresView } from '#port';

/** Nobody counts days further than this. */
const PLENTY = 99;
export const daysTold = (n: number, say: Say): string => (n >= PLENTY ? say('stores.plenty') : String(n));

type Level = 'calm' | 'low' | 'bad';
type Sign = 'food' | 'water' | 'fresh';
const signs: readonly Sign[] = ['food', 'water', 'fresh'];
const level = (sign: Sign, n: number): Level => (sign === 'fresh' ? (n < 50 ? 'bad' : 'calm') : n < 1 ? 'bad' : n < 2 ? 'low' : 'calm');
const written = (sign: Sign, n: number, say: Say): string => (sign === 'fresh' ? `${n}%` : daysTold(n, say));
/** What is red, in words. */
export const alarms = (s: StoresView, say: Say): string[] => signs.filter(x => level(x, s[x]) === 'bad').map(x => (x === 'fresh' ? say('stores.tired', { who: s.weariest }) : say(x === 'food' ? 'stores.noFood' : 'stores.noWater')));
const named = (s: StoresView, sign: Sign, say: Say): string => say(`stores.${sign}`, { n: written(sign, s[sign], say) });

const pictures = new Map<Sign, string>();
const picture = (sign: Sign): string => { let url = pictures.get(sign); if (!url) pictures.set(sign, (url = `data:image/svg+xml,${encodeURIComponent(sign === 'fresh' ? bootPicture() : goodPicture(sign === 'food' ? 'good.grain' : 'good.water'))}`)); return url; };

/** Who is worst off and what goes bad, in words and with no other numbers. `then` is how it would be. */
function slip(s: StoresView, then: StoresView | null, say: Say): string[] {
  const gone = (list: StoresView['spoilt']) => list.map(t => `${t.n} ${t.name}`).join(', ');
  return [
    s.fresh < 100 ? say('stores.weariest', { who: s.weariest }) : say('stores.allFresh'),
    s.fed < 100 ? say('stores.hungriest', { n: s.fed }) : say('stores.noHunger'),
    ...s.soon.slice(0, 3).map(x => say(x.nights > 1 ? 'stores.soon' : 'stores.tonight', { what: `${x.n} ${x.name}`, n: x.nights })),
    ...(s.spoilt.length ? [say('stores.spoilt', { what: gone(s.spoilt) })] : []),
    ...(then?.spoilt.length && gone(then.spoilt) !== gone(s.spoilt) ? [say('stores.wouldSpoil', { what: gone(then.spoilt) })] : []),
  ];
}

export interface StoresOptions {
  /** How it would be: the strip shows now, an arrow, then. */
  then?: StoresView | null | undefined;
  /** How it was before a night that is over now: the strip counts down from it, once. */
  was?: StoresView | null | undefined;
}

let slips = 0;
/** How long food and water last and how fresh those who march are, the same sign wherever it is shown. */
export function storesStrip(now: StoresView, say: Say, { then = null, was = null }: StoresOptions = {}): HTMLElement {
  const id = `stores-slip-${++slips}`, told = then ?? now, words = alarms(told, say), counting: { sign: Sign; value: HTMLElement }[] = [];
  const parts = signs.map(sign => {
    const changed = !!then && then[sign] !== now[sign], value = h('b', null, written(sign, (was ?? now)[sign], say));
    if (was && !changed && was[sign] !== now[sign]) counting.push({ sign, value });
    const moved = changed ? changeLine({ name: '', label: '', before: written(sign, now[sign], say), after: written(sign, then![sign], say), better: then![sign] > now[sign], of: null }) : null;
    return h('span', { class: `st st-${sign} st-${level(sign, told[sign])}${was && now[sign] > was[sign] ? ' swell' : ''}`, 'aria-hidden': 'true' }, h('img', { src: picture(sign), alt: '', draggable: 'false' }), moved ?? value);
  });
  const label = [...signs.map(x => (then && then[x] !== now[x] ? say('stores.becomes', { now: named(now, x, say), then: written(x, then[x], say) }) : named(now, x, say))), ...words].join('. ');
  const strip = h('div', { class: `stores${then ? ' with-then' : ''}`, tabindex: '0', role: 'group', 'aria-label': label, 'aria-describedby': id },
    ...parts, ...(words.length ? [h('em', { class: 'st-alarm', 'aria-hidden': 'true' }, words.join('. '))] : []), h('span', { class: 'stores-slip', role: 'tooltip', id }, ...slip(now, then, say).map(line => h('span', null, line))));
  if (counting.length) countDown(strip, was!, now, counting, say);
  return strip;
}

/** From what it was to what it is, in a second, and then it stands still. */
function countDown(strip: HTMLElement, was: StoresView, now: StoresView, parts: readonly { sign: Sign; value: HTMLElement }[], say: Say): void {
  const set = (k: number) => { for (const { sign, value } of parts) { const at = was[sign] + (now[sign] - was[sign]) * k; value.textContent = written(sign, sign === 'fresh' || now[sign] >= PLENTY || was[sign] >= PLENTY ? Math.round(k < 1 ? at : now[sign]) : Math.round(at * 10) / 10, say); } };
  let start = 0;
  const step = (time: number) => {
    // Whoever wants less motion is told what it is at once.
    if (strip.closest('.calm')) { set(1); return; }
    if (!strip.isConnected) { if (!start) requestAnimationFrame(step); return; }
    start ||= time + 600;
    const k = Math.max(0, Math.min(1, (time - start) / 900));
    set(k);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** What the band had when it lay down, kept over the turn of the page, so that the morning can count down from it once. */
let lain: { save: string | null; stores: StoresView } | null = null;
export const lieDown = (save: string | null, stores: StoresView | null | undefined): void => { lain = stores ? { save, stores } : null; };
export const wake = (save: string | null): StoresView | null => { const had = lain?.save === save ? lain!.stores : null; lain = null; return had; };

/** What is low among what one body spends, as the tag says it: "Tired: -3 speed". */
export const ailing = (pools: readonly PoolView[]): { text: string; means: string }[] => pools.flatMap(p => (p.status ? [{ text: p.takes.length ? `${p.status.name}: ${p.takes.join(', ')}` : p.status.name, means: p.status.text }] : []));

/** What one body has left of what it spends, as thin bars, each with the name of what is low and what that takes. */
export const poolBars = (pools: readonly PoolView[], say: Say): HTMLElement => h('ul', { class: 'pools' }, ...pools.map(p => {
  const low = ailing([p])[0], full = p.most > 0 ? (100 * p.left) / p.most : 100;
  return h('li', { class: low ? 'short' : null, title: low?.means ?? null },
    h('span', null, p.name), h('i', { role: 'img', 'aria-label': say('stores.left', { name: p.name, n: Math.round(full) }) }, h('i', { style: `width:${full.toFixed(1)}%` })), low ? h('b', null, low.text) : null);
}));
