import { faded, figureOf, framed, goodPicture, inksOf, landSign, pencilled, thingPicture } from '#art';
import { h, rim, sheet, svg, type Say } from '#kit';
import type { GoodView, LandPiece, MapView } from '#port';
import { knownOf } from './chart.ts';
import { url } from './hud.ts';
import { ageOf } from './labels.ts';

/** Something that can be done with a piece. `why` is the reason it cannot be done now. */
export interface Deed { name: string; key: string; cost: string | null; gives: readonly GoodView[]; /** What comes of it, where that is no good. */ means: string | null; why: string | null; call: boolean; run(): void }

/** What is known of the piece that is pointed at or chosen, how old that is, and what can be done with it. A piece that is only
 *  pointed at is told of; its deeds can be pressed once it is chosen. */
export class Card {
  readonly #page = h('section', { class: 'card', 'aria-live': 'polite' });
  readonly #say: Say;
  readonly #list: HTMLElement;
  readonly #close: () => void;
  readonly #press: (deed: Deed) => void;
  #key = '';

  /** `list` lies over the card at the same side of the page. */
  constructor(holder: HTMLElement, list: HTMLElement, say: Say, close: () => void, press: (deed: Deed) => void) { this.#list = list; this.#say = say; this.#close = close; this.#press = press; holder.append(this.#page); }

  /** `above`: the piece stands where the card would lie, so the card goes up to the other side. */
  show(map: MapView, piece: LandPiece | null, chosen: boolean, deeds: readonly Deed[], above = false): void {
    this.#page.classList.toggle('on', !!piece); this.#page.classList.toggle('chosen', chosen);
    if (!piece) { this.#key = ''; return; }
    const key = JSON.stringify([piece, map.day, chosen, above, deeds.map(d => ({ ...d, run: 0 }))]);
    if (key === this.#key) return;
    const fresh = !this.#key.startsWith(`[{"id":"${piece.id}"`), root = this.#page.getRootNode() as ShadowRoot, held = [...this.#page.querySelectorAll('.deed')].indexOf(root.activeElement as HTMLElement);
    this.#key = key;
    const say = this.#say, known = knownOf(map, piece), wild = piece.kind === 'wild', as = known === 'told' ? pencilled : known === 'now' ? (x: string) => x : faded, age = ageOf(map, piece, say);
    const picture = wild ? framed(as(figureOf(piece.what).draw(inksOf('enemy'))), [-30, -40, 560]) : url(as(thingPicture(piece.what, piece.uses.some(u => u.gives.length))));
    this.#page.className = `card on ${piece.kind} ${known}${chosen ? ' chosen' : ''}${above ? ' above' : ''}${fresh ? ' fresh' : ''}`;
    this.#page.setAttribute('aria-label', piece.name);
    this.#page.replaceChildren(
      h('i', { class: 'card-back', style: `clip-path:${rim(63, 'torn')}` }), h('i', { class: 'card-face', style: `clip-path:${rim(27, 'cut', 14)}` }),
      h('div', { class: 'card-top' }, h('div', { class: 'card-picture' }, h('img', { src: picture, alt: '' })),
        h('div', null, h('h3', null, piece.name),
          h('p', { class: 'count' }, wild ? say(piece.bodies === 1 ? 'map.wildOne' : 'map.wild', { n: piece.bodies }) : piece.state),
          // What is known of creatures is only worth as much as it is fresh.
          h('p', { class: 'age' }, svg(landSign(known === 'told' ? 'told' : 'sight')), h('span', null, age[0]!.toUpperCase() + age.slice(1))),
          ...(wild ? [h('p', { class: 'level' }, say('common.level', { n: piece.level }))] : []))),
      ...(known === 'now' ? [] : [h('p', { class: 'doubt' }, say(known === 'told' ? 'map.hearsay' : 'map.stale'))]),
      h('p', { class: 'text' }, piece.text),
      ...(wild || piece.uses.length ? [] : [h('p', { class: 'doubt' }, say('map.empty'))]),
      h('div', { class: 'deeds' }, ...deeds.map(d => this.#deed(d))),
      ...(chosen ? [h('button', { type: 'button', class: 'shut', 'aria-label': say('map.close'), onclick: this.#close }, '\u00d7')] : []));
    // With large letters in a small window there is no room for it under the list either.
    if (this.#list.offsetTop + this.#list.offsetHeight + this.#page.offsetHeight > this.#list.offsetParent!.clientHeight - 12) this.#page.classList.add('above');
    if (held >= 0) this.#page.querySelectorAll<HTMLElement>('.deed')[held]?.focus({ preventScroll: true });
  }

  #deed(d: Deed): HTMLElement {
    const button = sheet({ tag: 'button', seed: d.name.length, corner: 7, className: `act deed${d.call && !d.why ? '' : ' quiet'}` },
      h('span', { class: 'deed-line' }, h('b', null, d.name), d.key ? h('kbd', { 'aria-hidden': 'true' }, d.key) : null,
        ...d.gives.map(g => h('span', { class: 'gives' }, h('img', { src: url(goodPicture(g.id)), alt: '' }), this.#say('map.gives', { n: g.have, name: g.name }))),
        d.cost ? h('span', { class: 'cost' }, svg(landSign('effort')), d.cost) : null),
      ...[d.means, d.why].filter(t => t !== null).map((t, i) => h('small', { class: d.why && (i || !d.means) ? 'why' : 'means' }, t)));
    button.setAttribute('aria-disabled', String(!!d.why));
    button.addEventListener('click', () => this.#press(d));
    return button;
  }
  /** Says again, where it was pressed, why it cannot be done. */
  refuse(deed: number): void {
    const b = this.#page.querySelectorAll<HTMLElement>('.deed')[deed];
    if (b) { b.classList.remove('told'); void b.offsetWidth; b.classList.add('told'); }
  }
  /** It gives way to a pointer that wants to go under it, unless it was chosen. */
  clear(x: number, y: number): void { const b = this.#page.getBoundingClientRect(); this.#page.classList.toggle('aside', x > b.left && x < b.right && y > b.top && y < b.bottom); }
  dispose(): void { this.#page.remove(); }
}
