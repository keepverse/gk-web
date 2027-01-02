import { bound, clearing, fern, figureOf, inksOf, lantern, pine, post } from '#art';
import { chance, ease, type Synth } from '#kit';
import { assemble, cut, extent, Hinge, layFlat, Puppet, Tome, type Stage, type Stand, type Vfx } from '#stage';
import { Group, PointLight, Vector3 } from 'three';

const FLOOR = -0.14, AT = new Vector3(-0.5, FLOOR, 1.6), POST = new Vector3(-2.35, FLOOR, 0.5), LAMP = new Vector3(-1.02, 2.85, 0.75);
type Side = 'enemy' | 'warband';

/** Outside the camp, at night, under one lamp: whoever fell under the seal stands there in the cords. */
export class Dark extends Tome {
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #sound: Synth;
  readonly #lamp = new PointLight('#ffb765', 0, 11, 1.45);
  /** The player holds a light of their own; it is small. */
  readonly #near = new PointLight('#ffe0b5', 0, 9, 1.5);
  readonly #swing = new Group();
  readonly #hinges: [Hinge, number][] = [];
  #who: { as: Record<Side, Puppet>; now: Side; cords: Group; tall: number; at: Vector3; to: Vector3; low: number; seed: number } | null = null;
  #push = 0;
  #light = 1;
  #hurried = false;

  constructor(stage: Stage, vfx: Vfx, sound: Synth) {
    super(stage.clock);
    this.#stage = stage; this.#vfx = vfx; this.#sound = sound;
    stage.mood({ sun: '#5f6fd0', power: 0.42, from: [8, 10, 6], sky: '#33407f', ground: '#17122a', fill: 0.42, rim: '#8ea2ff', shade: '#120d26' });
    this.candle = 0.06;
    this.#lamp.position.copy(LAMP).add(new Vector3(0.1, -0.35, 2.1)); this.#near.position.set(1.6, 1.5, 5.4);
    this.root.add(this.#lamp, this.#near);
  }

  async load(): Promise<void> {
    const d = chance(61), stands: Stand[] = [
      ...([[-9.4, -5.8, 2.3], [-7.2, -6.6, 2], [-5.3, -5.2, 2.15], [-3.4, -6.4, 1.9], [-1.5, -5.6, 2.2], [0.6, -6.7, 2], [2.5, -5.5, 2.2], [4.5, -6.3, 2], [6.5, -5.4, 2.3], [8.7, -6.2, 2.1], [-7.6, -2.6, 2.1], [7.1, -2.4, 2.1], [-5.6, -3.6, 1.7], [5.2, -3.3, 1.8]] as const).map(([x, z, size]): Stand => ({ picture: pine(d, '#101c36', '#1f3558'), x, z, size })),
      ...([[-4.4, 1.9, 0.9], [3.6, 0.2, 0.85], [-5.4, 3.3, 1], [4.6, 2.6, 0.95], [1.6, -2, 0.7]] as const).map(([x, z, size]): Stand => ({ picture: fern(d, '#101f33', '#24465a'), x, z, size })),
    ];
    const [earth, pole, lamp] = await Promise.all([cut(clearing(d, false), { thick: 4 }), cut(post(), { thick: 12, margin: 5, detail: 1.3 }), cut(lantern(true), { thick: 7, margin: 4, detail: 1.8 }), this.furnish(stands)]);
    const floor = layFlat(earth, FLOOR - 0.03, 2.3); floor.position.z += 1.3; floor.position.x = -0.6; this.root.add(floor);
    const stand = assemble(pole).group, hinge = new Hinge(stand, -0.03); stand.scale.setScalar(1.3); hinge.root.position.copy(POST); hinge.root.rotation.y = 0.05; this.root.add(hinge.root); this.#hinges.push([hinge, 120]);
    const light = assemble(lamp, { glow: 1.5, shadow: false }).group; light.position.y = -126 / 215; this.#swing.add(light); this.#swing.scale.setScalar(0.95); this.#swing.position.set((214 - 150) / 215, (560 - 78) / 215, 0.14); stand.add(this.#swing);
  }

  /** They stand there bound, and look away. */
  async bring(kind: string, seed: number): Promise<void> {
    if (this.#who) for (const p of Object.values(this.#who.as)) p.dispose();
    this.#who?.cords.removeFromParent();
    const art = figureOf(kind), made = async (side: Side) => {
      const cutout = await cut(art.draw(inksOf(side)), { thick: 10, detail: 1.6 }), e = art.stands ?? extent(cutout), size = Math.min(art.size * (art.grand > 1 ? 1 : 1.2), 2.9 / (e.right - e.left)), p = new Puppet(cutout, { size, hover: art.hover, sway: art.sway, seed, facing: -1, middle: (e.left + e.right) / 2 }, this.#stage.clock);
      p.stand(0); this.root.add(p.root); return { p, tall: Math.min(p.height, e.top * size + art.hover) };
    };
    const [enemy, warband] = await Promise.all([made('enemy'), made('warband')]), cords = new Group(), c = assemble(await cut(bound(), { thick: 8, margin: 4, detail: 1.5 }), { glow: 0.12 }).group;
    c.position.y = -130 / 215; cords.add(c); this.root.add(cords);
    this.#hurried = false; this.#stage.clock.hurry = 1; this.#light = 1; this.#push = 0;
    this.#who = { as: { enemy: enemy.p, warband: warband.p }, now: 'enemy', cords, tall: enemy.tall, at: AT.clone(), to: AT.clone(), low: 0, seed };
    cords.scale.setScalar(Math.min(1, enemy.tall / 2.1)); this.#tie(0);
    void enemy.p.pose({ lean: 7, head: -9 }, 10);
  }
  /** The cords: around them at 0, and on the ground at 1. */
  #tie(k: number): void { const w = this.#who; if (!w) return; w.cords.position.set(w.at.x + 0.05 + k * 0.35, FLOOR + w.tall * 0.4 * (1 - k * k) + 0.06, w.at.z + 0.36 + k * 0.75); w.cords.rotation.set(-0.16 - 1.38 * k, 0, 0.22 * k); }
  get hand(): Vector3 { const w = this.#who; return w ? w.at.clone().add(new Vector3(0.4, w.tall * 0.42 - w.low, 0.4)) : AT.clone(); }

  override open(): Promise<unknown> {
    const { clock } = this.#stage;
    for (const [h, wait] of this.#hinges) void h.rise(clock, 950, wait);
    void this.appear();
    return Promise.all([super.open(), clock.wait(1300)]);
  }
  async appear(): Promise<void> { const w = this.#who; if (w) await this.#stage.clock.tween(900, k => { w.as.enemy.stand(k); w.cords.visible = k > 0.7; }, ease.spring); }
  hurry(): void { this.#hurried = true; this.#stage.clock.hurry = 22; }
  #play(...cue: Parameters<Synth['play']>): void { if (!this.#hurried) this.#sound.play(...cue); }

  /** The cord falls. They look at you, and nobody knows yet; then they kneel, or go. `kneels` is told when the knee touches the ground. */
  async loose(serves: boolean, told: () => void): Promise<void> {
    const w = this.#who, { clock } = this.#stage;
    if (!w) return;
    const p = w.as.enemy;
    this.#play('stone', 0.6); this.#vfx.sparks(w.cords.position.clone(), '#e77b92', 16, 0.9);
    await clock.tween(420, k => this.#tie(k), ease.in); this.#play('fall', 0.5);
    await clock.wait(420);
    void p.pose({}, 700); await clock.wait(700);
    await p.face(1); void p.pose({ head: 3 }, 500);
    this.#push = 1;
    // The longest moment: only the lamp moves.
    await clock.wait(1700);
    if (!serves) {
      void p.pose({ head: -4, lean: -3 }, 420); await clock.wait(520);
      void p.pose({}, 300); await p.face(-1); this.#play('step');
      told(); void clock.tween(2400, k => { this.#light = 1 - 0.55 * k; });
      w.to.set(-7.4, FLOOR, -0.6);
      await clock.tween(2600, k => { p.sheet('glow', 0); p.dye('#05030d', 0.9 * k); }, ease.in);
      p.root.visible = false; clock.hurry = 1;
      return;
    }
    void p.pose({ lean: 19, head: -15, arm: 16 }, 900, ease.inOut);
    await clock.tween(900, k => { w.low = w.tall * 0.24 * k; }, ease.inOut);
    this.#play('crown', 0.8); told(); void clock.tween(1100, k => { this.#light = 1 + 0.5 * k; }, ease.out);
    await clock.wait(1100);
    // They rise, and as they turn around they wear the colours of whom they serve.
    await clock.tween(620, k => { w.low = w.tall * 0.24 * (1 - k); }, ease.out); void p.pose({}, 380); await clock.wait(260);
    await p.face(-1);
    const q = w.as.warband; q.stand(1); p.root.visible = false; w.now = 'warband'; this.#play('rustle');
    this.#vfx.sparks(w.at.clone().setY(1.2), '#ffce6e', 18, 1);
    await q.face(1); void q.pose({ lean: 6, head: -6 }, 260).then(() => q.pose({}, 420, ease.back));
    clock.hurry = 1;
  }

  override update(dt: number, now: number): void {
    super.update(dt, now);
    const { calm, hurry } = this.#stage.clock, w = this.#who, flick = calm ? 0 : Math.sin(now * 9.1) * 0.5 + Math.sin(now * 15.7 + 1) * 0.3, sway = calm ? 0 : Math.sin(now * 1.15) * 0.09;
    this.#swing.rotation.z = sway;
    this.#lamp.position.x = LAMP.x + 0.1 + sway * 1.5; this.#lamp.intensity = this.#light * (19 + flick * 1.5); this.#near.intensity += ((6 + this.#push * 7) - this.#near.intensity) * Math.min(1, dt * 2 * hurry);
    if (!w) return;
    const d = w.to.clone().sub(w.at), far = Math.hypot(d.x, d.z);
    if (calm || far < 0.02) w.at.copy(w.to); else w.at.addScaledVector(d, Math.min(1, (dt * hurry * 2.1) / far));
    for (const p of Object.values(w.as)) { p.root.position.set(w.at.x, w.at.y - w.low + (far > 0.1 && !calm ? Math.abs(Math.sin(now * 7 + w.seed)) * 0.07 : 0), w.at.z); p.update(now); }
  }
  dispose(): void { if (this.#who) for (const p of Object.values(this.#who.as)) p.dispose(); }
}
/** What must be seen: the post with its lamp, and whoever stands under it. */
export const seenHere = [[-3.5, FLOOR, 2.3], [2, FLOOR, 2.3], [-3.3, 2.95, 0.5], [1.4, 2.8, 0.5]].map(([x, y, z]) => new Vector3(x, y, z));
