import { printOf } from '#art';
import { along, Stamp } from '#board';
import { paint, sketch, type Layer } from '#stage';
import { Group, Matrix4, MeshStandardMaterial, PlaneGeometry } from 'three';
import { rowsOf, type Walk } from './tracks.ts';

/** How a foot looks after each night: pressed in and dark with a light rim, then dry, then only its outline, then a broken one. So
 *  age is a matter of shape as well as of ink. */
const looks = [
  { fill: '#1f0d18', edge: '#fff3d6', wide: 11, dash: [], strong: 1, size: 0.58, steps: 3 },
  { fill: '#5a3527', edge: '#f3e2bd', wide: 7, dash: [], strong: 0.95, size: 0.52, steps: 3 },
  { fill: null, edge: '#5f3d2c', wide: 6, dash: [], strong: 0.9, size: 0.5, steps: 2 },
  { fill: null, edge: '#7b5a44', wide: 6, dash: [13, 9], strong: 0.85, size: 0.46, steps: 2 },
] as const;
/** How wide, in world units, all rows of feet may be together, and how far from one row to the next for feet of full size. */
const BROAD = 1.5, ROW = 0.6;

/** The tracks on the page: feet that point the way somebody went, in as many rows as there were many of them. */
export class Prints implements Layer {
  readonly root = new Group();
  readonly #stamps = new Map<string, Stamp<MeshStandardMaterial>>();
  #walks: readonly Walk[] = [];
  #size = 1;

  show(walks: readonly Walk[]): void { this.#walks = walks; this.#draw(); }
  /** They grow with everybody who stands on the page, so that one still sees which way they point. There is no room for three rows
   *  then: many tread closer behind one another instead, and from the very top there is one foot for each hex. */
  set size(k: number) { this.#size = k; this.#draw(); }

  #draw(): void {
    const feet = new Map<string, Matrix4[]>(), far = this.#size > 2.4, high = this.#size > 1.25, grown = far ? this.#size * 0.72 : this.#size ** 0.6;
    for (const w of this.#walks) {
      const key = `${w.what} ${w.age}`, many = rowsOf(w.bodies), rows = far ? 1 : high ? Math.min(2, many) : many, size = Math.min(grown, far ? Infinity : BROAD / (rows * ROW)), steps = far ? 1 : high ? Math.max(2, many) : looks[w.age]!.steps, all = feet.get(key) ?? [];
      // One alone puts its feet left and right of its way; rows beside each other do not keep step.
      for (const [i, at] of along(w.path, steps, 0.3).entries()) for (let r = 0; r < rows; r++) {
        const aside = far ? 0 : rows === 1 ? (i % 2 ? 0.09 : -0.09) : (r - (rows - 1) / 2) * ROW * size;
        all.push(at.clone().multiply(new Matrix4().makeTranslation(r % 2 ? 0.28 / steps : 0, -0.012, aside)).multiply(new Matrix4().makeScale(size, 1, size)));
      }
      feet.set(key, all);
    }
    for (const key of feet.keys()) if (!this.#stamps.has(key)) { const [what, age] = key.split(' '), made = this.#stamp(what!, Number(age)); this.#stamps.set(key, made); this.root.add(made.mesh); }
    for (const [key, stamp] of this.#stamps) stamp.set(feet.get(key) ?? []);
  }

  #stamp(what: string, age: number): Stamp<MeshStandardMaterial> {
    const { fill, edge, wide, dash, strong, size } = looks[age]!, c = sketch(128, 128), foot = new Path2D(printOf(what));
    c.translate(20, 20); c.scale(1.375, 1.375); c.lineJoin = 'round'; c.globalAlpha = strong;
    c.strokeStyle = edge; c.lineWidth = wide; c.setLineDash([...dash]); c.stroke(foot);
    if (fill) { c.fillStyle = fill; c.fill(foot); }
    return new Stamp(new PlaneGeometry(size, size).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: paint(c.canvas), transparent: true, depthWrite: false, roughness: 1 }), 2, 64);
  }
  dispose(): void { for (const s of this.#stamps.values()) s.dispose(); }
}
