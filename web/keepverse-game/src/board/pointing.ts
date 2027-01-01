import { sameHex, type Hex } from '#port';
import { hexAt, place, type Stage } from '#stage';

/** What a screen does with a pointer over its board. */
export interface Hand {
  /** Whether a hex can be pointed at. */
  has(at: Hex): boolean;
  /** Where the arrow keys start when nothing is pointed at. */
  from(): Hex | null;
  /** False while something is being shown: the cursor rests, and a press goes to `later`. */
  free(): boolean;
  /** The cursor moved. */
  over(at: Hex | null): void;
  press(at: Hex): void;
  /** Pressed while not free. */
  later(at: Hex): void;
  /** Where somebody stands whose figure or label is seen at this place of the window. They are meant, whatever hex lies
   *  behind them. */
  who?(clientX: number, clientY: number): Hex | null;
  /** The pointer moved over the scene, whatever lies under it. */
  moved?(x: number, y: number): void;
}

const ways: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const around: readonly Hex[] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]].map(([q, r]) => ({ q: q!, r: r! }));

/** Points at hexes with mouse, touch or keys. Somebody who is seen under the pointer is pointed at; else the page is. */
export class Pointing {
  cursor: Hex | null = null;
  readonly #stage: Stage;
  readonly #hand: Hand;
  /** Where the pointer rests, and whether the player steers with it or with the keys. */
  #pointer: { clientX: number; clientY: number } | null = null;
  #byHand = false;

  constructor(stage: Stage, scene: HTMLElement, hand: Hand, signal: AbortSignal) {
    this.#stage = stage; this.#hand = hand;
    scene.addEventListener('pointermove', e => {
      const b = scene.getBoundingClientRect();
      stage.lean(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1);
      hand.moved?.(e.clientX, e.clientY);
      if (e.pointerType === 'touch') return;
      this.#pointer = { clientX: e.clientX, clientY: e.clientY }; this.#byHand = true;
      this.aim(this.#under(e));
    }, { signal });
    scene.addEventListener('pointerleave', () => { this.#pointer = null; this.aim(null); }, { signal });
    // Touch has no hover: the first tap shows the result, the second does it.
    scene.addEventListener('pointerdown', e => {
      const touch = e.pointerType === 'touch';
      // What is lit is what is meant, even if the page has drifted under a resting pointer.
      const at = (!touch && this.#byHand ? this.cursor : null) ?? this.#under(e);
      if (!at) return;
      if (!hand.free()) hand.later(at);
      else if (touch && !(this.cursor && sameHex(this.cursor, at))) this.aim(at);
      else hand.press(at);
    }, { signal });
  }

  /** Moves the cursor, unless it rests. */
  aim(at: Hex | null): void {
    if (!this.#hand.free() || (at && this.cursor ? sameHex(at, this.cursor) : at === this.cursor)) return;
    this.cursor = at;
    this.#hand.over(at);
  }

  /** Something was taken in hand. The mouse keeps pointing at what it points at; with the keys `first` is taken. */
  take(first: Hex | null): void { this.cursor = this.#byHand && this.#pointer ? this.#under(this.#pointer) : first; }
  /** A key was used to choose: the mouse counts on only if it is over the board. */
  keyed(): void { this.#byHand = this.#byHand && !!this.#pointer; }

  /** An arrow key steps to the next hex that way, Enter presses it. True when the key was meant for the board. */
  key(key: string, onBoard: boolean): boolean {
    const way = ways[key];
    if (way) {
      const at = this.cursor ?? this.#hand.from() ?? { q: 0, r: 0 }, [dx, dz] = way;
      const next = around.map(n => ({ at: { q: at.q + n.q, r: at.r + n.r }, p: place(n) })).filter(n => this.#hand.has(n.at) && n.p.x * dx + n.p.z * dz > 0.7)
        .sort((a, b) => Math.abs(a.p.x * dz) + Math.abs(a.p.z * dx) - Math.abs(b.p.x * dz) - Math.abs(b.p.z * dx))[0];
      this.#byHand = false;
      if (next) this.aim(next.at);
      return true;
    }
    if (key !== 'Enter' || !onBoard) return false;
    if (this.cursor) this.#hand.press(this.cursor);
    return true;
  }

  #under(e: { clientX: number; clientY: number }): Hex | null {
    const p = this.#stage.pick(e.clientX, e.clientY, 0.1), at = this.#hand.who?.(e.clientX, e.clientY) ?? (p && hexAt(p.x, p.z));
    return at && this.#hand.has(at) ? at : null;
  }
}
