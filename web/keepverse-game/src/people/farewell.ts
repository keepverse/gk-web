import { armed, bandage, figureOf, homeOf, iconOf, itemImage, portraitOf, soul, type Inks } from '#art';
import { grouped, h, rim, sheet, svg, type Say } from '#kit';
import type { CountView, ItemView, LegionView, TakenView } from '#port';
import { woundOf, type Bond } from './bond.ts';
import { both } from './terms.ts';
import { welcome } from './welcome.ts';

/** Printed in the book, in the brown of old ink: whoever is drawn so is not among the living figures any more. */
const print: Inks = { ink: '#4a3326', paper: '#ead9b4', cloth: '#b79b72', deep: '#876b4b', metal: '#d8c7a2', metalDeep: '#9c8360', wood: '#a98a62', skin: '#e2cda4', gold: '#c9ad78', accent: '#a37a52' };
const printed = (kind: string): string => `data:image/svg+xml,${encodeURIComponent(figureOf(kind).draw(print).replace(/viewBox="[^"]*" width="\d+" height="\d+"/, 'viewBox="-60 -90 600 600" width="480" height="480"').replaceAll('#1b1830', print.ink))}`;
const row = (people: readonly CountView[], name: string) => h('ul', { class: name }, ...people.map((c, i) => h('li', { style: `--i:${i}` }, h('img', { src: printed(c.kind), alt: '' }), h('span', null, h('b', null, c.bodies), ` ${c.name}`))));


/** Those with a name who fell and live, each with their wound, and those who died of it. */
const fallen = (legion: LegionView, bond: Bond) => (legion.after?.down ?? []).filter(d => !d.dead).map(d => ({ ...d, kind: legion.leaders.find(l => l.id === d.id)?.kind ?? null, marches: !!legion.leaders.find(l => l.id === d.id)?.marches, wound: woundOf(bond, d.id) }));
const died = (legion: LegionView, bond: Bond) => bond.wounds.graves.filter(g => legion.after?.down.some(d => d.id === g.id));

/** Which fight of a tale was told last. It is known by the number of fights the player has been in, and for good: no other page tells
 *  it again, nor the same one when the tale is opened another day. */
const KEY = 'keepverse.told', here = new Map<string, number>();
const readTold = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>; } catch { return {}; } };
export interface Fight { save: string; number: number }
export const lastFight = (save: string | null, bond: Bond, who: string | undefined): Fight => ({ save: save ?? '', number: bond.renown.find(r => r.who === who)?.fights ?? 0 });
const keep = ({ save, number }: Fight): void => { here.set(save, number); try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...Object.entries(readTold()).filter(([k]) => k !== save), [save, number]].slice(-40)))); } catch { /* Then it holds until the page is loaded anew. */ } };
/** Whether its leaf has been read. */
export const wasTold = ({ save, number }: Fight): boolean => (here.get(save) ?? readTold()[save]) === number;
const nobody = { fell: [], left: [], down: [], yielded: null };
/** True when there is something to tell of the last fight that no page has told yet. `goods` is what was lost of what they carried. */
export const untold = (legion: LegionView, fight: Fight, goods: HTMLElement | null = null): boolean => { const after = legion.after ?? nobody; return (after.fell.length + after.left.length + after.down.length > 0 || !!after.yielded || !!goods) && !wasTold(fight); };

/** The toll of the last fight in one line of faces, for a place where people walk past. Null when nobody was lost. */
export function toll(legion: LegionView, bond: Bond, say: Say, open: () => void): HTMLButtonElement | null {
  const after = legion.after, gone = [...(after?.fell ?? []), ...(after?.left ?? [])], down = fallen(legion, bond), dead = died(legion, bond);
  if (!gone.length && !down.length && !dead.length) return null;
  const told = [...dead.map(g => say('people.isDead', { name: g.name })), ...down.map(d => `${d.name}: ${d.wound?.word.name ?? ''}`)];
  return h('button', { type: 'button', class: 'toll', onclick: open, 'aria-label': [gone.length ? `${say('people.fell')}: ${gone.map(c => `${c.bodies} ${c.name}`).join(', ')}` : '', ...told].filter(Boolean).join('. ') }, h('i', { style: `clip-path:${rim(245, 'torn')}` }),
    h('span', null, ...dead.map(g => h('small', { class: 'toll-dead' }, say('people.isDead', { name: g.name }))), ...(gone.length ? [h('small', null, say('people.fell')), h('span', { class: 'toll-row' }, ...gone.map(c => h('span', null, h('img', { src: printed(c.kind), alt: '' }), h('b', null, c.bodies))))] : []), ...down.map(d => h('span', { class: 'toll-rests' }, svg(bandage((d.wound?.tier ?? 1) / (d.wound?.tiers ?? 3))), `${d.name}: ${d.wound?.word.name ?? ''}`))));
}

/** What the last fight did to one's people, before anything is won: who fell for good, who fell and will stand again, who left, whose
 *  souls came, and who would come along. It is over when the player turns the page. `ask` and `take` are the rules' answer to taking
 *  some of them in; `lost` says it aloud, and `goods` names what became of their packs. */
export function farewell(holder: HTMLElement, legion: LegionView, souls: readonly TakenView[], bond: Bond, fight: Fight, { say, signal, ask, take, sound, home = [], lost = false, goods = null }: { say: Say; signal: AbortSignal; ask: (n: number) => Promise<LegionView | string>; take: (n: number) => Promise<void>; sound: (what: 'rustle' | 'unfold' | 'denied') => void; /** What the player's dead wore, won back. */ home?: readonly ItemView[]; lost?: boolean; goods?: HTMLElement | null }): Promise<void> {
  const after: NonNullable<LegionView['after']> = legion.after ?? nobody, down = fallen(legion, bond), lost_ = died(legion, bond);
  if (!(home.length || goods || after.fell.length || after.left.length || down.length || lost_.length || after.yielded || souls.length)) return Promise.resolve();
  keep(fight);
  return new Promise(done => {
    const end = () => { if (root.classList.contains('over')) return; root.classList.add('over'); sound('rustle'); setTimeout(() => root.remove(), 420); done(); };
    const on = sheet({ tag: 'button', seed: 41, corner: 8, className: `act${after.yielded ? ' quiet' : ''}` }, say(after.yielded ? 'people.leave' : 'people.goOn'));
    on.addEventListener('click', end, { signal });
    const named = souls.flatMap(t => t.called);
    const harvest = souls.length ? h('section', { class: 'harvest' }, named.length ? h('p', { class: 'named' }, say('people.felled', { who: both(named, say) })) : null, h('h3', null, svg(soul()), say('people.souls', { n: grouped(souls.reduce((n, t) => n + t.souls, 0)) })), h('ul', null, ...souls.map((t, i) => h('li', { style: `--i:${i}` }, h('b', null, t.bodies), ` ${t.name}`, h('em', null, grouped(t.souls)))))) : null;
    const relics = home.length ? h('ul', { class: 'came-home' }, ...home.map((item, i) => h('li', { style: `--i:${i}` }, h('img', { src: itemImage(item, item.rarity), alt: '' }), h('span', null, say('people.cameHome', { who: item.once ?? '', item: item.name }))))) : null;
    const dead = after.fell.length || after.left.length || down.length || lost_.length || goods ? h('section', { class: 'gone' }, h('i', { class: 'under', style: `clip-path:${rim(241, 'torn')}` }), h('i', { style: `clip-path:${rim(242, 'torn')}` }), h('div', null,
      ...(lost_.length ? [h('ul', { class: 'mourned' }, ...lost_.map((g, i) => h('li', { style: `--i:${i}` }, h('img', { src: printed(g.kind), alt: '' }), h('span', null, h('b', null, say('people.isDead', { name: g.name })), g.by ? say('people.struckBy', { by: g.by }) : ''))))] : []),
      ...(after.fell.length ? [h('h2', null, say('people.fell')), row(after.fell, 'fell')] : []),
      ...(down.length ? [h('h3', null, say('people.down')), h('ul', { class: 'down' }, ...down.map((d, i) => h('li', { class: d.wound?.deadly ? 'deadly' : null, style: `--i:${i + after.fell.length};--of:${homeOf(d.kind ?? '').pale}` }, d.kind ? h('img', { src: portraitOf(armed(d.kind), 'warband'), alt: '' }) : null, h('span', null, h('b', null, d.name), ...(d.wound ? [h('strong', null, svg(bandage(d.wound.tier / d.wound.tiers)), d.wound.word.name), ` ${d.wound.word.text} ${say('bond.woundTakes', { n: d.wound.health })} ${say(d.wound.until === 1 ? 'bond.woundCampOne' : 'bond.woundCamp', { n: d.wound.until })}`] : [])))))] : []),
      ...(after.left.length ? [h('h3', null, svg(iconOf('mark.leave')), say('people.left')), row(after.left, 'left')] : []),
      ...(goods ? [goods] : []))) : null;
    const card = after.yielded ? welcome(after.yielded, legion, { say, signal, ask, take: n => { void take(n).then(() => { sound('unfold'); end(); }, () => sound('denied')); } }) : null;
    const root = h('div', { class: `farewell${dead ? '' : ' no-dead'}`, role: 'dialog', 'aria-label': say('people.after') }, h('i', { class: 'flame', 'aria-hidden': 'true' }), dead ? h('div', { class: 'toll-side' }, lost ? h('h1', null, say('people.lost')) : null, dead, relics, harvest) : null,
      h('div', { class: 'come' }, dead ? null : h('p', { class: 'none-fell' }, say('people.noneFell')), dead ? null : relics, dead ? null : harvest, card ? h('section', { class: 'offer' }, h('i', { class: 'under', style: `clip-path:${rim(243, 'torn')}` }), h('i', { style: `clip-path:${rim(244)}` }), card.root) : null, card ? h('p', null, say('people.wait')) : null, on));
    root.addEventListener('keydown', e => { if (e.key === 'Escape') { end(); e.stopPropagation(); } }, { signal });
    holder.append(root);
    setTimeout(() => (card?.take ?? on).focus({ preventScroll: true }), 60);
  });
}
