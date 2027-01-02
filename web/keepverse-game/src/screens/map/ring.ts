import { landSign } from '#art';
import { Stamp, turned } from '#board';
import type { Hex } from '#port';
import { paint, place, sketch, type Layer } from '#stage';
import { Group, Matrix4, MeshBasicMaterial, PlaneGeometry } from 'three';
import { apart, sides } from './chart.ts';

/** How near one may come before somebody notices: stitches along the rim of those hexes, and an eye on the way where it goes in. It
 *  lies there only while such a way is being chosen, or while that herd is in hand. */
export class Ring implements Layer {
  readonly root = new Group();
  readonly #under = this.#stitches(0.44, 0.2, '#fff3d6', 2);
  readonly #thread = this.#stitches(0.34, 0.1, '#3b1846', 3);
  readonly #eye: Stamp<MeshBasicMaterial>;
  readonly #has: (at: Hex) => boolean;
  #key = '';

  /** `has` tells whether a hex is on the page: it does not run out over the rim of it. */
  constructor(has: (at: Hex) => boolean) { this.#has = has;
    const c = sketch(128, 128), map = paint(c.canvas), eye = new Image();
    c.fillStyle = '#3b1846'; c.strokeStyle = '#fff3d6'; c.lineWidth = 7; c.beginPath(); c.arc(64, 64, 54, 0, 7); c.fill(); c.stroke();
    eye.src = `data:image/svg+xml,${encodeURIComponent(landSign('sight').replaceAll('currentColor', '#fff3d6').replaceAll('var(--cut, #fdf5e3)', '#3b1846').replace('<svg ', '<svg width="128" height="128" '))}`;
    void eye.decode().then(() => { c.drawImage(eye, 26, 26, 76, 76); map.needsUpdate = true; }, () => undefined);
    this.#eye = new Stamp(new PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }), 5, 1);
    this.root.add(this.#under.mesh, this.#thread.mesh, this.#eye.mesh);
  }
  #stitches(long: number, wide: number, ink: string, order: number): Stamp<MeshBasicMaterial> { return new Stamp(new PlaneGeometry(long, wide).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: ink }), order, 128); }

  /** `first` is where the way comes too near. */
  show(middles: readonly Hex[], far: number, first: Hex | null): void {
    const key = `${far} ${JSON.stringify([middles, first])}`;
    if (key === this.#key) return;
    this.#key = key;
    const marks = far ? middles.flatMap(at => rim(at, far, this.#has)) : [];
    this.#eye.set(first ? [new Matrix4().setPosition(place(first, 0.24))] : []);
    this.#thread.set(marks);
    this.#under.set(marks.map(m => { const low = m.clone(); low.elements[13]! -= 0.008; return low; }));
  }
  dispose(): void { this.#under.dispose(); this.#thread.dispose(); this.#eye.dispose(); }
}

/** Two stitches on every side between a hex that is so far off and one that is farther. */
function rim(at: Hex, far: number, has: (at: Hex) => boolean): Matrix4[] {
  const out: Matrix4[] = [];
  for (let q = -far; q <= far; q++) for (let r = -far; r <= far; r++) {
    const h = { q: at.q + q, r: at.r + r };
    if (apart(h, at) !== far || !has(h)) continue;
    for (const s of sides) {
      const n = { q: h.q + s.q, r: h.r + s.r };
      if (apart(n, at) <= far || !has(n)) continue;
      const a = place(h, 0.22), b = place(n, 0.22), across = Math.atan2(-(b.z - a.z), b.x - a.x) + Math.PI / 2, middle = a.lerp(b, 0.5);
      for (const k of [-0.25, 0.25]) out.push(turned(middle.clone().set(middle.x + Math.cos(across) * k, middle.y, middle.z - Math.sin(across) * k), across));
    }
  }
  return out;
}
