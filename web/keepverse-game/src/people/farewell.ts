import { armed, figureOf, homeOf, iconOf, portraitOf, soul, type Inks } from '#art';
import { grouped, h, rim, sheet, svg, type Say } from '#kit';
import type { CountView, LegionView, TakenView } from '#port';
import { both } from './terms.ts';
import { welcome } from './welcome.ts';

/** Printed in the book, in the brown of old ink: whoever is drawn so is not among the living figures any more. */
const print: Inks = { ink: '#4a3326', paper: '#ead9b4', cloth: '#b79b72', deep: '#876b4b', metal: '#d8c7a2', metalDeep: '#9c8360', wood: '#a98a62', skin: '#e2cda4', gold: '#c9ad78', accent: '#a37a52' };
const printed = (kind: string): string => `data:image/svg+xml,${encodeURIComponent(figureOf(kind).draw(print).replace(/viewBox="[^"]*" width="\d+" height="\d+"/, 'viewBox="-60 -90 600 600" width="480" height="480"').replaceAll('#1b1830', print.ink))}`;
const row = (people: readonly CountView[], name: string) => h('ul', { class: name }, ...people.map((c, i) => h('li', { style: `--i:${i}` }, h('img', { src: printed(c.kind), alt: '' }), h('span', null, h('b', null, c.bodies), ` ${c.name}`))));


/** Commanders who fell live, and rest: who, and for how many fights. */
const fallen = (legion: LegionView): { name: string; kind: string; rests: number }[] => (legion.after?.down ?? []).map(name => { const l = legion.leaders.find(x => x.name === name && x.rests > 0); return { name, kind: l?.kind ?? '', rests: l?.rests ?? 0 }; }).filter(l => l.kind);
const rests = (n: number, say: Say, many = false) => say(many ? (n === 1 ? 'people.downRestOne' : 'people.downRest') : n === 1 ? 'people.downRestsOne' : 'people.downRests', { n });

/** Which fight was told last, so that no other page tells it again, nor the same one after it was loaded anew. */
let told = '';
const memory = { key: 'keepverse.told', read: (): string => { try { return sessionStorage.getItem(memory.key) ?? ''; } catch { return ''; } }, write: (fight: string): void => { try { sessionStorage.setItem(memory.key, fight); } catch { /* Then it holds until the page is loaded anew. */ } } };
const keep = (fight: string): void => { told = fight; memory.write(fight); };
const fightOf = (legion: LegionView, souls: readonly TakenView[]) => JSON.stringify([legion.after, souls]);
/** True when there is something to tell of the last fight that no page has told yet. */
export const untold = (legion: LegionView, souls: readonly TakenView[]): boolean => !!legion.after && (legion.after.fell.length + legion.after.left.length + legion.after.down.length > 0 || !!legion.after.yielded) && ![told, memory.read()].includes(fightOf(legion, souls));

/** The toll of the last fight in one line of faces, for a place where people walk past. Null when nobody was lost. */
export function toll(legion: LegionView, say: Say, open: () => void): HTMLButtonElement | null {
  const after = legion.after, gone = [...(after?.fell ?? []), ...(after?.left ?? [])], down = fallen(legion);
  if (!gone.length && !down.length) return null;
  return h('button', { type: 'button', class: 'toll', onclick: open, 'aria-label': [gone.length ? `${say('people.fell')}: ${gone.map(c => `${c.bodies} ${c.name}`).join(', ')}` : '', ...down.map(d => `${d.name}: ${rests(d.rests, say)}`)].filter(Boolean).join('. ') }, h('i', { style: `clip-path:${rim(245, 'torn')}` }),
    h('span', null, ...(gone.length ? [h('small', null, say('people.fell')), h('span', { class: 'toll-row' }, ...gone.map(c => h('span', null, h('img', { src: printed(c.kind), alt: '' }), h('b', null, c.bodies))))] : []), ...(down.length ? [h('small', null, down.map(d => d.name).join(', ')), h('span', { class: 'toll-rests' }, svg(iconOf('mark.hold')), rests(Math.max(...down.map(d => d.rests)), say, down.length > 1))] : [])));
}

/** What the last fight did to one's people, before anything is won: who fell for good, who fell and will stand again, who left, whose
 *  souls came, and who would come along. It is over when the player turns the page. `ask` and `take` are the rules' answer to taking
 *  some of them in; `lost` says it aloud. */
export function farewell(holder: HTMLElement, legion: LegionView, souls: readonly TakenView[], { say, signal, ask, take, sound, lost = false }: { say: Say; signal: AbortSignal; ask: (n: number) => Promise<LegionView | string>; take: (n: number) => Promise<void>; sound: (what: 'rustle' | 'unfold' | 'denied') => void; lost?: boolean }): Promise<void> {
  const after = legion.after, down = fallen(legion);
  if (!after || !(after.fell.length || after.left.length || down.length || after.yielded || souls.length)) return Promise.resolve();
  keep(fightOf(legion, souls));
  return new Promise(done => {
    const end = () => { if (root.classList.contains('over')) return; root.classList.add('over'); sound('rustle'); setTimeout(() => root.remove(), 420); done(); };
    const on = sheet({ tag: 'button', seed: 41, corner: 8, className: `act${after.yielded ? ' quiet' : ''}` }, say(after.yielded ? 'people.leave' : 'people.goOn'));
    on.addEventListener('click', end, { signal });
    const named = souls.flatMap(t => t.called);
    const harvest = souls.length ? h('section', { class: 'harvest' }, named.length ? h('p', { class: 'named' }, say('people.felled', { who: both(named, say) })) : null, h('h3', null, svg(soul()), say('people.souls', { n: grouped(souls.reduce((n, t) => n + t.souls, 0)) })), h('ul', null, ...souls.map((t, i) => h('li', { style: `--i:${i}` }, h('b', null, t.bodies), ` ${t.name}`, h('em', null, grouped(t.souls)))))) : null;
    const dead = after.fell.length || after.left.length || down.length ? h('section', { class: 'gone' }, h('i', { class: 'under', style: `clip-path:${rim(241, 'torn')}` }), h('i', { style: `clip-path:${rim(242, 'torn')}` }), h('div', null,
      ...(after.fell.length ? [h('h2', null, say('people.fell')), row(after.fell, 'fell')] : []),
      ...(down.length ? [h('h3', null, say('people.down')), h('ul', { class: 'down' }, ...down.map((d, i) => h('li', { style: `--i:${i + after.fell.length};--of:${homeOf(d.kind).pale}` }, h('img', { src: portraitOf(armed(d.kind), 'warband'), alt: '' }), h('span', null, h('b', null, d.name), rests(d.rests, say)))))] : []),
      ...(after.left.length ? [h('h3', null, svg(iconOf('mark.leave')), say('people.left')), row(after.left, 'left')] : []))) : null;
    const card = after.yielded ? welcome(after.yielded, legion, { say, signal, ask, take: n => { void take(n).then(() => { sound('unfold'); end(); }, () => sound('denied')); } }) : null;
    const root = h('div', { class: `farewell${dead ? '' : ' no-dead'}`, role: 'dialog', 'aria-label': say('people.after') }, h('i', { class: 'flame', 'aria-hidden': 'true' }), dead ? h('div', { class: 'toll-side' }, lost ? h('h1', null, say('people.lost')) : null, dead, harvest) : null,
      h('div', { class: 'come' }, dead ? null : h('p', { class: 'none-fell' }, say('people.noneFell')), dead ? null : harvest, card ? h('section', { class: 'offer' }, h('i', { class: 'under', style: `clip-path:${rim(243, 'torn')}` }), h('i', { style: `clip-path:${rim(244)}` }), card.root) : null, card ? h('p', null, say('people.wait')) : null, on));
    root.addEventListener('keydown', e => { if (e.key === 'Escape') { end(); e.stopPropagation(); } }, { signal });
    holder.append(root);
    setTimeout(() => (card?.take ?? on).focus({ preventScroll: true }), 60);
  });
}
