import { iconOf, landSign, type LandSign } from '#art';
import { h, rim, svg } from '#kit';
import type { Layer, Stage } from '#stage';
import { place } from '#stage';
import type { Hex } from '#port';

export interface Words { title: string; /** Facts in one row: a sign and what it says. */ facts: readonly (readonly [LandSign, string])[]; age: string | null; /** Whether what comes after the way can be done. */ then: { text: string; can: boolean } | null; why: string | null; press: string | null }

/** A slip of paper at the hex that is pointed at: what lies there, what the way costs, or why nobody can go. */
export class Slip implements Layer {
  readonly #root = h('div', { class: 'slip-at', role: 'status' });
  readonly #stage: Stage;
  #at: Hex | null = null;
  #tall = 0;
  #size = { w: 0, h: 0 };
  #key = '';

  constructor(holder: HTMLElement, stage: Stage) { this.#stage = stage; holder.append(this.#root); }

  /** `tall` is the height of what stands there: the slip must not cover what it is about. */
  say(at: Hex | null, words: Words | null, tall = 0): void {
    this.#at = words ? at : null; this.#tall = tall;
    this.#root.classList.toggle('on', !!this.#at);
    const key = JSON.stringify(words);
    if (!words || key === this.#key) return;
    this.#key = key;
    this.#root.classList.toggle('no', !!words.why);
    this.#root.replaceChildren(h('i', { style: `clip-path:${rim(words.title.length + 2, 'torn')}` }), h('div', null,
      h('b', null, words.title), words.age ? h('span', { class: 'slip-age' }, words.age) : null,
      words.why ? h('strong', null, svg(iconOf('mark.no')), words.why) : h('span', { class: 'slip-facts' }, ...words.facts.map(([sign, text]) => h('span', null, svg(landSign(sign)), text))),
      words.then ? h('span', { class: `slip-then${words.then.can ? '' : ' cannot'}` }, words.then.text) : null,
      words.press ? h('small', null, words.press) : null));
    this.#size = { w: this.#root.offsetWidth, h: this.#root.offsetHeight };
  }

  /** It lies above its hex, and below it where there is no room. */
  update(): void {
    if (!this.#at) return;
    const { clientWidth: w } = this.#stage.canvas, top = this.#stage.project(place(this.#at, this.#tall).setZ(place(this.#at).z - Math.max(1.25, this.#tall * 0.55))), low = this.#stage.project(place(this.#at).setZ(place(this.#at).z + 1.3)), size = this.#size;
    const y = top.y - size.h > 8 ? top.y - size.h : low.y;
    this.#root.style.transform = `translate(${Math.min(w - size.w - 8, Math.max(8, top.x - size.w / 2)).toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
  dispose(): void { this.#root.remove(); }
}
