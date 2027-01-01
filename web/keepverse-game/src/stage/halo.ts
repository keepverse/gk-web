import { AdditiveBlending, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { chance } from '#kit';
import { sketch } from './cutout.ts';
import type { Layer } from './stage.ts';

let rays: CanvasTexture | null = null, soft: CanvasTexture | null = null;
function drawn(): [CanvasTexture, CanvasTexture] {
  if (rays && soft) return [rays, soft];
  const c = sketch(512, 512), next = chance(17);
  c.translate(256, 256);
  for (let i = 0; i < 22; i++) {
    const long = 150 + next() * 100, wide = 0.05 + next() * 0.1, g = c.createRadialGradient(0, 0, 20, 0, 0, long);
    g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.45, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.rotate((Math.PI * 2) / 22 + (next() - 0.5) * 0.12);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(long, -long * wide); c.lineTo(long, long * wide); c.fill();
  }
  const s = sketch(128, 128), glow = s.createRadialGradient(64, 64, 2, 64, 64, 63);
  glow.addColorStop(0, 'rgba(255,255,255,.9)'); glow.addColorStop(0.35, 'rgba(255,255,255,.36)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  s.fillStyle = glow; s.fillRect(0, 0, 128, 128);
  return [(rays = new CanvasTexture(c.canvas)), (soft = new CanvasTexture(s.canvas))];
}

/** Light behind a thing that matters: a soft glow and slowly turning rays. */
export class Halo implements Layer {
  readonly root = new Group();
  /** 0 is off, 1 is full. */
  power = 0;
  readonly #rays: Mesh<PlaneGeometry, MeshBasicMaterial>[];
  readonly #glow: Mesh<PlaneGeometry, MeshBasicMaterial>;

  constructor(colour: string) {
    const [ray, blur] = drawn();
    const plane = (map: CanvasTexture, size: number) => new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map, color: new Color(colour), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
    this.#rays = [plane(ray, 3.1), plane(ray, 2.3)];
    this.#glow = plane(blur, 2.2);
    this.#rays[1]!.position.z = 0.02;
    this.root.add(this.#glow, ...this.#rays);
    this.update(0, 0);
  }

  update(_dt: number, now: number): void {
    this.root.visible = this.power > 0.01;
    this.#glow.material.opacity = this.power * (0.5 + Math.sin(now * 1.9) * 0.06);
    this.#rays.forEach((r, i) => { r.rotation.z = now * (i ? -0.13 : 0.09); r.material.opacity = this.power * (i ? 0.5 : 0.7); });
  }

  dispose(): void { this.root.removeFromParent(); for (const m of [...this.#rays, this.#glow]) { m.geometry.dispose(); m.material.dispose(); } }
}
