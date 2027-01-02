import { hexKey, type Hex } from '#port';
import { fit, place, seen, type Layer, type Stage, type Window } from '#stage';
import { Vector3 } from 'three';
import type { Spot } from './layers.ts';

/** How steeply a board is looked at. Each row is seen nearly whole behind the one before it; figures lean back to meet the eye. */
export const PITCH = 0.95;
/** The closest the eye comes, so that a lone pair does not fill the picture. */
const CLOSEST = 0.56;
const corners = [[0.866, 0.5], [-0.866, 0.5], [0.866, -0.5], [-0.866, -0.5], [0, -1], [0, 1]] as const;

/** How much further away the eye may go so that all of a wide reach is in sight. Beyond that, whoever fights stays large. */
const FURTHER = 1.12;
type Look = ReturnType<typeof fit>;

/** Keeps those who stand on the board as large in the picture as they can be, with the hexes that matter now. It follows
 *  by itself when somebody moves, comes or falls. It knows nothing of the size of a board. Where a reach is so wide that it
 *  would make everybody small, its far end is out of the picture until the player turns that way: see `turn`. */
export class Framing implements Layer {
  readonly #stage: Stage;
  readonly #spots: ReadonlyMap<string, Spot>;
  readonly #room: () => { window: Window; taken: readonly Window[] };
  #also: readonly Hex[] = [];
  #on = false;
  #key = '';
  #near: Look | null = null;
  #far: Look | null = null;
  #wide = false;

  /** `room` says which part of the picture is free, and which corners of it are taken by something that lies over the board. */
  constructor(stage: Stage, spots: ReadonlyMap<string, Spot>, room: () => { window: Window; taken: readonly Window[] }) { this.#stage = stage; this.#spots = spots; this.#room = room; }

  /** The whole board, as it lies there before anybody matters more than the rest. */
  all(hexes: readonly Hex[]): void { this.#stage.rest({ ...this.#look(hexes.flatMap(at => { const p = place(at); return corners.map(([x, z]) => new Vector3(p.x + x, 0.1, p.z + z)); }), []), swing: 0 }); }

  /** From now on these hexes matter too. The first call starts the framing. */
  show(hexes: readonly Hex[]): void { this.#on = true; this.#also = hexes; }

  /** The pointer is here, in CSS pixels of the canvas: at the rim of the picture the eye steps back until everything is in
   *  sight, and it comes close again when the pointer is back among those who fight. */
  turn(x: number, y: number): void {
    const { clientWidth: w, clientHeight: h } = this.#stage.canvas, rim = Math.min(x / w, 1 - x / w, (y / h) * 1.2, (1 - y / h) * 1.2);
    if (rim < 0.07) this.wide(true); else if (rim > 0.2) this.wide(false);
  }
  wide(on: boolean): void { if (on !== this.#wide) { this.#wide = on; this.#rest(); } }
  /** Whether a hex can be seen from where the eye rests; the eye steps back if it cannot. For keys, which have no pointer. */
  reveal(at: Hex): void {
    if (!this.#near || !this.#far) return;
    const { window } = this.#room(), { fov, aspect } = this.#stage.camera, [p] = seen([place(at)], this.#near, aspect, fov);
    this.wide(!!p && (p.x < window.left || p.x > window.right || p.y < window.top || p.y > window.bottom));
  }
  #rest(): void { const v = this.#wide ? this.#far : this.#near; if (v) this.#stage.rest({ ...v, swing: 0 }); }

  update(): void {
    if (!this.#on || !this.#spots.size) return;
    const { clientWidth: w, clientHeight: h } = this.#stage.canvas, spots = [...this.#spots.values()];
    // Half a step counts as a move; what trembles does not.
    const key = `${w} ${h} ${spots.map(s => `${Math.round(s.x)} ${Math.round(s.z)}`).join()} ${this.#also.map(hexKey).join()}`;
    if (key === this.#key) return;
    this.#key = key;
    const hex = (x: number, z: number) => corners.map(([dx, dz]) => new Vector3(x + dx, 0.1, z + dz));
    // What hangs under a label belongs to its owner too.
    const people = spots.flatMap(s => [...hex(s.x, s.z), new Vector3(s.x, 0.1, s.z + 1.5), new Vector3(s.x, s.tall * 0.85, s.z - s.tall * 0.5)]), all = [...people, ...this.#also.flatMap(at => { const p = place(at); return hex(p.x, p.z); })];
    const tight = this.#look(people, spots);
    this.#far = this.#look(all, spots);
    this.#near = this.#far.near <= tight.near * FURTHER ? this.#far : tight;
    this.#rest();
  }

  #look(points: readonly Vector3[], spots: readonly Spot[]): Look {
    const { window, taken } = this.#room(), { fov, aspect } = this.#stage.camera, look = (free: Window) => fit(points, free, aspect, fov, PITCH, CLOSEST);
    // A label under something that lies over the board cannot be read. Then the board keeps out of its way, to the side
    // or above it, whichever costs less.
    const feet = spots.flatMap(s => [-0.55, 0.55].map(x => new Vector3(s.x + x, 0.1, s.z + 0.85))), hides = (v: Look, t: Window) => seen(feet, v, aspect, fov).some(p => p.x > t.left && p.x < t.right && p.y > t.top && p.y < t.bottom);
    let free = window, best = look(free);
    // What frees one corner can push somebody under another, so the corners are gone through twice, each from what the last one left.
    for (const t of [...taken, ...taken]) if (hides(best, t)) [free, best] = [{ ...free, bottom: Math.min(free.bottom, t.top) }, t.left < 0.5 ? { ...free, left: Math.max(free.left, t.right) } : { ...free, right: Math.min(free.right, t.left) }].map((w): [Window, Look] => [w, look(w)]).sort((a, b) => a[1].near - b[1].near)[0]!;
    return best;
  }
}
