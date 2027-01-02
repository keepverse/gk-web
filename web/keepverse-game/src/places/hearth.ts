import { boulder, groundOf, logs } from '#art';
import { chance, ease } from '#kit';
import { assemble, cut, Hinge, type Layer, type PaperMaterial, type Stage, type Vfx } from '#stage';
import { Group, Mesh, PointLight, Vector3 } from 'three';

/** A fire in a ring of stones, with its light and its sparks. */
export class Hearth implements Layer {
  readonly root = new Group();
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #at: Vector3;
  readonly #floor: number;
  readonly #light = new PointLight('#ff9b45', 0, 17, 1.55);
  readonly #flames: { group: Group; materials: PaperMaterial[]; seed: number; size: number }[] = [];
  readonly #hinges: [Hinge, number][] = [];
  /** 0 is out, 1 burns. */
  heat = 0;
  /** How much the flames leap just now: everything they light follows it. */
  flick = 0;
  /** Somebody is about to sit down at it. */
  eager = false;
  #warm = 0;

  constructor(stage: Stage, vfx: Vfx, at: Vector3, floor: number) { this.#stage = stage; this.#vfx = vfx; this.#at = at; this.#floor = floor; this.#light.position.copy(at).add(new Vector3(0, 1.6, 1.9)); this.root.add(this.#light); }

  async #stand(picture: string, x: number, z: number, size: number, wait: number, turn = 0): Promise<{ group: Group; materials: PaperMaterial[] }> {
    const { group, materials } = assemble(await cut(picture, { thick: 10, margin: 5, detail: Math.min(1.5, size * 1.35) })), hinge = new Hinge(group, -0.07);
    group.scale.setScalar(size); hinge.root.position.set(x, this.#floor, z); hinge.root.rotation.y = turn;
    this.root.add(hinge.root); this.#hinges.push([hinge, wait]);
    return { group, materials };
  }

  async load(): Promise<void> {
    const d = chance(4), flame = groundOf('ground.ember').props, { x, z } = this.#at;
    await this.#stand(logs(), x, z + 0.06, 0.92, 120);
    await Promise.all(([[-0.3, -0.16, 1.25, 0], [0.34, -0.12, 1.05, 0], [0.02, -0.06, 1.75, 0], [-0.16, 0.14, 0.9, 1], [0.26, 0.16, 0.74, 1]] as const).map(async ([dx, dz, size, kind], i) => {
      const { group, materials } = await this.#stand(flame[kind]!.draw(d), x + dx, z + dz, size, 420 + i * 60);
      for (const m of materials) { m.color.set(kind ? '#8f8a80' : '#6f655c'); m.paper.glow.value = kind ? 2.6 : 2.1; }
      group.traverse(o => { if (o instanceof Mesh) o.castShadow = false; });
      this.#flames.push({ group, materials, seed: i * 2.1, size });
    }));
    await Promise.all(Array.from({ length: 11 }, (_, i) => { const a = 0.35 + (i / 11) * 6.283; return this.#stand(boulder(d), x + Math.cos(a) * 1.5, z + Math.sin(a) * 0.78, 0.36 + d() * 0.12, 60 + i * 22, Math.cos(a) * 0.3); }));
  }

  open(): void {
    const { clock } = this.#stage;
    void clock.wait(500).then(() => clock.tween(1100, k => { this.heat = k; }, ease.spring));
    this.#vfx.smoulder('fire', this.#at.clone().add(new Vector3(0, 0.7, 0)), '#ff9a3c'); this.#vfx.smoulder('fire2', this.#at.clone().add(new Vector3(0.1, 1.2, 0)), '#ffce6e');
    for (const [hinge, wait] of this.#hinges) void hinge.rise(clock, 900, wait);
  }

  update(dt: number, now: number): void {
    const calm = this.#stage.clock.calm ? 0.2 : 1;
    this.flick = (Math.sin(now * 11.3) * 0.5 + Math.sin(now * 17.9 + 1) * 0.3 + Math.sin(now * 5.1) * 0.4) * calm;
    this.#light.intensity = this.heat * (38 + this.#warm * 16 + this.flick * 4); this.#warm += (Number(this.eager) - this.#warm) * Math.min(1, dt * 7); this.#light.position.x = this.#at.x + this.flick * 0.05;
    for (const f of this.#flames) { for (const m of f.materials) { m.paper.bow.value = Math.sin(now * 7.3 + f.seed) * 0.15 * calm; m.paper.bend.value = Math.sin(now * 5.7 + f.seed * 2) * 0.28 * calm; } f.group.rotation.z = Math.sin(now * 4.1 + f.seed) * 0.05 * calm; f.group.position.y = Math.sin(now * 6.1 + f.seed) * 0.03 * calm; f.group.scale.y = f.size * (1 + this.#warm * 0.16); }
  }
}
