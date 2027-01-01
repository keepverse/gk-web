import { dressedParts, figureOf, fern, itemPicture, keep, parcel, pine, ridge, trophy, type Outfit, type Wrap } from '#art';
import { chance, ease, Spring } from '#kit';
import type { ItemView } from '#port';
import { assemble, cut, footing, Halo, Mannequin, Puppet, Tome, type Footing, type Layer, type PaperMaterial, type Stage, type Stand, type Vfx } from '#stage';
import { Group, Vector3 } from 'three';

const inks: Record<Wrap, { light: string; spark: string; scraps: readonly string[] }> = {
  plain: { light: '#ffe2b0', spark: '#ffdfae', scraps: ['#d8b98a', '#b98f5c', '#fdf5e3'] },
  wrought: { light: '#8fd6ff', spark: '#ffd98a', scraps: ['#2f7fa0', '#e6ab2f', '#fdf5e3', '#bfe6ee'] },
  fabled: { light: '#ffb13d', spark: '#ffcf6a', scraps: ['#33265c', '#7c55dc', '#ffd35c', '#ea4f24'] },
};
const FRAME = 360 / 215;

/** Where things are on the screen, in CSS pixels: the page is laid out first, the stage follows it. */
export interface Places { hero: { x: number; foot: number; tall: number }; finds: readonly { x: number; foot: number; tall: number }[] }

/** One find: first a parcel, then the thing itself hanging over the page. */
class Find {
  readonly root = new Group();
  readonly halo: Halo;
  readonly wrap: Wrap;
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #thing = new Group();
  readonly #turn = new Group();
  readonly #up = new Spring(0, 90, 13);
  readonly #size = new Spring(1, 120, 14);
  #materials: PaperMaterial[] = [];
  #parcel: Puppet | null = null;
  #foot: Footing = { at: new Vector3(), tall: 1 };
  #open = 0;
  #shake = 0;
  #seed: number;
  chosen = false;
  /** How far it rises when chosen, as a share of its height: enough to stay above its card. */
  lift = 0.16;

  constructor(stage: Stage, vfx: Vfx, wrap: Wrap, seed: number) {
    this.#stage = stage; this.#vfx = vfx; this.wrap = wrap; this.#seed = seed;
    this.halo = new Halo(inks[wrap].light);
    this.#turn.add(this.#thing);
    this.#turn.visible = false;
    this.root.add(this.halo.root, this.#turn);
  }

  async load(item: ItemView): Promise<void> {
    const [thing, paper] = await Promise.all([cut(itemPicture(item), { thick: 12, margin: 7, detail: 1.7 }), cut(parcel(this.wrap), { thick: 26, margin: 5, detail: 1.5 })]);
    const { group, materials } = assemble(thing);
    group.position.y = -FRAME / 2;
    for (const m of group.children) m.position.z *= 1.7;
    this.#thing.add(group);
    this.#materials = materials;
    this.#parcel = new Puppet(paper, { size: 1, hover: 0, sway: {}, seed: this.#seed, facing: 1 }, this.#stage.clock);
    this.#parcel.root.visible = false;
    this.root.add(this.#parcel.root);
  }

  set foot(f: Footing) { this.#foot = f; this.root.position.copy(f.at); this.#parcel?.root.scale.setScalar(f.tall * 0.5); }
  get middle(): Vector3 { return this.#foot.at.clone().add(new Vector3(0, this.#foot.tall * 0.62, 0.3)); }

  /** The parcel falls on the page. */
  async land(): Promise<void> {
    const p = this.#parcel!, clock = this.#stage.clock;
    p.root.visible = true; p.stand(0.72);
    await clock.tween(340, k => { p.root.position.y = (1 - k) * 7; p.root.rotation.z = (1 - k) * 0.5 * (this.#seed % 2 ? 1 : -1); }, ease.in);
    this.#stage.kick(0, -0.5, 0.5);
    this.#vfx.dust(this.#foot.at.clone().setY(0.05), 4, this.#foot.tall * 0.35);
  }

  /** The paper opens. The rarer, the longer it holds its breath. */
  async reveal(): Promise<void> {
    const p = this.#parcel!, clock = this.#stage.clock, { light, spark, scraps } = inks[this.wrap], rare = this.wrap === 'fabled', fine = this.wrap === 'wrought';
    const hold = rare ? 1350 : fine ? 420 : 130, power = rare ? 1 : fine ? 0.55 : 0;
    await clock.tween(hold, k => { this.#shake = k * k * (rare ? 1 : 0.55); this.halo.power = power * k * k * 0.9; p.sheet('glow', k * k * (rare ? 0.9 : fine ? 0.35 : 0)); }, ease.linear);
    this.#shake = 0;
    if (rare) { clock.hitStop(140); this.#stage.kick(0.4, 1, 1.5); } else this.#stage.kick(0, 0.5, fine ? 0.7 : 0.3);
    this.#vfx.light(this.middle, light, rare ? 190 : fine ? 80 : 30, rare ? 1500 : 600);
    this.#vfx.scraps(this.middle, scraps, rare ? 90 : fine ? 34 : 14, rare ? 1.5 : 1);
    if (power) this.#vfx.sparks(this.middle, spark, rare ? 110 : 34, rare ? 1.7 : 1);
    void p.tear(this.#seed % 2 ? 1 : -1);
    this.#turn.visible = true;
    const spin = rare ? Math.PI * 2 : fine ? Math.PI : 0.9;
    await clock.tween(rare ? 1150 : 620, k => { this.#open = k; this.#thing.rotation.y = (1 - k) * spin; }, ease.spring);
    if (rare) this.#vfx.smoulder(`find${this.#seed}`, this.middle, spark);
  }

  /** Flies to whoever takes it. */
  async give(to: Vector3): Promise<void> {
    this.#vfx.smoulder(`find${this.#seed}`, null);
    const goal = to.clone().sub(this.root.position), from = this.#turn.position.clone();
    this.halo.power = 0;
    await this.#stage.clock.tween(520, k => { this.#flying = new Vector3().lerpVectors(from, goal, k).add(new Vector3(0, Math.sin(Math.PI * k) * 1.4, Math.sin(Math.PI * k) * 1.2)); this.#open = 1 - 0.55 * k; this.#thing.rotation.y = k * Math.PI * 2; }, ease.inOut);
    this.#turn.visible = false;
  }
  #flying: Vector3 | null = null;

  async burn(): Promise<void> {
    this.#vfx.smoulder(`find${this.#seed}`, null);
    await this.#stage.clock.tween(620, k => { for (const m of this.#materials) m.paper.burn.value = k * 1.3; this.halo.power *= 0.9; }, ease.in);
    this.#turn.visible = false;
  }

  update(dt: number, now: number): void {
    const t = this.#foot.tall, calm = this.#stage.clock.calm ? 0.2 : 1, resting = this.wrap === 'fabled' ? 0.95 : this.wrap === 'wrought' ? 0.34 : 0.08;
    this.#up.target = this.chosen ? 1 : 0; this.#size.target = this.chosen ? 1.1 : 1;
    const up = this.#up.step(dt), size = this.#size.step(dt), bob = Math.sin(now * 1.3 + this.#seed * 2) * 0.03 * calm;
    const at = this.#flying ?? new Vector3(0, t * (0.56 + up * this.lift + bob), 0);
    this.#turn.position.copy(at);
    this.#turn.scale.setScalar((t / FRAME) * size * Math.max(0.001, this.#open));
    this.#turn.rotation.set(-0.42, Math.sin(now * 0.8 + this.#seed) * 0.2 * calm, Math.sin(now * 0.6 + this.#seed * 3) * 0.03 * calm);
    if (this.#open > 0.98 && !this.#flying) this.halo.power += (((this.chosen ? 0.42 : 0) + resting) * 0.75 - this.halo.power) * Math.min(1, dt * 5);
    this.halo.root.position.set(at.x, at.y + 0.1, at.z - 0.5); this.halo.root.rotation.x = -0.5; this.halo.root.scale.setScalar(t * (this.wrap === 'fabled' ? 0.86 : 0.62));
    this.halo.update(dt, now);
    for (const m of this.#materials) m.paper.glow.value += ((this.chosen ? 0.16 : 0) + (this.wrap === 'fabled' ? 0.1 : 0) - m.paper.glow.value) * 0.15;
    const p = this.#parcel;
    if (p) { p.update(now); p.root.rotation.z = Math.sin(now * 61 + this.#seed) * 0.05 * this.#shake * calm; p.root.position.x = Math.sin(now * 83) * 0.04 * this.#shake * calm; }
  }

  dispose(): void { this.halo.dispose(); this.#parcel?.dispose(); for (const m of this.#materials) m.dispose(); }
}

/** The page after the fight: what the beaten left, the hero, and the finds in front. */
export class Scene implements Layer {
  readonly root = new Group();
  readonly finds: Find[];
  readonly hero: Mannequin;
  readonly #aura = new Halo('#ffd98a');
  readonly #book: Tome;
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  #heroFoot: Footing = { at: new Vector3(), tall: 1 };

  constructor(stage: Stage, vfx: Vfx, wraps: readonly Wrap[], species: string) {
    this.#stage = stage; this.#vfx = vfx;
    this.#book = stage.add(new Tome(stage.clock));
    this.finds = wraps.map((w, i) => new Find(stage, vfx, w, i + 1));
    const art = figureOf(species);
    this.hero = new Mannequin(stage.clock, { size: 1, hover: art.hover, sway: art.sway, seed: 2, facing: 1 }, { detail: 1.8 }, { left: 0.95, right: 1.5 });
    this.root.add(...this.finds.map(f => f.root), this.hero.root, this.#aura.root);
  }

  async load(items: readonly ItemView[], species: string, outfit: Outfit): Promise<void> {
    const d = chance(23), stands: Stand[] = [
      { picture: ridge(d, '#8a6a93', '#c3a3bd', 250, 1), x: -4.8, z: -10.2, size: 3 }, { picture: ridge(d, '#8a6a93', '#c3a3bd', 240, 1), x: 7, z: -10.15, size: 2.9 }, { picture: ridge(d, '#4b4479', '#8880b0', 170, 1), x: 1, z: -9.5, size: 3.1 },
      { picture: keep('#37315f', '#6d669c', '#ffd27a'), x: -6.6, z: -8.9, size: 1.5, turn: 0.1 },
      ...([[-10.8, -7.9, 1.7], [-9.2, -8.4, 1.35], [-8, -7.6, 1.15], [-4, -8.3, 1.2], [-2.9, -8.7, 0.95], [2.4, -8.5, 1.05], [3.6, -8.1, 1.3], [4.7, -8.6, 1], [8.6, -8.2, 1.5], [9.9, -7.6, 1.75], [11.5, -7.8, 1.6]] as const).map(([x, z, size]): Stand => ({ picture: pine(d, '#1f2f4f', '#4f7390'), x, z, size })),
      { picture: trophy('#a52a48', '#5c1230', '#f0d9a8'), x: -0.4, z: -7.3, size: 1.3, turn: 0.1 }, { picture: trophy('#7c2c5c', '#431238', '#f0d9a8'), x: 6.9, z: -6.9, size: 1.2, turn: -0.22 },
      { picture: fern(d, '#1b2a45', '#46688a'), x: 9.4, z: 3.4, size: 1.2, turn: -0.3 },
    ];
    await Promise.all([this.#book.furnish(stands), this.hero.wear(dressedParts(species, outfit), false), ...this.finds.map((f, i) => f.load(items[i]!))]);
  }

  place(p: Places): void {
    this.#heroFoot = footing(this.#stage, p.hero.x, p.hero.foot, p.hero.tall);
    this.hero.root.position.copy(this.#heroFoot.at); this.hero.root.scale.setScalar(this.#heroFoot.tall / 2.3);
    this.#aura.root.position.copy(this.chest).add(new Vector3(0, 0.2, -1.5)); this.#aura.root.rotation.x = -0.3; this.#aura.root.scale.setScalar(this.#heroFoot.tall * 0.8);
    this.finds.forEach((f, i) => { f.foot = footing(this.#stage, p.finds[i]!.x, p.finds[i]!.foot, p.finds[i]!.tall); });
  }

  get chest(): Vector3 { return this.#heroFoot.at.clone().add(new Vector3(0, this.#heroFoot.tall * 0.5, 0.2)); }
  open(): void { void this.#book.open(); void this.hero.rise(900); }

  /** The hero grows. */
  async levelUp(): Promise<void> {
    void this.hero.pose({ lean: -7, arm: -34, head: -5, cape: 16 }, 260);
    this.#vfx.light(this.chest, '#ffc95e', 20, 1400);
    this.#vfx.sparks(this.chest, '#ffe08a', 90, 1.6);
    this.#vfx.scraps(this.chest, ['#e3a72c', '#ffe08a', '#1b8577', '#fdf5e3'], 50, 1.3);
    this.#stage.kick(0, 0.8, 0.9);
    await this.#stage.clock.tween(460, k => { this.#aura.power = k * 0.8; }, ease.out);
    await this.#stage.clock.wait(900);
    void this.hero.pose({}, 520, ease.back);
    void this.#stage.clock.tween(900, k => { this.#aura.power = 0.8 - 0.8 * k; });
  }

  update(dt: number, now: number): void { this.hero.update(dt, now); this.#aura.update(dt, now); for (const f of this.finds) f.update(dt, now); }
  dispose(): void { this.hero.dispose(); this.#aura.dispose(); for (const f of this.finds) f.dispose(); }
}
