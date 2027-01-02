import { PITCH } from '#board';
import type { Hex } from '#port';
import { fit, place, seen, type Layer, type Stage, type View, type Window } from '#stage';
import { Vector3 } from 'three';
import type { Extent } from './sheet.ts';

/** The closest the eye comes, how steeply it looks down from the very top, and where it starts. */
const CLOSEST = 0.6, STEEP = 1.3, START = 0.2;
/** Above this height, where nearly the whole page is seen, a press brings the eye down instead of giving an order. */
const HIGH = 0.9;
/** The card of a piece lies over the lower left. It is this much wider than the list above it. */
const CARD = 1.5;
const between = (v: number, a: number, b: number) => Math.min(Math.max(a, b), Math.max(Math.min(a, b), v));

/** The one eye over the land. It rises and sinks between a legion and the whole page, and leans over as it rises. */
export class Eye implements Layer {
  readonly #stage: Stage;
  readonly #land: Extent;
  readonly #room: () => Window;
  /** 0 is near, 1 sees the whole page. */
  #height = START;
  /** Where it was before it rose to the whole page. */
  #back = { height: START, at: { x: 0, z: 0 } };
  #at = { x: 0, z: 0 };
  #whole: Pick<View, 'x' | 'z' | 'near'> = { x: 0, z: 0, near: 2 };
  #size = '';

  /** `room` says which part of the picture is not covered by what lies over the page. */
  constructor(stage: Stage, land: Extent, room: () => Window) { this.#stage = stage; this.#land = land; this.#room = room; this.#measure(); }

  get height(): number { return this.#height; }
  get high(): boolean { return this.#height > HIGH; }
  /** How much smaller things look than close by: 1 and more. */
  get smaller(): number { return Math.max(1, this.#near(this.#height) / 0.82); }

  /** Looks at a place from now on. */
  to(at: { x: number; z: number }): void { this.#at = { x: at.x, z: at.z }; this.#rest(); }
  look(at: Hex): void { this.to(place(at)); }
  /** Comes down to a place. */
  land(at: Hex): void { if (this.high) this.#height = START; this.look(at); }
  /** Rises, if it has to, until a place is seen with so many hexes around it. */
  circle(at: Hex, far: number): void { this.#height = Math.max(this.#height, this.#over(far)); this.look(at); }
  /** Comes as near as it can with so many hexes around a place in the picture. What is returned takes it back to where it was. */
  frame(at: Hex, far: number): () => void { const was = { height: this.#height, at: this.#at }; this.#height = this.#over(far); this.look(at); return () => { ({ height: this.#height, at: this.#at } = was); this.#rest(); }; }
  #over(far: number): number {
    const wide = far * Math.sqrt(3) * 2.1, height = Math.log((wide / (this.#tall(1) * 0.9)) / CLOSEST) / Math.log(this.#whole.near / CLOSEST);
    return between(height, 0, HIGH - 0.02);
  }
  rise(by: number): void { this.#height = between(this.#height + by, 0, 1); this.#rest(); }
  /** Up to the whole page, or back to where it was. */
  whole(): void {
    if (this.#height < 0.98) { this.#back = { height: this.#height, at: this.#at }; this.#height = 1; } else ({ height: this.#height, at: this.#at } = this.#back);
    this.#rest();
  }

  /** The same by wheel or by two fingers: what lies under the pointer stays there. */
  riseAt(by: number, clientX: number, clientY: number): void {
    const p = this.#stage.pick(clientX, clientY), before = this.#near(this.#height);
    this.#height = between(this.#height + by, 0, 1);
    const k = this.#near(this.#height) / before, c = this.#middle(before);
    if (p) this.#at = { x: p.x + (c.x - p.x) * k - this.#off(before * k).x, z: p.z + (c.z - p.z) * k - this.#off(before * k).z };
    this.#rest();
  }
  pinch(by: number, clientX: number, clientY: number): void { this.riseAt(-Math.log(by) / Math.log(this.#whole.near / CLOSEST), clientX, clientY); }

  /** The page is pulled along by so many pixels. */
  pull(dx: number, dy: number): void { const unit = this.#tall() / this.#stage.canvas.clientHeight; this.to({ x: this.#at.x - dx * unit, z: this.#at.z - (dy * unit) / Math.sin(this.#pitch) }); }

  /** Follows somebody only when they would leave the picture. */
  reveal(at: Hex, rim = 0.06): void {
    const { left, right, top, bottom } = this.#room(), p = this.#share(at);
    if (p.x < left + rim || p.x > right - rim || p.y < top + rim * 1.6 || p.y > bottom - rim * 1.6 || this.carded(at)) this.look(at);
  }
  /** Whether a place is in the picture at all. */
  sees(at: Hex): boolean { const p = this.#share(at); return p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1; }
  /** Whether a place lies where the card of a piece does, once the eye has come to rest. */
  carded(at: Hex): boolean { const p = this.#share(at); return p.x < this.#room().left * CARD && p.y > 0.5; }
  #share(at: Hex): { x: number; y: number } { const { aspect, fov } = this.#stage.camera; return seen([place(at)], this.#view(), aspect, fov)[0]!; }

  update(): void {
    const { clientWidth: w, clientHeight: h } = this.#stage.canvas, size = `${w} ${h}`;
    if (size !== this.#size) { this.#size = size; this.#measure(); this.#rest(); }
  }

  #near(height: number): number { return CLOSEST * (this.#whole.near / CLOSEST) ** height; }
  get #pitch(): number { const k = this.#height; return PITCH + (STEEP - PITCH) * k * k * (3 - 2 * k); }
  #tall(near = this.#near(this.#height)): number { return 2 * 30.5 * near * Math.max(1, 1.62 / this.#stage.camera.aspect) * Math.tan((this.#stage.camera.fov * Math.PI) / 360); }
  /** From what is looked at to the middle of the picture: the free part of it is not its middle. */
  #off(near: number): { x: number; z: number } { const { left, right, top, bottom } = this.#room(), tall = this.#tall(near); return { x: (0.5 - (left + right) / 2) * tall * this.#stage.camera.aspect, z: ((0.5 - (top + bottom) / 2) * tall) / Math.sin(this.#pitch) }; }
  #middle(near: number): { x: number; z: number } { const off = this.#off(near); return { x: this.#at.x + off.x, z: this.#at.z + off.z }; }

  #measure(): void {
    const { left, right, top, bottom } = this.#land, { aspect, fov } = this.#stage.camera, rim = 2.2;
    this.#whole = fit([left - rim, right + rim].flatMap(x => [top - rim, bottom + rim].map(z => new Vector3(x, 0, z))), this.#room(), aspect, fov, STEEP);
  }
  /** The higher the eye, the less it can stray from the middle of the page. */
  #view(): Omit<View, 'swing'> {
    const near = this.#near(this.#height), { left, right, top, bottom } = this.#land, { x: wx, z: wz } = this.#whole, k = this.#height ** 1.6, off = this.#off(near);
    this.#at = { x: between(this.#at.x, left + (wx - off.x - left) * k, right - (right - wx + off.x) * k), z: between(this.#at.z, top + (wz - off.z - top) * k, bottom - (bottom - wz + off.z) * k) };
    return { ...this.#middle(near), y: 0, near, pitch: this.#pitch };
  }
  #rest(): void { this.#stage.rest({ ...this.#view(), swing: 0 }); }
}
