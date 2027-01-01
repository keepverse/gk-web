import { Group, Mesh, MathUtils, type Color } from 'three';
import { ease, type Clock, type Ease } from '#kit';
import type { Cutout } from './cutout.ts';
import { paper, type PaperMaterial, type PaperState } from './paper.ts';

/** Degrees per part, plus `lean` for the upper body and `reach` to slide forward. */
export type Joints = Readonly<Record<string, number>>;
export interface PuppetStyle { size: number; hover: number; sway: Joints; seed: number; /** 1 looks right, -1 left. */ facing: 1 | -1 }

/** A paper figure: cards joined at pins, standing in the page. It poses, flinches, turns, tears and burns. */
export class Puppet {
  /** Move this one. Its origin is the ground under the figure. */
  readonly root = new Group();
  readonly #turn = new Group();
  readonly #leaf = new Group();
  readonly #upper = new Group();
  readonly #joints = new Map<string, Group>();
  readonly #rest = new Map<string, number>();
  readonly #materials: PaperMaterial[] = [];
  readonly #clock: Clock;
  readonly #style: PuppetStyle;
  readonly #cutout: Cutout;
  #pose: Record<string, number> = {};
  #facing: number;
  #lift = 1;
  #rising = 1;
  #busy = 0;
  #gone = false;

  constructor(cutout: Cutout, style: PuppetStyle, clock: Clock) {
    this.#clock = clock; this.#style = style; this.#cutout = cutout; this.#facing = style.facing;
    const hip = cutout.cards.find(c => c.name === 'body')?.pin ?? [0, 0];
    this.#upper.position.set(hip[0], hip[1], 0);
    for (const card of cutout.cards) {
      const joint = new Group(), material = paper({ map: card.map }), mesh = new Mesh(card.geometry, material);
      const below = card.name === 'legs' && style.hover === 0;
      mesh.position.set(-card.pin[0], -card.pin[1], 0);
      mesh.castShadow = mesh.receiveShadow = true;
      joint.position.set(card.pin[0] - (below ? 0 : hip[0]), card.pin[1] - (below ? 0 : hip[1]), card.z * 0.062);
      joint.add(mesh);
      (below ? this.#leaf : this.#upper).add(joint);
      this.#joints.set(card.name, joint);
      this.#rest.set(card.name, 0);
      this.#materials.push(material);
    }
    this.#leaf.add(this.#upper);
    this.#turn.add(this.#leaf);
    this.#turn.scale.set(style.size * style.facing, style.size, style.size);
    this.root.add(this.#turn);
    this.stand(1);
  }

  get height(): number { return this.#cutout.height * this.#style.size + this.#style.hover; }
  get facing(): number { return this.#facing; }

  /** 0 lies in the page, 1 stands. Figures lean back a little to meet the eye. */
  stand(k: number): void { this.#rising = k; this.#leaf.rotation.x = -Math.PI / 2 + (Math.PI / 2 - 0.2) * k; this.root.visible = k > 0.01; }

  /** Sets one state of the paper on every card. */
  sheet(name: Exclude<keyof PaperState, 'tint'>, value: number): void { for (const m of this.#materials) m.paper[name].value = value; }
  tint(colour: Color): void { for (const m of this.#materials) m.paper.tint.value.copy(colour); }

  update(now: number): void {
    if (this.#gone) return;
    const t = now * 1.7 + this.#style.seed * 2.3, calm = this.#clock.calm ? 0.25 : 1;
    const hovering = this.#style.hover > 0;
    for (const [name, joint] of this.#joints) {
      const sway = (this.#style.sway[name] ?? 0) * calm;
      // Parts lag behind one another, as loose card does. Wings beat faster.
      const beat = name.startsWith('wing') ? Math.sin(now * 5.2 + this.#style.seed) : Math.sin(t + joint.position.z * 9);
      joint.rotation.z = MathUtils.degToRad((this.#pose[name] ?? 0) + sway * beat);
    }
    this.#upper.rotation.z = MathUtils.degToRad((this.#pose.lean ?? 0) + (this.#style.sway.lean ?? 0) * Math.sin(t * 0.9) * calm);
    this.#upper.position.y = (this.#cutout.cards.find(c => c.name === 'body')?.pin[1] ?? 0) + Math.sin(t * 1.3) * 0.012 * calm;
    this.#turn.position.y = (this.#style.hover + (hovering ? Math.sin(now * 2.3 + this.#style.seed) * 0.09 * calm : 0)) * this.#lift * Math.min(1, this.#rising);
    this.#turn.position.x = (this.#pose.reach ?? 0) * 1.7 * this.#facing;
  }

  /** Moves the joints to a pose. Parts the pose does not name return to rest. */
  pose(to: Joints, ms: number, curve: Ease = ease.out): Promise<void> {
    const from = { ...this.#pose }, names = new Set([...Object.keys(from), ...Object.keys(to)]), turn = ++this.#busy;
    return this.#clock.tween(ms, k => {
      if (turn !== this.#busy) return;
      for (const n of names) this.#pose[n] = (from[n] ?? 0) + ((to[n] ?? 0) - (from[n] ?? 0)) * k;
    }, curve);
  }

  /** Turns like a card on a stand. */
  async face(side: number): Promise<void> {
    if (!side || Math.sign(side) === this.#facing) return;
    const from = this.#facing;
    this.#facing = Math.sign(side);
    await this.#clock.tween(90, k => { this.#turn.rotation.y = (k * Math.PI * from) / 2; }, ease.in);
    this.#turn.scale.x = this.#style.size * this.#facing;
    await this.#clock.tween(150, k => { this.#turn.rotation.y = (-(1 - k) * Math.PI * from) / 2; }, ease.back);
  }

  /** Bends away from a blow and springs back. */
  flinch(away: number, strength: number): Promise<void> {
    return this.#clock.tween(520, k => {
      const wave = Math.exp(-k * 4.2) * Math.cos(k * 15) * (1 - k);
      this.sheet('bend', -0.34 * strength * wave * away * this.#facing);
      this.sheet('bow', 0.1 * strength * wave);
      this.sheet('flash', Math.max(0, 1 - k * 7) * 0.9);
      this.#leaf.rotation.z = -0.2 * strength * wave * away * this.#facing;
    }, ease.linear);
  }

  /** Runs `each` with the eased progress of a hop that peaks at `height`. */
  hop(ms: number, height: number, each: (k: number) => void): Promise<void> {
    return this.#clock.tween(ms, k => { each(k); this.root.position.y = this.root.userData.ground + Math.sin(Math.PI * Math.min(1, Math.max(0, k))) * height; }, ease.inOut);
  }

  /** Ripped in two: both halves fall away. */
  async tear(away: number): Promise<void> {
    this.#gone = true;
    const other = this.#leaf.clone(true), halves: PaperMaterial[] = [];
    other.traverse(o => { if (o instanceof Mesh) { const m = paper({ map: (o.material as PaperMaterial).map }); m.paper.side.value = -1; o.material = m; halves.push(m); } });
    this.sheet('side', 1);
    this.sheet('bend', 0); this.sheet('flash', 0);
    this.#turn.add(other);
    const start = this.#leaf.rotation.x, spin = away * this.#facing;
    await this.#clock.tween(240, k => { this.#leaf.position.x = 0.13 * k; other.position.x = -0.13 * k; this.#leaf.rotation.z = -0.1 * k; other.rotation.z = 0.12 * k; }, ease.out);
    await this.#clock.tween(620, k => {
      const f = k * k;
      this.#leaf.rotation.x = start + (-Math.PI / 2 - start) * f; this.#leaf.rotation.z = -0.1 - 0.55 * f; this.#leaf.position.set(0.13 + (0.42 + 0.3 * spin) * k, 0.06 * k, 0.1 * k);
      other.rotation.x = start + (Math.PI / 2 - 0.1 - start) * f; other.rotation.z = 0.12 + 0.5 * f; other.position.set(-0.13 - (0.36 - 0.3 * spin) * k, 0.05 * k, 0.16 * k);
      for (const m of [...this.#materials, ...halves]) m.paper.bow.value = 0.16 * Math.sin(k * 3.1);
    }, ease.linear);
    await this.#clock.tween(520, k => { for (const m of [...this.#materials, ...halves]) m.paper.burn.value = k * 1.25; }, ease.in);
    for (const m of halves) m.dispose();
    this.root.removeFromParent();
  }

  /** Burnt from the feet up. */
  async burn(): Promise<void> {
    await this.#clock.tween(950, k => { this.sheet('burn', k * 1.3); this.sheet('bow', -0.14 * k); }, ease.in);
    this.#gone = true;
    this.root.removeFromParent();
  }

  dispose(): void { this.root.removeFromParent(); for (const m of this.#materials) m.dispose(); }
}
