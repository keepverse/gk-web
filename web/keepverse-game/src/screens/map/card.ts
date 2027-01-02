import { goodPicture, landSign, soul } from '#art';
import { h, rim, sheet, svg, type Say } from '#kit';
import { stepper } from '#people';
import type { Deed } from './offers.ts';
import { tileOf, url, type Subject } from './subject.ts';

export interface CardActions {
  close(): void;
  /** The deed is meant. */
  press(deed: Deed): void;
  /** A deed is pointed at, or none is any more: the page shows what would come of it. */
  aim(deed: Deed | null): void;
}

/** What is known of the piece or the ground that is pointed at or chosen, how old that is, and what can be done with it. What
 *  is only pointed at is told of; its deeds can be pressed once it is chosen. */
export class Card {
  readonly #page = h('section', { class: 'card', 'aria-live': 'polite' });
  readonly #say: Say;
  readonly #list: HTMLElement;
  readonly #do: CardActions;
  readonly #signal: AbortSignal;
  #deeds: readonly Deed[] = [];
  /** The one whose result lies on the page now. */
  #aimed: Deed | null = null;
  #key = '';
  #id = '';

  /** `list` lies over the card at the same side of the page. */
  constructor(holder: HTMLElement, list: HTMLElement, say: Say, signal: AbortSignal, actions: CardActions) { this.#list = list; this.#say = say; this.#signal = signal; this.#do = actions; holder.append(this.#page); }

  /** `above`: what it is about lies where the card would, so the card goes up to the other side, under the notes there, which end at
   *  `top`, and over them when it would otherwise reach below `low`, where the choices of the day begin. */
  show(s: Subject | null, chosen: boolean, deeds: readonly Deed[], above = false, { top, low } = { top: 0, low: Infinity }): void {
    this.#page.classList.toggle('on', !!s); this.#page.classList.toggle('chosen', chosen);
    const fit = () => this.#page.style.setProperty('--top', `${Math.round(Math.max(0, Math.min(top, low - this.#page.offsetHeight - 16)))}px`);
    if (!s) { this.#deeds = []; this.#key = this.#id = ''; this.#aim(null); return; }
    const key = JSON.stringify([s, chosen, above, deeds]);
    if (key === this.#key) { fit(); return; }
    const fresh = s.id !== this.#id, root = this.#page.getRootNode() as ShadowRoot, held = [...this.#page.querySelectorAll('.deed')].indexOf(root.activeElement as HTMLElement);
    // What is chosen on a card stays chosen while the card says the same.
    this.#deeds = deeds; this.#key = key; this.#id = s.id;
    this.#aim(null);
    this.#page.className = `card on ${s.kind} ${s.known}${chosen ? ' chosen' : ''}${above ? ' above' : ''}${fresh ? ' fresh' : ''}`;
    this.#page.setAttribute('aria-label', s.name);
    this.#page.replaceChildren(
      h('i', { class: 'card-back', style: `clip-path:${rim(63, 'torn')}` }), h('i', { class: 'card-face', style: `clip-path:${rim(27, 'cut', 14)}` }),
      h('div', { class: 'card-on' }, h('div', { class: 'card-top' }, h('div', { class: 'card-picture' }, h('img', { src: s.picture(), alt: '' })),
        h('div', null, h('h3', null, s.name), s.count ? h('p', { class: 'count' }, s.count) : null,
          // What is known of creatures is only worth as much as it is fresh.
          h('p', { class: 'age' }, svg(landSign(s.kind === 'omen' ? 'omen' : s.kind === 'track' ? 'night' : s.known === 'told' ? 'told' : 'sight')), h('span', null, s.age[0]!.toUpperCase() + s.age.slice(1))), s.level ? h('p', { class: 'level' }, s.level) : null)),
      ...s.doubts.map(d => h('p', { class: 'doubt' }, d)), h('p', { class: 'text' }, s.text),
      ...(s.notes.length ? [h('ul', { class: 'notes' }, ...s.notes.map(n => h('li', null, svg(landSign(n.sign)), h('p', null, n.name ? h('b', null, `${n.name}. `) : null, n.text))))] : []),
      h('div', { class: 'deeds' }, ...deeds.map(d => (d.many ? this.#many(d) : this.#deed(d))))),
      ...(chosen ? [h('button', { type: 'button', class: 'shut', 'aria-label': this.#say('map.close'), onclick: () => this.#do.close() }, '\u00d7')] : []));
    // With large letters in a small window there is no room for it under the list either.
    if (this.#list.offsetTop + this.#list.offsetHeight + this.#page.offsetHeight > this.#list.offsetParent!.clientHeight - 12) this.#page.classList.add('above');
    fit();
    if (held >= 0) this.#page.querySelectorAll<HTMLElement>('.deed')[held]?.focus({ preventScroll: true });
  }

  #deed(d: Deed): HTMLElement {
    const words = [...d.means.map(t => h('small', { class: 'means' }, t)), ...(d.why ? [h('small', { class: 'why' }, d.why)] : [])];
    const button = sheet({ tag: 'button', seed: d.name.length, corner: 7, className: `act deed${d.call && !d.why ? '' : ' quiet'}${d.becomes ? ' making' : ''}` },
      // What is there, and what will be.
      ...(d.becomes ? [h('span', { class: 'becomes' }, h('img', { src: tileOf(d.becomes.was), alt: '' }), svg(landSign('next')), h('span', null, h('img', { src: tileOf(d.becomes.now), alt: '' }), h('em', null, d.becomes.name)))] : []),
      h('span', { class: 'deed-on' }, h('span', { class: 'deed-line' }, h('b', null, d.name), d.key ? h('kbd', { 'aria-hidden': 'true' }, d.key) : null,
        ...d.gives.map(g => h('span', { class: 'gives' }, h('img', { src: url(goodPicture(g.id)), alt: '' }), this.#say('map.gives', { n: g.have, name: g.name }))),
        d.souls === null ? null : h('span', { class: 'cost' }, svg(soul('currentColor')), this.#say('altar.costs', { n: d.souls })), d.cost ? h('span', { class: 'cost' }, svg(landSign('effort')), d.cost) : null), ...words));
    button.setAttribute('aria-disabled', String(!!d.why));
    button.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') this.#aim(d); });
    button.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') this.#aim(null); });
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) this.#aim(d); });
    button.addEventListener('blur', () => this.#aim(null));
    button.addEventListener('click', () => this.#do.press(d));
    return button;
  }

  /** A deed that can mean one of them, or all: the number is chosen over it, and it says what so many come to. */
  #many(d: Deed): HTMLElement {
    const many = d.many!, count = stepper(this.#say, this.#signal, n => {
      many.now = n;
      void many.ask(n).then(told => { if (many.now !== n || !button.isConnected) return; Object.assign(d, told); const anew = this.#deed(d); button.replaceWith(anew); button = anew; });
    });
    let button = this.#deed(d);
    count.of(many.of, many.now);
    return h('div', { class: 'many' }, count.root, button);
  }

  #aim(d: Deed | null): void {
    if (d === this.#aimed) return;
    this.#aimed = d;
    this.#page.querySelectorAll('.deed').forEach((b, i) => b.classList.toggle('aimed', !!d && this.#deeds[i] === d));
    this.#do.aim(d);
  }

  /** The key of a deed was pressed. False when no deed has it. */
  key(key: string): boolean { const d = this.#deeds.find(d => d.key === key); if (d) this.#do.press(d); return !!d; }
  get deeds(): readonly Deed[] { return this.#deeds; }
  get edges(): Element[] { return this.#page.classList.contains('on') ? [this.#page] : []; }

  /** Says again, where it was pressed, why it cannot be done. */
  refuse(deed: Deed): void {
    const b = this.#page.querySelectorAll<HTMLElement>('.deed')[this.#deeds.indexOf(deed)];
    if (b) { b.classList.remove('told'); void b.offsetWidth; b.classList.add('told'); }
  }
  /** It gives way to a pointer that wants to go under it, unless it was chosen. */
  clear(x: number, y: number): void { const b = this.#page.getBoundingClientRect(); this.#page.classList.toggle('aside', x > b.left && x < b.right && y > b.top && y < b.bottom); }
  dispose(): void { this.#page.remove(); }
}
