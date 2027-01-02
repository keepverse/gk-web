import { iconOf, landSign, type LandSign } from '#art';
import { h, rim, svg } from '#kit';
import type { Hex } from '#port';
import { place, type Layer, type Stage } from '#stage';
import { beside, shared, type Box } from './boxes.ts';

export interface Words { title: string; /** Facts in one row: a sign and what it says. */ facts: readonly (readonly [LandSign, string])[]; age: string | null; /** What lies there or happens on the way: a row for each. */ signs: readonly (readonly [LandSign, string])[]; /** Whether what comes after the way can be done. */ then: { text: string; can: boolean } | null; why: string | null; press: string | null }
/** What a slip must not cover: what it tells of, and what else one wants to see. */
export interface View { about(): readonly Box[]; others(): readonly Box[] }

const hexBox = (stage: Stage, at: Hex): Box => { const p = place(at), left = stage.project(p.clone().setX(p.x - 0.87)), right = stage.project(p.clone().setX(p.x + 0.87)), top = stage.project(p.clone().setZ(p.z - 1)), low = stage.project(p.clone().setZ(p.z + 1)); return { x: (left.x + right.x) / 2, y: top.y, w: right.x - left.x, h: low.y - top.y }; };

/** A slip of paper beside the hex that is pointed at: what lies there, what the way costs, or why nobody can go. */
export class Slip implements Layer {
  readonly #root = h('div', { class: 'slip-at', role: 'status' });
  readonly #stage: Stage;
  #at: Hex | null = null;
  #view: View | null = null;
  #size = { w: 0, h: 0 };
  #key = '';

  constructor(holder: HTMLElement, stage: Stage) { this.#stage = stage; holder.append(this.#root); }

  say(at: Hex | null, words: Words | null, view: View | null = null): void {
    this.#at = words ? at : null; this.#view = view;
    this.#root.classList.toggle('on', !!this.#at);
    const key = JSON.stringify(words);
    if (!words || key === this.#key) return;
    this.#key = key;
    this.#root.classList.toggle('no', !!words.why);
    this.#root.replaceChildren(h('i', { style: `clip-path:${rim(words.title.length + 2, 'torn')}` }), h('div', null,
      h('b', null, words.title), words.age ? h('span', { class: 'slip-age' }, words.age) : null,
      words.why ? h('strong', null, svg(iconOf('mark.no')), words.why) : h('span', { class: 'slip-facts' }, ...words.facts.map(([sign, text]) => h('span', null, svg(landSign(sign)), text))),
      ...words.signs.map(([sign, text]) => h('span', { class: 'slip-sign' }, svg(landSign(sign)), text)),
      words.then ? h('span', { class: `slip-then${words.then.can ? '' : ' cannot'}` }, words.then.text) : null,
      words.press ? h('small', null, words.press) : null));
    this.#size = { w: this.#root.offsetWidth, h: this.#root.offsetHeight };
  }

  update(): void {
    if (!this.#at) return;
    const { clientWidth: w, clientHeight: high } = this.#stage.canvas, b = beside(this.#size, [hexBox(this.#stage, this.#at), ...this.#view?.about() ?? []], this.#view?.others() ?? [], { w, h: high });
    this.#root.style.transform = `translate(${(b.x - b.w / 2).toFixed(1)}px, ${b.y.toFixed(1)}px)`;
  }
  dispose(): void { this.#root.remove(); }
}

/** The goal that was pressed: a small button at its hex that sends them there. Nothing is spent before it. */
export class Pin implements Layer {
  readonly #button: HTMLButtonElement;
  readonly #own: () => readonly Box[];
  readonly #stage: Stage;
  #at: Hex | null = null;
  #size = { w: 0, h: 0 };

  /** `own` is where the player's own people stand in the picture: the button goes to the side of its hex where they are not. */
  constructor(holder: HTMLElement, stage: Stage, go: () => void, own: () => readonly Box[]) { this.#stage = stage; this.#own = own; this.#button = h('button', { type: 'button', class: 'pin', onclick: go }); holder.append(this.#button); }

  show(at: Hex | null, text = '', cost = ''): void {
    this.#at = at; this.#button.classList.toggle('on', !!at);
    if (!at) return;
    this.#button.replaceChildren(svg(landSign('again')), h('b', null, text), h('span', null, svg(landSign('effort')), cost));
    this.#size = { w: this.#button.offsetWidth, h: this.#button.offsetHeight };
  }
  box(): Box[] { if (!this.#at) return []; const b = hexBox(this.#stage, this.#at), s = this.#size, y = b.y + (b.h - s.h) / 2, side = (b.w + s.w) / 2 + 2, own = this.#own(), cost = (p: Box) => own.reduce((n, o) => n + shared(p, o), 0);
    return [[{ ...s, x: b.x + side, y }, { ...s, x: b.x - side, y }, { ...s, x: b.x, y: b.y + b.h + 2 }].sort((m, n) => cost(m) - cost(n))[0]!]; }
  update(): void {
    const [b] = this.box(), { clientWidth: w, clientHeight: high } = this.#stage.canvas;
    if (!b) return;
    this.#button.classList.toggle('left', b.x < hexBox(this.#stage, this.#at!).x - 1);
    // Out of the picture it waits at its rim: who pinned a goal far off still finds the way to send them.
    this.#button.style.transform = `translate(${Math.max(8, Math.min(w - b.w - 8, b.x - b.w / 2)).toFixed(1)}px, ${Math.max(8, Math.min(high - b.h - 8, b.y)).toFixed(1)}px)`;
  }
  dispose(): void { this.#button.remove(); }
}
