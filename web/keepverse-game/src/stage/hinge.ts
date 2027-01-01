import { Group, Mesh, type Object3D } from 'three';
import { ease, type Clock } from '#kit';
import type { Cutout } from './cutout.ts';
import { paper, type PaperMaterial } from './paper.ts';

/** Something that lies flat in the page and stands up when the page opens. */
export class Hinge {
  readonly root = new Group();
  readonly #leaf = new Group();
  readonly #rest: number;
  constructor(content: Object3D, rest = -0.1) {
    this.#rest = rest;
    this.#leaf.add(content);
    this.root.add(this.#leaf);
    this.stand(0);
  }
  /** 0 is flat, 1 is upright; a little over 1 leans forward. */
  stand(k: number): void { this.#leaf.rotation.x = -Math.PI / 2 + (Math.PI / 2 + this.#rest) * k; this.root.visible = k > 0.002; }
  rise(clock: Clock, ms = 700, delay = 0): Promise<void> { return clock.wait(delay).then(() => clock.tween(ms, k => this.stand(k), ease.spring)); }
  fall(clock: Clock, ms = 320): Promise<void> { return clock.tween(ms, k => this.stand(1 - k), ease.in); }
}

/** The cards of a cutout as meshes, one behind the other. */
export function assemble(cutout: Cutout, options: { glow?: number; shadow?: boolean } = {}): { group: Group; materials: PaperMaterial[] } {
  const group = new Group(), materials: PaperMaterial[] = [];
  for (const card of cutout.cards) {
    const material = paper({ map: card.map });
    material.paper.glow.value = options.glow ?? 0;
    const mesh = new Mesh(card.geometry, material);
    mesh.position.z = card.z * 0.055;
    mesh.castShadow = options.shadow ?? true;
    mesh.receiveShadow = true;
    group.add(mesh);
    materials.push(material);
  }
  return { group, materials };
}
