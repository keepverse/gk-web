import { h, svg } from '#kit';
import { pressBar } from '#art';

export interface Turning { /** One more notch, and how deep it is from 0 to 1. */ creak(depth: number): void; turned(at: number): void; /** The plates have met. */ shut(): void }

const NOTCH = 0.05, LAST = 0.75;
/** How fast the screw goes at a place, in parts of the whole for each second. The last quarter is the heavy one; a star is small news. */
export const speedAt = (at: number, people: number, quick: boolean): number => (at < LAST ? LAST / (quick ? 0.7 + people * 0.16 : 1.4 + people * 1.7) : (1 - LAST) / (quick ? 0.5 : 3.1));

/** The bar of the press under the player's hand. It is held, by pointer or by key, and runs back when it is let go; only once the plates
 *  have met there is no way back. */
export class Screw {
  readonly root: HTMLButtonElement;
  readonly #on: Turning;
  readonly #ring: HTMLElement;
  at = 0;
  people = 1;
  quick = false;
  #held = false;
  #met = false;

  constructor(name: string, on: Turning) {
    this.#on = on; this.#ring = h('i', { class: 'turned' });
    this.root = h('button', { type: 'button', class: 'screw', disabled: true }, this.#ring, svg(pressBar()), h('b', null, name)) as HTMLButtonElement;
  }
  set ready(yes: boolean) { this.root.disabled = !yes; if (!yes) this.#held = false; }
  hide(yes: boolean): void { this.root.classList.toggle('hidden', yes); }
  /** Back to where nothing has been turned. */
  loose(): void { this.#met = false; this.#held = false; this.at = 0; this.#show(); this.#on.turned(0); }

  listen(root: HTMLElement, signal: AbortSignal): void {
    const hold = (yes: boolean) => { if (yes && this.root.disabled) return; this.#held = yes; this.root.classList.toggle('held', yes); };
    this.root.addEventListener('pointerdown', e => { hold(true); try { this.root.setPointerCapture(e.pointerId); } catch { /* A pointer that is gone already. */ } e.stopPropagation(); }, { signal });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) this.root.addEventListener(end, () => hold(false), { signal });
    this.root.addEventListener('contextmenu', e => e.preventDefault(), { signal });
    const key = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter';
    this.root.addEventListener('keydown', e => { if (key(e)) { hold(true); e.preventDefault(); } }, { signal });
    this.root.addEventListener('keyup', e => { if (key(e)) { hold(false); e.preventDefault(); } }, { signal });
    this.root.addEventListener('blur', () => hold(false), { signal });
    // A page that is not looked at holds nothing.
    root.ownerDocument.addEventListener('visibilitychange', () => hold(false), { signal });
  }

  update(dt: number, rate: number): void {
    if (this.#met || (!this.#held && !this.at)) return;
    const before = this.at, speed = speedAt(before, this.people, this.quick) * rate;
    this.at = Math.min(1, Math.max(0, before + dt * (this.#held ? speed : -Math.max(0.5, speed * 1.5))));
    if (this.#held && Math.floor(this.at / NOTCH) > Math.floor(before / NOTCH)) this.#on.creak(this.at);
    this.#show(); this.#on.turned(this.at);
    if (this.at >= 1) { this.#met = true; this.#held = false; this.root.classList.remove('held'); this.#on.shut(); }
  }
  #show(): void { this.#ring.style.setProperty('--at', this.at.toFixed(3)); this.root.classList.toggle('last', this.at >= LAST); }
}
