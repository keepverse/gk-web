import { dressedParts, fern, figureOf, inksOf, keep, pine, ridge, type Outfit } from '#art';
import { chance, ease } from '#kit';
import { cut, footing, Halo, Mannequin, Puppet, Tome, type Footing, type Layer, type Stage, type Stand, type Vfx } from '#stage';
import { Group, Vector3 } from 'three';

export interface Spot { x: number; foot: number; tall: number }

/** The hero on the open page, the troop behind, and light when something good happens. */
export class Scene implements Layer {
  readonly root = new Group();
  readonly hero: Mannequin;
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #book: Tome;
  readonly #aura = new Halo('#ffd98a');
  readonly #troop = new Group();
  #bodies: Puppet[] = [];
  #foot: Footing = { at: new Vector3(), tall: 1 };
  #kind: string | null;

  constructor(stage: Stage, vfx: Vfx, species: string, troop: string | null) {
    this.#stage = stage; this.#vfx = vfx; this.#kind = troop;
    this.#book = stage.add(new Tome(stage.clock));
    const art = figureOf(species);
    // Wings may reach over the page; the body they belong to keeps its size.
    this.hero = new Mannequin(stage.clock, { size: 1, hover: art.hover, sway: art.sway, seed: 2, facing: 1 }, { detail: 2 }, art.stands ? { left: 2.4, right: 2.4, tall: 2.6 * art.grand } : {});
    this.root.add(this.#aura.root, this.hero.root, this.#troop);
  }

  async load(species: string, outfit: Outfit, bodies: number): Promise<void> {
    const d = chance(67), stands: Stand[] = [
      { picture: ridge(d, '#8a6a93', '#c3a3bd', 250, 1), x: -6, z: -10.2, size: 3 }, { picture: ridge(d, '#8a6a93', '#c3a3bd', 240, 1), x: 6.4, z: -10.15, size: 3 }, { picture: ridge(d, '#5a5490', '#948dbd', 180, 1), x: -1, z: -9.6, size: 3.2 },
      { picture: keep('#3a3566', '#746da4', '#ffd27a'), x: 1.4, z: -8.9, size: 1.35, turn: -0.06 },
      ...([[-11.6, -7.6, 1.8], [-10, -8.3, 1.4], [-8.4, -7.7, 1.6], [-6.6, -8.5, 1.15], [-4.6, -8.2, 1.3], [-3.2, -8.7, 1], [3.9, -8.4, 1.2], [5.4, -8, 1.5], [7, -8.5, 1.3]] as const).map(([x, z, size]): Stand => ({ picture: pine(d, '#1f5552', '#5d9a86'), x, z, size })),
      { picture: fern(d, '#1d5a50', '#5aa08a'), x: -8.6, z: -4.6, size: 1, turn: 0.2 }, { picture: fern(d, '#1d5a50', '#5aa08a'), x: 2.3, z: -5.4, size: 0.85, turn: -0.15 },
    ];
    await Promise.all([this.#book.furnish(stands), this.hero.wear(dressedParts(species, outfit), false), this.troop(bodies)]);
  }

  place(hero: Spot): void {
    this.#foot = footing(this.#stage, hero.x, hero.foot, hero.tall);
    this.hero.root.position.copy(this.#foot.at); this.hero.root.scale.setScalar(this.#foot.tall / 2.3);
    this.#aura.root.position.copy(this.chest).add(new Vector3(0, 0.3, -1.6)); this.#aura.root.rotation.x = -0.3; this.#aura.root.scale.setScalar(this.#foot.tall * 0.95);
    this.#troop.position.copy(this.#foot.at); this.#troop.scale.setScalar((this.#foot.tall / 2.3) * 0.66);
  }

  /** As many bodies as the troop has now; new ones stand up, lost ones are torn out. */
  async troop(count: number): Promise<void> {
    if (!this.#kind) return;
    const art = figureOf(this.#kind), cutout = await cut(art.draw(inksOf('warband')), { thick: 10, detail: 1.6 }), spots = [[2.75, -0.7], [3.75, -1.7], [2, -2.2], [3.1, -3], [-2.6, -2.3], [-3.5, -1.7]] as const;
    while (this.#bodies.length > count) void this.#bodies.pop()!.tear(1);
    while (this.#bodies.length < Math.min(count, spots.length)) {
      const i = this.#bodies.length, body = new Puppet(cutout, { size: art.size, hover: art.hover, sway: art.sway, seed: i * 3.1, facing: i > 3 ? 1 : -1 }, this.#stage.clock);
      body.root.position.set(spots[i]![0], 0, spots[i]![1]);
      body.stand(0);
      this.#troop.add(body.root); this.#bodies.push(body);
      if (this.#opened) void this.#stage.clock.tween(760, k => body.stand(k), ease.spring);
    }
  }
  #opened = false;

  get chest(): Vector3 { return this.#foot.at.clone().add(new Vector3(0, this.#foot.tall * 0.5, 0.2)); }

  open(): void {
    this.#opened = true;
    void this.#book.open(); void this.hero.rise(900);
    this.#bodies.forEach((b, i) => void this.#stage.clock.wait(260 + i * 110).then(() => this.#stage.clock.tween(760, k => b.stand(k), ease.spring)));
  }

  /** Something is now part of the hero. */
  async cheer(colour: string, strong: boolean): Promise<void> {
    this.#aura.root.visible = true;
    this.#vfx.light(this.chest, colour, strong ? 24 : 12, 900);
    this.#vfx.sparks(this.chest, colour, strong ? 70 : 24, strong ? 1.4 : 0.9);
    if (strong) { this.#vfx.scraps(this.chest, [colour, '#ffe08a', '#fdf5e3'], 26, 1.1); this.#stage.kick(0, 0.6, 0.6); }
    void this.hero.pose({ lean: -6, arm: strong ? -30 : -12, head: -4, cape: 14 }, 200).then(() => this.#stage.clock.wait(360)).then(() => this.hero.pose({}, 480, ease.back));
    await this.#stage.clock.tween(260, k => { this.#aura.power = k * (strong ? 0.8 : 0.4); }, ease.out);
    await this.#stage.clock.tween(1100, k => { this.#aura.power = (1 - k) * (strong ? 0.8 : 0.4); });
  }

  update(dt: number, now: number): void { this.hero.update(dt, now); this.#aura.update(dt, now); for (const b of this.#bodies) b.update(now); }
  dispose(): void { this.hero.dispose(); this.#aura.dispose(); for (const b of this.#bodies) b.dispose(); }
}
