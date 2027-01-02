import { attributeArtOf, dressed, figureOf, heldBy, inksOf, keep, paradeGround, pine, ridge } from '#art';
import { chance, ease, Spring } from '#kit';
import type { HeroBrief, LeaderView, LegionView, PersonView, StackView } from '#port';
import { cut, extent, layFlat, Puppet, Reins, Tome, type Cutout, type Stage, type Stand, type Strand, type Vfx } from '#stage';
import { Group, Vector3 } from 'three';

/** The line as it will stand in the fight: the first beside the hero, the others outwards to both sides. */
const LINE = [0, 1, -1, 2, -2, 3, -3, -4] as const, STEP = { x: 1.62, z: 1.12 }, FIRST = { x: 1.25, z: 0.45 }, HERO = { x: -3.9, z: 3.75 };
/** Where commanders stand: between the hero and the line, each behind two places of it. */
const POSTS = [[-0.35, 2.72], [-2.9, 0.95], [2.1, 4.3], [-5.3, -0.75]] as const;
const FLOOR = -0.08, MIDDLE = 0.6;
/** Where the bodies of a stack stand around its place, by how many are drawn, and how wide one may be. */
const ranks: readonly { wide: number; at: readonly (readonly [number, number])[] }[] = [
  { wide: 1, at: [] }, { wide: 1.6, at: [[0, 0.05]] }, { wide: 1.2, at: [[0.26, -0.14], [-0.26, 0.2]] }, { wide: 1.1, at: [[0.28, -0.18], [0.02, 0.24], [-0.36, -0.06]] },
  { wide: 1.04, at: [[0.32, -0.1], [0.14, 0.3], [-0.14, -0.2], [-0.36, 0.2]] }, { wide: 1, at: [[0.36, 0.16], [0.18, -0.22], [0, 0.32], [-0.22, -0.2], [-0.4, 0.2]] },
  { wide: 0.96, at: [[0.44, 0.22], [0.4, -0.2], [0.02, 0.34], [0, -0.12], [-0.42, 0.24], [-0.42, -0.18]] }, { wide: 0.92, at: [[0.44, 0.24], [0.36, -0.14], [0.02, 0.36], [0.02, -0.3], [-0.2, 0.02], [-0.42, 0.28], [-0.44, -0.26]] },
  { wide: 0.9, at: [[0.46, 0.24], [0.42, -0.22], [0.16, 0.02], [0.02, 0.36], [0, -0.32], [-0.24, 0.04], [-0.44, 0.3], [-0.46, -0.26]] },
];
const MOST = ranks.length - 1;
/** How high the eye stands. */
export const PITCH = 0.76;
/** Where those walk who go to camp, and come from. */
const CAMP = new Vector3(-7.9, FLOOR, 5.9);

export const spotOf = (place: number): Vector3 => { const n = LINE[place] ?? 0; return new Vector3(FIRST.x + n * STEP.x, FLOOR, FIRST.z + n * STEP.z); };
export const postOf = (post: number): Vector3 => { const [x, z] = POSTS[post % POSTS.length]!; return new Vector3(x, FLOOR, z); };
export const heroAt = new Vector3(HERO.x, FLOOR, HERO.z);
/** Places from the far end of the line to the near one, as an arrow key walks along it. */
export const along: readonly number[] = LINE.map((n, place) => ({ n, place })).sort((a, b) => a.n - b.n).map(x => x.place);
/** Everything that must be seen: every place with a head over it and a label before it, and the hero. */
export const everything = (): Vector3[] => [...LINE.flatMap((_, i) => { const p = spotOf(i); return [new Vector3(p.x - 0.9, 0, p.z), new Vector3(p.x + 0.9, 0, p.z), new Vector3(p.x, 1.9, p.z), new Vector3(p.x, 0, p.z + 1)]; }), ...POSTS.flatMap(([x, z]) => [new Vector3(x - 0.9, 0, z), new Vector3(x, 0, z + 0.9)]), new Vector3(HERO.x - 1.3, 0, HERO.z), new Vector3(HERO.x, 2.5, HERO.z), new Vector3(HERO.x, 0, HERO.z + 1)];
/** How many figures stand for so many bodies. The label counts; the eye only has to see few or many. */
const crowd = (bodies: number): number => Math.min(MOST, bodies <= 5 ? bodies : bodies < 12 ? 6 : bodies < 25 ? 7 : 8);

interface Body { puppet: Puppet; at: Vector3; to: Vector3; up: Spring; kind: string; /** Turned away: nobody leads it. */ away: boolean; /** Troubled by those nobody leads: it looks around now and then. */ restless: boolean; facing: number; seed: number; /** It folds into the page when it gets there. */ leaving: boolean }
interface Squad { id: string; kind: string; place: number; bodies: Body[]; cutout: Cutout; size: number; middle: number; lift: Spring; warm: number; uneasy: number }

/** The legion on its ground: bodies of every stack, the hero behind them, and a rein to each who must be led. */
export class Parade extends Tome {
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #reins: Reins;
  readonly #squads = new Map<string, Squad>();
  readonly #leaving = new Set<Body>();
  readonly #cords = new Map<string, { held: Spring; strength: Spring; colour: string; beside: number; by: string }>();
  /** Commanders on the ground, by id, and the place each of them has. */
  readonly #leaders = new Map<string, Body>();
  #posts: readonly string[] = [];
  #worn: ReadonlyMap<string, PersonView['worn']> = new Map();
  #hero: Puppet | null = null;
  #view: LegionView | null = null;
  #open = false;
  #seed = 0;
  /** Who is looked at, who is chosen, and who is in hand with the place the hand has on the ground. */
  eager: string | null = null;
  chosen: string | null = null;
  leader: string | null = null;
  hand: { stack: string; bodies: number; at: Vector3 | null } | null = null;
  readonly #folk = new Group();

  constructor(stage: Stage, vfx: Vfx) { super(stage.clock); this.#stage = stage; this.#vfx = vfx; this.#reins = new Reins(FLOOR, PITCH); this.root.add(this.#reins.root, this.#folk); }

  async load(hero: HeroBrief, view: LegionView, people: readonly PersonView[]): Promise<void> {
    this.#worn = new Map(people.map(p => [p.id, p.worn]));
    const d = chance(29), stands: Stand[] = [
      { picture: ridge(d, '#8fa6b8', '#c3d3d6', 250, 1), x: -6, z: -10.2, size: 3.1 }, { picture: ridge(d, '#8fa6b8', '#c3d3d6', 240, 1), x: 6.2, z: -10.15, size: 3 }, { picture: ridge(d, '#5f8a86', '#9fc0a8', 170, 0), x: -1, z: -9.5, size: 3.2 },
      { picture: keep('#4d4a78', '#8d86b4', '#ffd27a'), x: 4.6, z: -8.9, size: 1.5, turn: -0.05 },
      ...([[-11.4, -7.4, 1.9], [-9.8, -8.2, 1.5], [-8.2, -7.6, 1.7], [-6.4, -8.4, 1.2], [8.1, -8.2, 1.4], [9.7, -7.7, 1.7], [11.5, -6.8, 1.9]] as const).map(([x, z, size]): Stand => ({ picture: pine(d, '#1f5552', '#5d9a86'), x, z, size })),
    ];
    const ground = layFlat(await cut(paradeGround(d, LINE.map((_, i) => { const p = spotOf(i); return [p.x - MIDDLE, p.z] as const; }), [HERO.x - MIDDLE, HERO.z], POSTS.map(([x, z]) => [x - MIDDLE, z] as const), Math.atan2(STEP.z, STEP.x)), { thick: 7, margin: 4, detail: 1.1 }), 0, 2.15);
    ground.position.x = MIDDLE;
    ground.position.y = FLOOR - 0.035; this.root.add(ground);
    const kind = heldBy({ kind: hero.species, weapon: null, worn: hero.worn }), art = figureOf(kind), cutout = await cut(dressed(hero.species, hero.worn), { thick: 10, detail: 1.5 }), e = art.stands ?? extent(cutout), size = Math.min(art.size * 1.12, 2.7 / (e.right - e.left));
    this.#hero = new Puppet(cutout, { size, hover: art.hover, sway: art.sway, seed: 2, facing: 1, middle: (e.left + e.right) / 2 }, this.#stage.clock);
    this.#hero.root.position.set(HERO.x, FLOOR, HERO.z); this.#hero.stand(0); this.root.add(this.#hero.root);
    await Promise.all([this.furnish(stands), this.sync(view)]);
  }

  override async open(): Promise<void> {
    void super.open();
    const { clock } = this.#stage;
    void clock.tween(820, k => this.#hero?.stand(k), ease.spring);
    await clock.wait(260);
    this.#open = true;
    [...this.#leaders.values()].forEach((b, i) => void clock.wait(i * 90).then(() => { b.up.target = 1; }));
    [...this.#squads.values()].sort((a, b) => a.place - b.place).forEach((s, i) => s.bodies.forEach((b, j) => void clock.wait(i * 90 + j * 35).then(() => { b.up.target = 1; })));
    await clock.wait(900);
  }

  async #squadOf(s: StackView): Promise<Squad> {
    const art = figureOf(s.kind), cutout = await cut(art.draw(inksOf('warband')), { thick: 10 }), e = art.stands ?? extent(cutout);
    return { id: s.id, kind: s.kind, place: 0, bodies: [], cutout, size: Math.min(art.size * 0.94, ranks[Math.min(MOST, crowd(s.bodies))]!.wide * 1.06 / (e.right - e.left), (1.95 * art.grand) / e.top), middle: (e.left + e.right) / 2, lift: new Spring(0, 140, 15), warm: 0, uneasy: 0 };
  }

  /** The bodies go where the legion says they stand now: from stack to stack, off to camp, or in from it. */
  async sync(view: LegionView): Promise<void> {
    const old = this.#view;
    await this.#command(view, !old);
    const fresh = await Promise.all(view.stacks.map(async s => this.#squads.get(s.id) ?? this.#squadOf(s)));
    this.#view = view;
    // Those who are not needed where they stood are the first to be asked.
    const spare: Body[] = [], ids = new Set(view.stacks.map(s => s.id));
    for (const [id, squad] of this.#squads) if (!ids.has(id)) { spare.push(...squad.bodies); this.#squads.delete(id); }
    view.stacks.forEach((s, place) => { const squad = fresh[place]!, n = crowd(s.bodies); squad.place = place; while (squad.bodies.length > n) spare.push(squad.bodies.pop()!); this.#squads.set(s.id, squad); });
    view.stacks.forEach((s, place) => {
      const squad = fresh[place]!, n = crowd(s.bodies), at = spotOf(place);
      // A new stack of the same kind steps out of the one it was taken from.
      const kin = [...this.#squads.values()].find(q => q !== squad && q.kind === s.kind && q.bodies.length), from = kin ? spotOf(kin.place) : old ? CAMP : at;
      while (squad.bodies.length < n) {
        const i = spare.findIndex(b => b.kind === s.kind), body = i >= 0 ? spare.splice(i, 1)[0]! : this.#body(squad, from);
        squad.bodies.push(body);
      }
      const spots = ranks[Math.min(MOST, n)]!.at;
      squad.bodies.forEach((b, i) => { const [x, z] = spots[i]!; b.to.set(at.x + x * 0.94, FLOOR, at.z + z * 0.94); });
    });
    for (const b of spare) {
      const kin = [...this.#squads.values()].find(q => q.kind === b.kind);
      b.leaving = true; b.to.copy(kin ? spotOf(kin.place) : CAMP); this.#leaving.add(b);
    }
    this.look(view);
  }
  /** Who commands beside the hero, each in the place they had. */
  posts(): readonly string[] { return this.#posts; }
  async #command(view: LegionView, fresh: boolean): Promise<void> {
    const now = view.leaders.filter(l => l.marches && l.most !== null), posts = Array.from({ length: Math.max(view.commanders, now.length) }, (_, i) => (now.some(l => l.id === this.#posts[i]) ? this.#posts[i]! : ''));
    // Somebody new takes the free place nearest to those they lead, so that cords do not cross the whole ground.
    for (const l of now) if (!posts.includes(l.id)) {
      const own = view.stacks.flatMap((s, i) => (l.leads.includes(s.id) ? [spotOf(i)] : [])), far = (i: number) => own.reduce((n, p) => n + postOf(i).distanceTo(p), 0);
      posts[posts.flatMap((id, i) => (id ? [] : [i])).sort((a, b) => far(a) - far(b) || a - b)[0]!] = l.id;
    }
    this.#posts = posts;
    for (const [id, b] of this.#leaders) if (!posts.includes(id)) { b.leaving = true; b.to.copy(CAMP); this.#leaving.add(b); this.#leaders.delete(id); }
    await Promise.all(now.filter(l => !this.#leaders.has(l.id)).map(async l => { const b = await this.#leader(l, fresh ? postOf(posts.indexOf(l.id)) : CAMP); b.to.copy(postOf(posts.indexOf(l.id))); this.#leaders.set(l.id, b); }));
  }
  async #leader(l: LeaderView, from: Vector3): Promise<Body> {
    const worn = this.#worn.get(l.id) ?? null, art = figureOf(heldBy({ kind: l.kind, weapon: null, worn })), cutout = await cut(dressed(l.kind, worn ?? {}), { thick: 10, detail: 1.4 }), e = art.stands ?? extent(cutout), size = Math.min(art.size * 1.02, 1.95 / (e.right - e.left)), seed = this.#seed++;
    const puppet = new Puppet(cutout, { size, middle: (e.left + e.right) / 2, hover: art.hover * 0.6, sway: art.sway, seed: seed * 1.9, facing: 1 }, this.#stage.clock);
    puppet.stand(0); this.#folk.add(puppet.root);
    const up = new Spring(0, 105, 11.5); if (this.#open) up.target = 1;
    return { puppet, at: from.clone(), to: from.clone(), up, kind: l.kind, away: false, restless: false, facing: 1, seed, leaving: false };
  }

  #body(squad: Squad, from: Vector3): Body {
    const art = figureOf(squad.kind), seed = this.#seed++, puppet = new Puppet(squad.cutout, { size: squad.size, middle: squad.middle, hover: art.hover * 0.6, sway: art.sway, seed: seed * 2.7, facing: 1 }, this.#stage.clock);
    puppet.stand(0); this.#folk.add(puppet.root);
    const at = from.clone().add(new Vector3((chance(seed + 1)() - 0.5) * 0.7, 0, (chance(seed + 5)() - 0.5) * 0.5)), up = new Spring(0, 105, 11.5);
    if (this.#open) up.target = 1;
    return { puppet, at, to: at.clone(), up, kind: squad.kind, away: false, restless: false, facing: 1, seed, leaving: false };
  }

  /** Who turns away and which rein is slack, in the legion as it is or as it would be. */
  look(view: LegionView): void {
    for (const s of view.stacks) {
      const squad = this.#squads.get(s.id);
      if (!squad) continue;
      // At least one shows it, and at least one still follows when somebody is led.
      squad.uneasy = s.control < 100 && !s.short ? Math.min(1, (100 - s.control) / 12) : 0; for (const b of squad.bodies) b.restless = squad.uneasy > 0;
      const n = squad.bodies.length, unled = s.short ? Math.max(1, Math.min(n - (s.short < s.bodies && n > 1 ? 1 : 0), Math.round((s.short / s.bodies) * n))) : 0;
      squad.bodies.forEach((b, i) => { const away = i >= n - unled; if (away !== b.away) { b.away = away; void b.puppet.pose(away ? { lean: 6, head: 13, arm: 8, tail: -6 } : {}, 320, ease.back); } });
    }
    const want = new Map<string, { held: number; colour: string; beside: number; by: string }>(), by = (id: string) => view.leaders.find(l => l.leads.includes(id))?.id ?? '';
    for (const s of view.stacks) {
      // A commander's own hang on a plain cord, even where nothing has to be led.
      if (!s.led && !s.short) { const who = by(s.id), post = this.#posts.indexOf(who); if (post >= 0) want.set(`${s.id} plain`, { held: 1, colour: '#b9a06a', beside: 0, by: who }); continue; }
      const out = new Set(s.lacks.map(a => a.id));
      s.asks.forEach((a, i) => want.set(`${s.id} ${a.id}`, { held: !s.short ? 1 : out.has(a.id) ? (s.led ? 0.42 : 0) : s.led ? 0.86 : 0.3, colour: attributeArtOf(a.id).ink, beside: i - (s.asks.length - 1) / 2, by: by(s.id) }));
    }
    for (const [key, w] of want) { const c = this.#cords.get(key) ?? { held: new Spring(w.held, 70, 9), strength: new Spring(0, 90, 16), colour: w.colour, beside: w.beside, by: w.by }; c.by = w.by; c.held.target = w.held; c.beside = w.beside; c.strength.target = 1; this.#cords.set(key, c); }
    for (const [key, c] of this.#cords) if (!want.has(key)) c.strength.target = 0;
  }

  /** Whoever leads now turns to those they got. */
  nod(who: string): void { const p = this.#leaders.get(who)?.puppet ?? this.#hero; void p?.pose({ lean: -5, arm: -16, head: -4 }, 150).then(() => p?.pose({}, 420, ease.back)); }
  /** The hero gathers the reins: something was ordered. */
  order(): void { void this.#hero?.pose({ lean: -6, arm: -18, head: -4, cape: 10 }, 150).then(() => this.#hero?.pose({}, 420, ease.back)); }
  dust(place: number): void { this.#vfx.dust(spotOf(place).setY(0.1), 4, 0.9); }

  override update(dt: number, now: number): void {
    super.update(dt, now);
    const calm = this.#stage.clock.calm, h = this.hand;
    this.#hero?.update(now); this.#hero?.sheet('glow', this.leader === 'hero' ? 0.16 : 0);
    for (const [id, b] of this.#leaders) this.#walk(b, dt, now, b.to, 0, this.leader === id ? 0.16 : 0);
    for (const s of this.#squads.values()) {
      const held = h?.stack === s.id, carried = held && h.at ? h.at : null, whole = held && h.bodies >= (this.#view?.stacks.find(x => x.id === s.id)?.bodies ?? 0), n = whole ? s.bodies.length : held ? Math.max(1, Math.min(s.bodies.length - 1, crowd(h.bodies))) : 0;
      s.lift.target = held ? 1 : 0; const lift = calm ? s.lift.target : s.lift.step(dt);
      s.warm += ((this.eager === s.id || held ? 1 : this.chosen === s.id ? 0.55 : 0) - s.warm) * Math.min(1, dt * 12);
      // Those in hand are the last of the stack, so that those who obey stay.
      s.bodies.forEach((b, i) => { const up = i >= s.bodies.length - n; this.#walk(b, dt, now, up && carried ? { x: carried.x + (b.to.x - spotOf(s.place).x) * 0.8, z: carried.z + (b.to.z - spotOf(s.place).z) * 0.8 } : b.to, up ? Math.max(0, lift) * 0.34 : 0, s.warm * 0.17); });
    }
    for (const b of this.#leaving) { this.#walk(b, dt, now, b.to, 0, 0); if (Math.hypot(b.at.x - b.to.x, b.at.z - b.to.z) < 0.25) b.up.target = 0; if (b.up.target === 0 && (calm || b.up.value < 0.05)) { b.puppet.dispose(); this.#leaving.delete(b); } }
    this.#tie(dt);
    this.#reins.update(dt, now);
  }

  /** One step of one body: it walks with small hops, looks where it goes, and then to the front, or away from it. */
  #walk(b: Body, dt: number, now: number, to: { x: number; z: number }, lift: number, glow: number): void {
    const dx = to.x - b.at.x, dz = to.z - b.at.z, far = Math.hypot(dx, dz), calm = this.#stage.clock.calm, pace = Math.min(far, dt * (3.4 + far * 2.2));
    if (calm || far < 0.01) { b.at.x = to.x; b.at.z = to.z; } else { b.at.x += (dx / far) * pace; b.at.z += (dz / far) * pace; }
    const going = !calm && far > 0.14, want = going && Math.abs(dx) > 0.05 ? Math.sign(dx) : (b.away && !lift) || (b.restless && !calm && (now * 0.22 + b.seed * 0.37) % 1 < 0.09) ? -1 : 1;
    if (want !== b.facing) { b.facing = want; void b.puppet.face(want); }
    if (calm) b.up.value = b.up.target;
    b.puppet.stand(Math.max(0, b.up.step(dt)));
    b.puppet.root.position.set(b.at.x, FLOOR + lift + (going ? Math.abs(Math.sin(now * 11 + b.seed)) * 0.13 : 0), b.at.z);
    b.puppet.sheet('glow', glow); b.puppet.update(now);
  }

  #tie(dt: number): void {
    const calm = this.#stage.clock.calm, tied: Strand[] = [], fist = new Vector3(HERO.x + 0.62, FLOOR + 1.12, HERO.z + 0.16), fistOf = (id: string) => { const b = this.#leaders.get(id); return b ? new Vector3(b.at.x + 0.42, FLOOR + 0.9, b.at.z + 0.14) : fist; };
    for (const [key, c] of this.#cords) {
      const squad = this.#squads.get(key.split(' ')[0]!);
      if (calm) { c.held.value = c.held.target; c.strength.value = c.strength.target; }
      const strength = Math.max(0, c.strength.step(dt)), held = Math.max(0, Math.min(1.02, c.held.step(dt)));
      if (!squad || (strength < 0.02 && !c.strength.target)) { this.#cords.delete(key); continue; }
      const lead = squad.bodies[0]?.at ?? spotOf(squad.place);
      tied.push({ from: fistOf(c.by), to: new Vector3(lead.x - 0.1, FLOOR + 0.78 + Math.max(0, squad.lift.value) * 0.34, lead.z + 0.12), held: Math.min(1, held), colour: c.colour, strength: this.#open ? strength : 0, beside: c.beside, lit: squad.warm, unrest: calm ? 0 : squad.uneasy });
    }
    this.#reins.set(tied);
  }

  dispose(): void { this.#reins.dispose(); this.#hero?.dispose(); for (const s of this.#squads.values()) for (const b of s.bodies) b.puppet.dispose(); for (const b of this.#leaving) b.puppet.dispose(); for (const b of this.#leaders.values()) b.puppet.dispose(); }
}
