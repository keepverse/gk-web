import { landSign } from '#art';
import { Stamp } from '#board';
import { hexKey, type Hex } from '#port';
import { paint, place, sketch, type Layer } from '#stage';
import { Matrix4, MeshBasicMaterial, PlaneGeometry, Vector3, type InstancedMesh } from 'three';

/** Hexes that may burn tonight: a charred ring with a flame in it. Those that a deed would add to them beat. */
export class Tinder implements Layer {
  readonly root: InstancedMesh;
  readonly #marks: Stamp<MeshBasicMaterial>;
  #key = '';
  #now: readonly Hex[] = [];
  #more: readonly Hex[] = [];
  #size = 1;

  constructor() {
    const c = sketch(256, 256), map = paint(c.canvas), flame = new Image();
    c.lineJoin = 'round'; c.setLineDash([30, 15]);
    for (const [wide, ink] of [[20, '#3a1420'], [11, '#ff7a26']] as const) { c.strokeStyle = ink; c.lineWidth = wide; c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; c.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106); } c.closePath(); c.stroke(); }
    flame.src = `data:image/svg+xml,${encodeURIComponent(landSign('fire').replaceAll('currentColor', '#ff7a26').replaceAll('var(--cut, #fdf5e3)', '#ffe08a').replace('<svg ', '<svg width="128" height="128" style="overflow:visible" stroke="#3a1420" stroke-width="3" paint-order="stroke" '))}`;
    void flame.decode().then(() => { c.drawImage(flame, 74, 66, 108, 108); map.needsUpdate = true; }, () => undefined);
    this.#marks = new Stamp(new PlaneGeometry(1.92, 1.92).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }), 4, 64);
    this.root = this.#marks.mesh;
  }

  /** `more` is what a deed that is pointed at would add. */
  show(now: readonly Hex[], more: readonly Hex[]): void {
    const key = `${now.map(hexKey).join()} ${more.map(hexKey).join()}`;
    if (key === this.#key) return;
    const known = new Set(now.map(hexKey));
    this.#key = key; this.#now = now; this.#more = more.filter(h => !known.has(hexKey(h)));
    this.#draw();
  }
  #draw(): void { this.#marks.set([...this.#now.map(h => [h, 1] as const), ...this.#more.map(h => [h, this.#size] as const)].map(([h, k]) => new Matrix4().makeScale(k, 1, k).setPosition(place(h, 0.23).add(new Vector3(0, 0, 0))))); }

  update(_dt: number, now: number): void { if (this.#more.length) { this.#size = 1 + Math.sin(now * 5) * 0.07; this.#draw(); } }
  dispose(): void { this.#marks.dispose(); }
}
