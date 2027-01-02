import { BufferAttribute, BufferGeometry, Color, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import type { Layer } from './stage.ts';

/** One strand from a hand to someone who is led. `held` is how firmly: 1 is taut, 0 lies on the ground and ends before it gets there. */
export interface Strand { from: Vector3; to: Vector3; held: number; colour: string; /** 0 to 1, for one that comes or goes. */ strength: number; /** Beside the others that go the same way. */ beside: number; /** Lit, when this one is looked at. */ lit: number; /** How much it trembles though it is held, 0 to 1. */ unrest: number }

const SEGMENTS = 26, MOST = 32;
/** Cords that hang, tauten and lie on the page, in one draw call. */
export class Reins implements Layer {
  readonly root: Mesh<BufferGeometry, MeshBasicMaterial>;
  readonly #floor: number;
  readonly #eye: Vector3;
  #strands: readonly Strand[] = [];

  /** `pitch` is the height of the eye: a cord shows it its full width. */
  constructor(floor: number, pitch: number) {
    this.#floor = floor; this.#eye = new Vector3(0, Math.sin(pitch), Math.cos(pitch));
    const geometry = new BufferGeometry(), points = MOST * 2 * (SEGMENTS + 1) * 2, index: number[] = [];
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(points * 3), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(points * 3), 3));
    for (let s = 0; s < MOST * 2; s++) for (let i = 0; i < SEGMENTS; i++) { const v = (s * (SEGMENTS + 1) + i) * 2; index.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); }
    geometry.setIndex(index);
    this.root = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: 2 }));
    this.root.frustumCulled = false;
  }

  set(strands: readonly Strand[]): void { this.#strands = strands.slice(0, MOST); }

  update(_dt: number, now: number): void {
    const at = this.root.geometry.getAttribute('position') as BufferAttribute, tint = this.root.geometry.getAttribute('color') as BufferAttribute, edge = new Color('#1b1830'), p = new Vector3(), q = new Vector3(), side = new Vector3(), ink = new Color();
    this.#strands.forEach((s, n) => {
      const loose = 1 - s.held, end = 1 - Math.max(0, loose - 0.45) * 0.95, long = s.from.distanceTo(s.to), wide = (0.021 + s.lit * 0.022) * s.strength;
      const place = (k: number, out: Vector3) => {
        const t = k * end;
        out.lerpVectors(s.from, s.to, t);
        // A taut one is nearly straight and trembles; a loose one hangs until it lies, and what lies there winds.
        out.y -= (0.07 + loose * 2.6) * long * 0.25 * 4 * t * (1 - t * 0.72) * (loose > 0.02 ? 1 : 1 - t) + s.held * Math.sin(now * 9 + n + k * 7) * 0.008 + s.unrest * Math.sin(now * 23 + k * 19 + n) * Math.sin(now * 1.9 + n * 2) * 0.05 * Math.sin(Math.PI * t);
        const low = this.#floor + 0.03 + n * 0.0012, lies = Math.min(1, Math.max(0, low + 0.5 - out.y) * 1.6) * loose;
        out.y = Math.max(low, out.y);
        const free = lies * Math.min(1, t * 4) * (s.held > 0.1 ? Math.min(1, (1 - t) * 4) : 1);
        out.x += Math.sin(k * 17 + n * 2) * 0.3 * free + s.beside * 0.06; out.z += Math.cos(k * 14 + n) * 0.24 * free + s.beside * 0.06;
        return out;
      };
      for (let i = 0; i <= SEGMENTS; i++) {
        const k = i / SEGMENTS;
        place(k, p); place(Math.min(1, k + 0.01), q);
        side.subVectors(q, p); if (side.lengthSq() < 1e-9) { place(k - 0.01, q); side.subVectors(p, q); }
        side.cross(this.#eye).normalize();
        for (const [layer, w, c, back] of [[0, wide + 0.017 * s.strength, edge, -0.012], [1, wide, ink.set(s.colour), 0]] as const) {
          const v = ((n * 2 + layer) * (SEGMENTS + 1) + i) * 2;
          at.setXYZ(v, p.x + side.x * w + this.#eye.x * back, p.y + side.y * w + this.#eye.y * back, p.z + side.z * w + this.#eye.z * back);
          at.setXYZ(v + 1, p.x - side.x * w + this.#eye.x * back, p.y - side.y * w + this.#eye.y * back, p.z - side.z * w + this.#eye.z * back);
          tint.setXYZ(v, c.r, c.g, c.b); tint.setXYZ(v + 1, c.r, c.g, c.b);
        }
      }
    });
    this.root.geometry.setDrawRange(0, this.#strands.length * 2 * SEGMENTS * 6);
    at.needsUpdate = tint.needsUpdate = true;
  }

  dispose(): void { this.root.geometry.dispose(); this.root.material.dispose(); }
}
