import { armed, bell, figureOf, GATE, grave, inksOf, lychgate, moon, pine, ridge, rungArtOf, threshold, type RungArt } from '#art';
import { chance, ease, type Synth } from '#kit';
import type { AltarView, PersonView } from '#port';
import { assemble, cut, extent, Hinge, layFlat, Puppet, Tome, type Stage, type Stand, type Vfx } from '#stage';
import { Group, PointLight, Vector3 } from 'three';
import { HIGH, Linen, Shade, WIDE } from './linen.ts';

const FLOOR = -0.14, AT = -1.15, SIZE = 1.72;
/** The lamp behind the linen, in world units from the middle of its foot. */
const LAMP = { x: 0, y: HIGH * 0.36 };
/** How large a shadow of the fallen is beside one who comes. */
const FAR = 0.47;
/** Where ten stand before the gate once they have come out, and where one does. Behind the linen they stand in the same order. */
const OUT: readonly (readonly [x: number, z: number])[] = [[0, 3.1], [-1.5, 2.85], [1.5, 2.85], [-3, 2.55], [3, 2.55], [-0.78, 1.15], [0.78, 1.15], [-2.3, 0.95], [2.3, 0.95], [3.75, 0.8]], ALONE: readonly [number, number] = [0, 1.9];
/** The same when the first is very large: it looms behind all the others. */
const LOOMS: typeof OUT = [[0, 0.1], [-1, 3], [1, 3], [-2.25, 2.8], [2.25, 2.8], [-3.45, 2.45], [3.45, 2.45], [-1.9, 1.1], [1.9, 1.1], [3.1, 0.9]];

interface Comer { person: PersonView; puppet: Puppet; at: Vector3; to: Vector3; shade: Shade; /** Where its shadow comes to rest on the linen, and how large. */ spot: { x: number; y: number; size: number }; warm: number; goes: boolean; seed: number; lit: number }
interface Group_ { kind: string; shades: Shade[]; slot: number }

/** The gate at night: the fallen wait as shadows on the linen, and whoever is called steps out through it. */
export class Gate extends Tome {
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #sound: Synth;
  readonly #linen = new Linen();
  readonly #door = new Group();
  readonly #glow = new PointLight('#ffc070', 0, 13, 1.5);
  /** Somebody holds up a light for those who have come out. */
  readonly #lantern = new PointLight('#ffe2b8', 0, 16, 1.3);
  readonly #folk = new Group();
  readonly #bell = new Group();
  #hinges: [Hinge, number][] = [];
  #fallen: Group_[] = [];
  #comers: Comer[] = [];
  #light: RungArt = rungArtOf('');
  #rest = 0.9;
  #ring = 0;
  /** Nobody waits for it: everything runs as fast as it can, without a sound. */
  #hurried = false;
  /** Who is looked at, and who is chosen. */
  eager: string | null = null;
  chosen: string | null = null;

  constructor(stage: Stage, vfx: Vfx, sound: Synth) {
    super(stage.clock);
    this.#stage = stage; this.#vfx = vfx; this.#sound = sound;
    stage.sun.color.set('#7c88e6'); stage.sun.intensity = 1.05; stage.sky.color.set('#4d5bb4'); stage.sky.groundColor.set('#2b1f3e'); stage.sky.intensity = 0.8; stage.rim.color.set('#9fb6ff'); stage.rim.intensity = 1.2;
    this.candle = 0.5;
    this.#door.position.set(0, FLOOR + 0.16, AT - 0.1); this.#door.add(this.#linen.root);
    this.#glow.position.set(0, 1.5, AT + 1.9);
    this.#lantern.position.set(-1.6, 3.6, 7.2);
    this.root.add(this.#door, this.#glow, this.#lantern, this.#folk);
    this.#linen.light(this.#light, this.#light, 0);
  }

  async load(view: AltarView): Promise<void> {
    const d = chance(41), stands: Stand[] = [
      { picture: moon(), x: -5.9, z: -9.9, y: 4.9, size: 1.15, hang: true, glow: 0.8 },
      { picture: ridge(d, '#3c4078', '#6a6fae', 250, 1), x: -6, z: -10, size: 3 }, { picture: ridge(d, '#3c4078', '#6a6fae', 240, 1), x: 6.4, z: -9.95, size: 3 }, { picture: ridge(d, '#262a56', '#474d86', 150, 0), x: 0.4, z: -9.3, size: 3.3 },
      ...([[-10.8, -7.2, 2.1], [-9.2, -8, 1.7], [-7.6, -7.4, 1.9], [-6.1, -8.2, 1.4], [6.2, -8, 1.5], [7.7, -7.3, 1.9], [9.3, -7.9, 1.8], [11, -6.8, 2.2], [-11.6, -4.4, 2.2], [11.5, -3.8, 2.1], [-4.9, -5.6, 1.7], [5, -5.5, 1.75]] as const).map(([x, z, size]): Stand => ({ picture: pine(d, '#152a48', '#33567e'), x, z, size })),
      ...([[-5.9, -2.2, 1], [-7.4, -0.9, 0.95], [-5.5, 0.9, 0.85], [-7.9, 1.9, 1.05], [-6.3, 3.4, 0.9], [5.8, -2.3, 1], [7.3, -1, 0.95], [5.6, 0.8, 0.9], [7.9, 1.7, 1], [6.4, 3.3, 0.9]] as const).map(([x, z, size], i): Stand => ({ picture: grave(d, i % 3 === 0), x, z, size, turn: (d() - 0.5) * 0.4 })),
    ];
    const [ground, door, ring] = await Promise.all([cut(threshold(d), { thick: 6, margin: 3 }), cut(lychgate(d), { thick: 12, margin: 5, detail: 1.35 }), cut(bell(), { thick: 9, margin: 3 }), this.furnish(stands)]);
    const floor = layFlat(ground, FLOOR - 0.03, 2.5); floor.position.z -= 2.1; this.root.add(floor);
    const gate = assemble(door).group, hinge = new Hinge(gate, -0.02); gate.scale.setScalar(SIZE); hinge.root.position.set(0, FLOOR, AT); this.root.add(hinge.root); this.#hinges.push([hinge, 150]);
    const b = assemble(ring).group; b.position.y = -130 / 215; this.#bell.add(b); this.#bell.scale.setScalar(0.62); this.#bell.position.set(0, (GATE.height - 64) / 215, 0.24); gate.add(this.#bell);
    await this.#wait(view);
  }

  /** The fallen of the last fight come to the linen, or one of every kind whose souls were ever taken. */
  async #wait(view: AltarView): Promise<void> {
    const who = view.last.length ? view.last.map(t => ({ kind: t.kind, many: t.bodies })) : view.bodies.map(b => ({ kind: b.kind, many: 1 })), slot = (WIDE * 0.94) / Math.max(4, who.length), most = who.length > 6 ? 2 : who.length > 3 ? 3 : 4;
    for (const g of this.#fallen) for (const s of g.shades) s.dispose();
    this.#rest = view.souls >= Math.min(...view.rites.map(r => r.one)) ? 0.92 : 0.42;
    this.#fallen = await Promise.all(who.map(async ({ kind, many }, i) => {
      // A crowd stands in two rows.
      const x = (i - (who.length - 1) / 2) * slot, n = Math.min(most, many), grand = figureOf(kind).grand > 1, behind = who.length > 6 && i % 2 === 0;
      return { kind, slot: x, shades: await Promise.all(Array.from({ length: n }, async (_, k) => { const s = await Shade.of(kind, i * 3 + k); s.size = FAR * (who.length > 6 ? 0.86 : 1) * (1 - k * 0.07); s.x = x + (k - (n - 1) / 2) * slot * (grand ? 0.3 : 0.34); s.y = 0.1 + k * 0.05 + (behind ? 0.74 : 0); s.far = 0.12 + k * 0.2 + (behind ? 0.3 : 0) + (grand ? 0.2 : 0); s.way = s.x > 0 ? -1 : 1; s.dark = 0; return s; })) };
    }));
    // The largest stand farthest from the linen.
    for (const s of this.#fallen.flatMap(g => g.shades).sort((a, b) => b.far - a.far)) this.#door.add(s.root);
  }
  /** Where the name of each kind of the fallen belongs: under its shadows. */
  slots(): readonly Vector3[] { return this.#fallen.map(g => new Vector3(g.slot, FLOOR - 0.02, AT + 0.5)); }
  readonly foot = new Vector3(0, FLOOR - 0.02, AT + 0.5);
  get waiting(): number { return this.#fallen.length; }

  override async open(): Promise<void> {
    const { clock } = this.#stage;
    void super.open();
    for (const [h, wait] of this.#hinges) void h.rise(clock, 950, wait);
    await clock.wait(520);
    void clock.tween(1100, k => { this.#linen.power = this.#rest * k; }, ease.out);
    await this.#gather(1);
  }

  /** The fallen come up out of the dark, one kind after the other, or go back into it. */
  async #gather(to: 0 | 1): Promise<void> {
    const { clock } = this.#stage;
    await Promise.all(this.#fallen.map(async (g, i) => { await clock.wait(i * 70); await clock.tween(620, k => { for (const s of g.shades) { s.dark = to ? k : Math.min(s.dark, 1 - k); s.step = to ? 1 - k : 0; } }); }));
  }

  /** Souls were spent on bodies: the lamp takes them in. */
  async flare(): Promise<void> { const start = this.#linen.power; this.#vfx.sparks(new Vector3(LAMP.x, FLOOR + LAMP.y, AT + 0.3), '#bff3e2', 18, 1); await this.#stage.clock.tween(620, k => { this.#linen.power = start + Math.sin(Math.PI * k) * 0.7; }); }

  hurry(): void { this.#hurried = true; this.#stage.clock.hurry = 22; }
  #play(...cue: Parameters<Synth['play']>): void { if (!this.#hurried) this.#sound.play(...cue); }
  /** The light of the lamp goes over to another rung, and swells on its way. */
  async #turn(to: RungArt, ms: number, swell: number): Promise<void> {
    const from = this.#light, start = this.#linen.power, end = 0.95 + to.rays * 0.35;
    this.#light = to;
    await this.#stage.clock.tween(ms, k => { this.#linen.light(from, to, Math.min(1, k * 1.5)); this.#linen.power = start + (end - start) * k + Math.sin(Math.PI * k) * swell; }, ease.out);
  }

  /** A call: the fallen go into the lamp, its colour says how rare the one is who hears it, a shadow comes near, and then there is a
   *  face. Ten come together, and the linen falls. `rungs` are all there are, the commonest first; `out` is when they step out. */
  async call(came: readonly PersonView[], rungs: readonly string[], out: () => void): Promise<void> {
    const { clock } = this.#stage, rank = (p: PersonView) => rungs.indexOf(p.rarity ?? ''), many = came.length > 1;
    this.#hurried = false;
    // The rarest stands in the middle, and comes last.
    const order = [...came].sort((a, b) => rank(b) - rank(a) || Number(b.shining) - Number(a.shining)), ready = Promise.all(order.map((p, i) => this.#ready(p, i, many)));
    this.#ring = 1; this.#play('toll');
    await clock.wait(260);
    await this.#sink();
    await clock.tween(260, k => { this.#linen.power = this.#linen.power * (1 - k) + 0.16 * k; });
    const comers = (this.#comers = await ready);
    await clock.wait(200);
    const best = Math.max(0, rank(order[0]!)), chaff = rungArtOf(rungs[0] ?? '');
    if (many) {
      await this.#turn(chaff, 300, 0.1);
      const shy = [...comers].reverse(), last = shy.pop()!;
      await Promise.all(shy.map(async (c, i) => { await clock.wait(i * 130); this.#play('step'); await this.#near(c, 520, i % 2 ? 1 : -1); }));
      await this.#climb(rungs, best);
      await this.#near(last, 720, 0);
    } else {
      await this.#climb(rungs, best);
      await this.#near(comers[0]!, best ? 1050 : 800, 0);
    }
    await clock.wait(best > 1 ? 380 : 170);
    for (const c of comers) c.puppet.stand(1);
    if (many) {
      this.#play('tear');
      // The shadows go down with the cloth they are on.
      await clock.tween(660, k => { this.#linen.fallen = k; for (const c of comers) { c.shade.y = c.spot.y - k * k * HIGH * 1.16; c.shade.dark = Math.min(1, (1 - k) * 1.8); } }, ease.in);
      this.#vfx.dust(new Vector3(0, FLOOR + 0.2, AT + 0.3), 9, 1.3);
    } else {
      this.#play('unfold');
      void clock.tween(200, k => { for (const c of comers) c.shade.dark = 1 - k; });
      void clock.tween(780, k => { this.#linen.open = k; }, ease.inOut);
      await clock.wait(360);
    }
    this.#play(best > 2 ? 'crown' : best > 1 ? 'bloom' : best ? 'heal' : 'turn');
    if (!this.#hurried && best) this.#stage.kick(0, 0.5, 0.3 + best * 0.2);
    await clock.wait(many ? 420 : best > 1 ? 480 : 160);
    out();
    for (const [i, c] of [...comers].reverse().entries()) void clock.wait(i * 70).then(() => { c.to.set(...this.#out(comers.indexOf(c), many)); });
    await clock.wait(many ? 1150 : 760);
    for (const c of comers) if (c.person.shining) this.#vfx.smoulder(c.person.id, c.at, '#ffe08a');
    clock.hurry = 1;
  }
  #out(i: number, many: boolean): [number, number, number] { const [x, z] = many ? (this.#looms ? LOOMS : OUT)[i % OUT.length]! : ALONE; return [x, FLOOR + (many && !i && this.#looms ? 0.62 : 0), z]; }
  get #looms(): boolean { const first = this.#comers[0]; return !!first && figureOf(first.person.kind).grand > 1; }

  /** They go into the lamp, all at once, and each leaves a spark. */
  async #sink(): Promise<void> {
    const { clock } = this.#stage, all = this.#fallen.flatMap(g => g.shades), from = all.map(s => ({ x: s.x, y: s.y, size: s.size, dark: s.dark }));
    for (const s of all) s.way = s.x > LAMP.x ? -1 : 1;
    this.#play('sap');
    await Promise.all(all.map(async (s, i) => {
      await clock.wait((i % 7) * 45);
      await clock.tween(620, k => { const f = from[i]!; s.x = f.x + (LAMP.x - f.x) * k; s.y = f.y + (LAMP.y - f.y) * k * k; s.size = f.size * (1 - 0.9 * k); s.far = Math.min(1, s.far + k * 0.1); s.dark = f.dark * (1 - k ** 3); s.step = 1 - k; }, ease.in);
      this.#vfx.sparks(new Vector3(LAMP.x, FLOOR + LAMP.y + 0.1, AT + 0.3), '#bff3e2', 2, 0.7);
    }));
    void this.#stage.clock.tween(160, k => { this.#linen.power = this.#rest + Math.sin(Math.PI * k) * 0.8; });
    await clock.wait(170);
  }

  /** Rung by rung, and nobody knows where it stops. */
  async #climb(rungs: readonly string[], best: number): Promise<void> {
    for (let i = 0; i <= best; i++) { if (i) this.#play('wake', 0.8 + i * 0.3); await this.#turn(rungArtOf(rungs[i]!), i ? 300 + i * 40 : 320, i ? 0.35 + i * 0.16 : 0.12); if (i < best) await this.#stage.clock.wait(90 + i * 60); }
  }

  /** A shadow comes from far behind: small and soft, then large and clear. What is very large crosses the whole linen first. */
  async #near(c: Comer, ms: number, side: -1 | 0 | 1): Promise<void> {
    const { clock } = this.#stage, art = figureOf(c.person.kind), { shade: s, spot } = c, high = art.hover > 0 || art.grand > 1, from = { x: side ? side * WIDE * 0.42 : LAMP.x + 0.1, y: high ? HIGH * 0.8 : LAMP.y * 0.7 };
    if (art.grand > 1 && !side) {
      this.#play('swing', 1.4);
      await clock.tween(760, k => { s.size = spot.size * 2; s.far = 0.75; s.x = -WIDE * 0.9 + WIDE * 1.8 * k; s.y = HIGH * 0.1 + Math.sin(k * 3.1) * 0.5; s.dark = Math.sin(Math.PI * k) * 0.95; }, ease.linear);
      await clock.wait(240); this.#play('stone', 0.7); if (!this.#hurried) this.#stage.kick(0, 0.7, 0.6);
    }
    s.way = 1;
    await clock.tween(ms, k => { s.x = from.x + (spot.x - from.x) * k; s.y = from.y + (spot.y - from.y) * k; s.size = spot.size * (0.16 + 0.84 * k); s.far = 1 - k * 0.94; s.dark = Math.min(1, k * 2.4); s.step = high ? 0 : 1 - k; s.rim = c.person.shining ? k : 0; }, ease.out);
    s.step = 0;
  }

  async #ready(person: PersonView, i: number, many: boolean): Promise<Comer> {
    const kind = armed(person.kind), art = figureOf(kind), cutout = await cut(art.draw(inksOf('warband')), { thick: 10, detail: 1.5, ...(person.shining ? { band: { ink: '#ffd35c', wide: 8 } } : {}) }), e = art.stands ?? extent(cutout), size = Math.min(art.size * (many ? 0.84 : art.grand > 1 ? 1 : 1.12), (many ? 1.5 : 2.7) / (e.right - e.left)), seed = Number(/\d+$/.exec(person.id)?.[0] ?? i);
    const back = many && i >= 5, x = many ? [0, -1.02, 1.02, -2, 2, -0.52, 0.52, -1.52, 1.52, 2.35][i % 10]! : 0, z = AT - (back ? 1.7 : 0.75), y = FLOOR + (back ? 0.62 : 0.1);
    const puppet = new Puppet(cutout, { size, hover: art.hover, sway: art.sway, seed: seed * 1.7, facing: 1, middle: (e.left + e.right) / 2 }, this.#stage.clock), shade = await Shade.of(kind, seed);
    puppet.root.position.set(x, y, z); puppet.stand(0); this.#folk.add(puppet.root);
    shade.dark = 0; shade.update(0, true); this.#door.add(shade.root);
    return { person, puppet, shade, at: new Vector3(x, y, z), to: new Vector3(x, y, z), spot: { x, y: back ? 0.72 : 0.1, size }, warm: 0, goes: false, seed, lit: 0 };
  }

  /** The names of who came may have changed. */
  renamed(people: readonly PersonView[]): void { for (const c of this.#comers) c.person = people.find(p => p.id === c.person.id) ?? c.person; }
  /** Where somebody who came stands now: head and feet. */
  place(who: string): { head: Vector3; foot: Vector3 } | null {
    const c = this.#comers.find(x => x.person.id === who), art = c && figureOf(c.person.kind);
    return c && art ? { head: c.at.clone().setY(c.at.y + Math.min(c.puppet.height, (art.stands?.top ?? 9) * c.spot.size)), foot: c.at.clone().setY(FLOOR).setZ(c.at.z + 0.3) } : null;
  }
  greet(who: string): void { const c = this.#comers.find(x => x.person.id === who); if (c) void c.puppet.pose({ lean: 7, head: -6, arm: 14 }, 170).then(() => c.puppet.pose({}, 420, ease.back)); }

  /** Who came goes to camp, or to the line of those who march, and the linen hangs again with the fallen on it. */
  async dismiss(view: AltarView, marching: ReadonlySet<string>): Promise<void> {
    const { clock } = this.#stage, gone = this.#comers;
    this.#comers = []; this.eager = this.chosen = null;
    for (const c of gone) { this.#vfx.smoulder(c.person.id, null); c.goes = true; }
    this.#leaving.push(...gone);
    gone.forEach((c, i) => void clock.wait(i * 35).then(() => { c.to.set(marching.has(c.person.id) ? 8.6 : -8.6, FLOOR, 3.6); }));
    if (this.#linen.fallen) { await clock.wait(300); this.#play('rustle'); this.#linen.fallen = 0; this.#linen.open = 1; }
    await Promise.all([clock.tween(620, k => { this.#linen.open = 1 - k; }), this.#turn(rungArtOf(view.rungs.at(-1)?.id ?? ''), 620, 0), this.#wait(view)]);
    await clock.tween(240, k => { this.#linen.power = this.#linen.power * (1 - k) + this.#rest * k; });
    await this.#gather(1);
  }
  #leaving: Comer[] = [];

  override update(dt: number, now: number): void {
    super.update(dt, now);
    const calm = this.#stage.clock.calm, flick = calm ? 0 : Math.sin(now * 9.7) * 0.5 + Math.sin(now * 16.3 + 1) * 0.3;
    this.#linen.update(calm ? 0 : now);
    // Once the way is free the light stands behind those who come, and not among them.
    const free = Math.max(this.#linen.open, this.#linen.fallen); this.#glow.position.z = AT + 1.9 - 3.1 * free;
    this.#glow.color.copy(this.#linen.tone); this.#glow.intensity = this.#linen.power * (26 + flick * 2.4) * (1 - 0.35 * free);
    this.#lantern.intensity += ((this.#comers.length && (this.#linen.open > 0.5 || this.#linen.fallen) ? 46 : 0) - this.#lantern.intensity) * Math.min(1, dt * 3 * this.#stage.clock.hurry);
    this.#ring = Math.max(0, this.#ring - dt * 0.42); this.#bell.rotation.z = calm ? 0 : Math.sin(now * 7.2) * 0.5 * this.#ring * this.#ring;
    for (const s of this.#fallen.flatMap(g => g.shades)) s.update(now, calm);
    for (const c of this.#comers) { c.shade.update(now, calm); this.#walk(c, dt, now); c.warm += ((this.eager === c.person.id ? 1 : this.chosen === c.person.id ? 0.6 : 0) - c.warm) * Math.min(1, dt * 11); c.puppet.sheet('glow', c.warm * 0.2 + (c.person.shining ? 0.12 + (calm ? 0 : Math.sin(now * 3.1) * 0.06) : 0)); }
    for (const c of [...this.#leaving]) { this.#walk(c, dt, now); if (Math.abs(c.at.x) > 8.2) { c.puppet.dispose(); c.shade.dispose(); this.#leaving.splice(this.#leaving.indexOf(c), 1); } }
  }
  #walk(c: Comer, dt: number, now: number): void {
    const pace = dt * this.#stage.clock.hurry, d = c.to.clone().sub(c.at), far = Math.hypot(d.x, d.z), calm = this.#stage.clock.calm;
    if (calm || far < 0.02) c.at.copy(c.to); else c.at.addScaledVector(d, Math.min(1, (pace * (2.6 + far * 1.5)) / far));
    const going = !calm && far > 0.12;
    if (going && Math.abs(d.x) > 0.6 && Math.sign(d.x) !== c.puppet.facing) void c.puppet.face(Math.sign(d.x));
    if (!going && !c.goes && c.puppet.facing < 0) void c.puppet.face(1);
    c.puppet.root.position.set(c.at.x, c.at.y + (going ? Math.abs(Math.sin(now * 10 + c.seed)) * 0.12 : 0), c.at.z);
    c.puppet.update(now);
  }

  dispose(): void { this.#linen.dispose(); for (const g of this.#fallen) for (const s of g.shades) s.dispose(); for (const c of [...this.#comers, ...this.#leaving]) { c.puppet.dispose(); c.shade.dispose(); } }
}
/** What must be seen: the gate with its roof while nothing happens; the linen alone during a call; or those who came, before it, with one
 *  who is `grand` from wing to wing. */
export function seenFrom(what: 'gate' | 'call' | 'came' | 'ten', grand = false): Vector3[] {
  const corners = (low: number, near: number, wide: number, high: number, far: number) => [[-low, FLOOR, near], [low, FLOOR, near], [-wide, high, far], [wide, high, far]].map(([x, y, z]) => new Vector3(x, y, z));
  return what === 'call' ? corners(2.9, AT, 2.9, 3.75, AT) : what === 'gate' ? corners(3.7, 0.6, 3.5, 4.8, AT) : what === 'ten' ? corners(4.1, 3.5, 3.2, 3.4, AT) : grand ? corners(2.55, 2.4, 2.55, 3.6, ALONE[1]) : corners(2.2, 2.4, 2.4, 3.2, AT);
}
