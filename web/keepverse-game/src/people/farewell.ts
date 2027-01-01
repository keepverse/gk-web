import { figureOf, iconOf, type Inks } from '#art';
import { h, rim, sheet, svg, type Say } from '#kit';
import type { CountView, LegionView } from '#port';
import { welcome } from './welcome.ts';

/** Printed in the book, in the brown of old ink: whoever is drawn so is not among the living figures any more. */
const print: Inks = { ink: '#4a3326', paper: '#ead9b4', cloth: '#b79b72', deep: '#876b4b', metal: '#d8c7a2', metalDeep: '#9c8360', wood: '#a98a62', skin: '#e2cda4', gold: '#c9ad78', accent: '#a37a52' };
const printed = (kind: string): string => `data:image/svg+xml,${encodeURIComponent(figureOf(kind).draw(print).replace(/viewBox="[^"]*" width="\d+" height="\d+"/, 'viewBox="-60 -90 600 600" width="480" height="480"').replaceAll('#1b1830', print.ink))}`;
const row = (people: readonly CountView[], name: string) => h('ul', { class: name }, ...people.map((c, i) => h('li', { style: `--i:${i}` }, h('img', { src: printed(c.kind), alt: '' }), h('span', null, h('b', null, c.bodies), ` ${c.name}`))));

/** What the last fight did to one's people, before anything is won: who fell, who left, and who would come along. It is over
 *  when the player turns the page. `ask` and `take` are the rules' answer to taking some of them in. */
export function farewell(holder: HTMLElement, legion: LegionView, { say, signal, ask, take, sound }: { say: Say; signal: AbortSignal; ask: (n: number) => Promise<LegionView | string>; take: (n: number) => Promise<void>; sound: (what: 'rustle' | 'unfold' | 'denied') => void }): Promise<void> {
  const after = legion.after;
  if (!after || !(after.fell.length || after.left.length || after.yielded)) return Promise.resolve();
  return new Promise(done => {
    const end = () => { if (root.classList.contains('over')) return; root.classList.add('over'); sound('rustle'); setTimeout(() => root.remove(), 420); done(); };
    const on = sheet({ tag: 'button', seed: 41, corner: 8, className: `act${after.yielded ? ' quiet' : ''}` }, say(after.yielded ? 'people.leave' : 'people.goOn'));
    on.addEventListener('click', end, { signal });
    const dead = after.fell.length || after.left.length ? h('section', { class: 'gone' }, h('i', { class: 'under', style: `clip-path:${rim(241, 'torn')}` }), h('i', { style: `clip-path:${rim(242, 'torn')}` }), h('div', null,
      ...(after.fell.length ? [h('h2', null, say('people.fell')), row(after.fell, 'fell')] : []), ...(after.left.length ? [h('h3', null, svg(iconOf('mark.leave')), say('people.left')), row(after.left, 'left')] : []))) : null;
    const card = after.yielded ? welcome(after.yielded, legion, { say, signal, ask, take: n => { void take(n).then(() => { sound('unfold'); end(); }, () => sound('denied')); } }) : null;
    const root = h('div', { class: `farewell${dead ? '' : ' no-dead'}`, role: 'dialog', 'aria-label': say('people.after') }, h('i', { class: 'flame', 'aria-hidden': 'true' }), dead,
      h('div', { class: 'come' }, card ? h('section', { class: 'offer' }, h('i', { class: 'under', style: `clip-path:${rim(243, 'torn')}` }), h('i', { style: `clip-path:${rim(244)}` }), card.root) : null, card ? h('p', null, say('people.wait')) : null, on));
    root.addEventListener('keydown', e => { if (e.key === 'Escape') { end(); e.stopPropagation(); } }, { signal });
    holder.append(root);
    setTimeout(() => (card?.take ?? on).focus({ preventScroll: true }), 60);
  });
}
