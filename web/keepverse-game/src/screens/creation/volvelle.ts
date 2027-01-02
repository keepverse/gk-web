import { armed, figureOf, groundOf, homeOf, inksOf, landSheet, ridge, cloud, keep, moon, pine, WHEEL, wheelEdge, wheelHub, wheelRim, type PoseName } from '#art';
import { chance, ease, Spring } from '#kit';
import type { ContentId } from '#port';
import { assemble, atlas, cut, extent, Hinge, layFlat, paper, Puppet, SCALE, sketch, Tome, type Stage, type Stand } from '#stage';
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, PointLight, Vector3 } from 'three';

const TAU = Math.PI * 2, FLOOR = 0.16, MIDDLE = -1.2, SIZE = 2.9, LAND = WHEEL.land * SCALE * SIZE;
/** How far from the hub the chosen one stands, and those at the back: two rows, so that every head is seen between two others. */
const NEAR = 4.3, BACK = [5.25, 4.15] as const;
/** How large the chosen one is, and the crowd behind it. */
const TALL = 1.66, FAR = 0.74;
/** The slice at the front lies at least this wide open, in radians. */
const OPEN = 1.74;
/** The most room a figure may fill at size 1, in world units. */
const ROOM = { wide: 2.4, tall: 2.66 } as const;
/** Where the stack stands around its hero, in the order in which bodies step in. */
const ranks = [[-1.16, -0.2], [1.24, -0.34], [-1.62, -0.84], [1.72, -0.98], [-1.06, -1.5], [1.16, -1.6]] as const;

/** One people on its land. `up` is how far it stands, `out` how far its land has popped up, `warm` how much it is looked at. */
interface Party { id: ContentId; group: Group; spin: Group; hero: Puppet | null; held: ContentId | null | undefined; /** From its feet to the top of its head, at the size it has. */ tall: number; props: Hinge[]; up: Spring; out: Spring; warm: number }
const springy = () => new Spring(0, 105, 11.5);

/** All lands in one sheet of slices that open and fold like a fan. Each is seen through its slice, so no drawing is ever stretched. */
class Lands {
  readonly mesh: Mesh<BufferGeometry>;
  static readonly #steps = 14;
  readonly #half: number;
  readonly #places: ReturnType<typeof atlas>['places'];
  constructor(sheets: readonly HTMLCanvasElement[], half: number) {
    const { map, places } = atlas(sheets), n = sheets.length, columns = Lands.#steps + 1, index: number[] = [], geometry = new BufferGeometry();
    for (let i = 0; i < n; i++) for (let k = 0; k < Lands.#steps; k++) { const v = (i * columns + k) * 2; index.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); }
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(n * columns * 2 * size), size));
    geometry.setIndex(index);
    const normal = geometry.getAttribute('normal');
    for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 0, 1);
    this.#half = half; this.#places = places;
    this.mesh = new Mesh(geometry, paper({ map, tile: 0.8 }));
    this.mesh.rotation.x = -Math.PI / 2; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  /** Lays land `i` from angle `a` to `b`, with its middle at `middle`. */
  lay(i: number, a: number, b: number, middle: number): void {
    const at = this.mesh.geometry.getAttribute('position') as BufferAttribute, uv = this.mesh.geometry.getAttribute('uv') as BufferAttribute, p = this.#places[i]!;
    for (let k = 0; k <= Lands.#steps; k++) {
      const angle = a + ((b - a) * k) / Lands.#steps;
      [LAND * 0.2, LAND].forEach((r, n) => {
        const v = (i * (Lands.#steps + 1) + k) * 2 + n;
        at.setXYZ(v, Math.sin(angle) * r, -Math.cos(angle) * r, 0);
        uv.setXY(v, p.x + (0.5 + (Math.sin(angle - middle) * r) / LAND / this.#half / 2) * p.w, p.y + (1 - (Math.cos(angle - middle) * r) / LAND) * p.h);
      });
    }
    at.needsUpdate = uv.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); }
}

async function print(picture: string, detail: number): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(picture)}`;
  await image.decode();
  const c = sketch(Math.round(image.width * detail), Math.round(image.height * detail));
  c.drawImage(image, 0, 0, c.canvas.width, c.canvas.height);
  return c.canvas;
}

/** A wheel in the page: each people on its own slice of land. The chosen one turns to the front, where its land opens and its stack falls in. */
export class Volvelle extends Tome {
  readonly #stage: Stage;
  readonly #parties: Party[] = [];
  readonly #rim = new Group();
  readonly #edges: Group[] = [];
  /** In steps: which of the peoples is at the front, and everything between two of them. */
  readonly #turn = new Spring(0, 46, 10.5);
  readonly #light = new PointLight('#ffffff', 0, 9, 1.5);
  readonly #dusk = new Color('#57457a');
  /** The stack that marches along. */
  readonly #march = new Group();
  #stack: ContentId = '';
  #bodies: { puppet: Puppet; in: Spring }[] = [];
  /** How many of them are called, and how many have been told so far. */
  #called = 0;
  #told = 0;
  #ready = false;
  #lands: Lands | null = null;
  #laid = NaN;
  #weapon: ContentId | null = null;
  /** How far apart the peoples may stand, 1 is the whole wheel. */
  spread = 0.93;
  /** Who is looked at, to step out of the dusk. */
  eager: ContentId | null = null;
  #front = 0;
  #busy = 0;
  #standing = false;
  /** The finished hero, larger than before. */
  #grown = 0;
  #alone = 0;
  #last = false;

  constructor(stage: Stage) { super(stage.clock); this.#stage = stage; }

  /** Lays the wheel with the chosen one and the stack on it. The others follow one by one. */
  async load(peoples: readonly ContentId[], chosen: ContentId, weapon: ContentId | null, stack: ContentId, bodies: number): Promise<void> {
    const d = chance(61), half = Math.sin(Math.min(Math.PI, this.#first(peoples.length)) / 2);
    this.#weapon = weapon; this.#called = this.#told = bodies;
    for (const id of peoples) {
      const group = new Group(), spin = new Group();
      group.add(spin); this.root.add(group);
      this.#parties.push({ id, group, spin, hero: null, held: undefined, tall: 2.2, props: [], up: springy(), out: springy(), warm: 0 });
    }
    this.choose(chosen); this.#turn.value = this.#turn.target;
    const [sheets, rim, hub, edge] = await Promise.all([Promise.all(peoples.map(id => print(landSheet(d, homeOf(id), WHEEL.land * half), 1.15))), ...[wheelRim(), wheelHub(), wheelEdge()].map(p => cut(p, { thick: 16, margin: 3, detail: 1.1 }))]);
    const lands = (this.#lands = new Lands(sheets, half));
    lands.mesh.position.y = FLOOR;
    this.#rim.add(layFlat(rim!, 0, SIZE)); this.#rim.position.y = FLOOR - 0.06;
    const middle = layFlat(hub!, 0, SIZE); middle.position.y = FLOOR;
    const wheel = new Group(); wheel.position.z = MIDDLE; wheel.add(lands.mesh, this.#rim, middle);
    for (const _ of peoples) { const g = new Group(), e = layFlat(edge!, FLOOR - 0.06, SIZE); e.position.z = LAND; g.add(e); wheel.add(g); this.#edges.push(g); }
    this.root.add(wheel, this.#march);
    this.#light.position.set(0, 2.2, MIDDLE + NEAR + 1.5); this.root.add(this.#light);
    await Promise.all([this.#land(), ...this.#parties.map(p => this.#grow(p, chance(peoples.indexOf(p.id) + 5))), this.#dress(this.#chosen), this.muster(stack)]);
    this.update(0, 0);
  }

  /** What stands on a land. It lies flat until the land is at the front. */
  async #grow(party: Party, d: () => number): Promise<void> {
    await Promise.all(homeOf(party.id).grounds.flatMap((id, g) => groundOf(id).props.slice(0, 2).map(async (prop, n) => {
      for (const [x, z] of ([[[2.3, -1.5]], [[-1.6, 0.5], [1.7, 0.45]]] as const)[n]!) {
        if (g && (x > 0) === (n > 0)) continue;
        const { group: piece } = assemble(await cut(prop.draw(d), { margin: prop.margin ?? 6, thick: 8, paper: groundOf(id).paper ?? '#fdf6e4' }), { glow: prop.glow ?? 0 });
        const hinge = new Hinge(piece, -0.14);
        piece.scale.setScalar(prop.size * 0.54); hinge.root.position.set(x + (g ? 0.45 : 0), 0, z + (g ? 0.35 : 0)); party.group.add(hinge.root); party.props.push(hinge);
      }
    })));
  }

  /** The far land, standing at the back of the book. */
  async #land(): Promise<void> {
    const d = chance(17), stands: Stand[] = [
      { picture: moon(), x: -6.8, z: -10.5, y: 5.6, size: 1.7, hang: true, glow: 0.7 }, { picture: cloud(d), x: 3.4, z: -10.2, y: 6.2, size: 1.5, hang: true }, { picture: cloud(d), x: -2.6, z: -10, y: 7, size: 1.1, hang: true },
      { picture: ridge(d, '#b98aa6', '#e3b7b8', 270, 1), x: -4.6, z: -10.2, size: 3.3 }, { picture: ridge(d, '#b98aa6', '#e3b7b8', 250, 1), x: 7.2, z: -10.15, size: 3.1 }, { picture: ridge(d, '#6f6a9f', '#a59bc6', 220, 1), x: 2, z: -9.7, size: 3.2 },
      { picture: keep('#433d70', '#8079ad', '#ffd27a'), x: 5.4, z: -9.3, size: 1.9, turn: -0.06 }, { picture: ridge(d, '#2f7472', '#72ac98', 150, 0), x: -5.6, z: -8.9, size: 2.7 }, { picture: ridge(d, '#2f7472', '#72ac98', 150, 0), x: 6, z: -8.95, size: 2.8 },
    ];
    for (const [x, z, size] of [[-9.4, -8.2, 1.7], [-7.6, -8.5, 1.4], [-5.9, -8.3, 1.2], [8.2, -8.4, 1.4], [9.8, -8.1, 1.7], [11.3, -7.4, 1.8]] as const) stands.push({ picture: pine(d, '#1f5552', '#5d9a86'), x, z, size });
    await this.furnish(stands);
  }

  // ---- where everyone is
  #first(of: number): number { return Math.max(TAU / of, OPEN); }
  /** How many steps people `i` is from the front, to the right or to the left, the short way. */
  #steps(i: number): number { const n = this.#parties.length, s = i - this.#turn.value; return s - n * Math.round(s / n); }
  /** The angle that many steps from the front: the first step is wide, the others stand evenly across the back. */
  #angle(steps: number): number {
    const n = this.#parties.length, half = n / 2, u = Math.abs(steps), first = this.#first(n);
    if (u > half) return Math.sign(steps) * TAU + this.#angle(steps - Math.sign(steps) * n);
    return Math.sign(steps) * (u <= 1 ? first * u : Math.PI - Math.asin(((half - u) / (half - 1)) * Math.sin(first)));
  }
  get #chosen(): Party { return this.#parties[this.#front]!; }
  /** Who is nearest to the front now. */
  get front(): ContentId { let at = 0; this.#parties.forEach((_, i) => { if (Math.abs(this.#steps(i)) < Math.abs(this.#steps(at))) at = i; }); return this.#parties[at]!.id; }

  // ---- figures
  async #dress(party: Party): Promise<void> {
    const weapon = this.#weapon, kind = armed(party.id, weapon), art = figureOf(kind), cutout = await cut(art.draw(inksOf('warband')), { thick: 10 });
    if (party.held === weapon || weapon !== this.#weapon) return;
    const e = art.stands ?? extent(cutout), size = Math.min(art.size, ROOM.wide / (e.right - e.left), (ROOM.tall * art.grand) / (e.top + art.hover * 0.5));
    const old = party.hero, next = new Puppet(cutout, { size, hover: art.hover, sway: art.sway, seed: 4, facing: 1, middle: (e.left + e.right) / 2 }, this.#stage.clock);
    party.held = weapon; party.tall = e.top * size + art.hover;
    next.root.userData.ground = 0; next.stand(0);
    const swap = () => { old?.dispose(); party.spin.add(next.root); party.hero = next; };
    if (!old) { swap(); if (this.#standing && !this.#last && !this.#alone) party.up.target = 1; return; }
    // The figure turns like a card on its stand, and comes round with the other weapon.
    await this.#stage.clock.tween(130, k => { party.spin.rotation.y = (k * Math.PI) / 2; }, ease.in);
    swap();
    await this.#stage.clock.tween(300, k => { party.spin.rotation.y = (-(1 - k) * Math.PI) / 2; }, ease.back);
  }
  /** Everyone not yet dressed for the weapon, the nearest to the front first. */
  async #others(): Promise<void> {
    const turn = ++this.#busy, far = (p: Party) => Math.abs(this.#steps(this.#parties.indexOf(p)));
    for (;;) {
      const next = this.#parties.filter(p => p.held !== this.#weapon).sort((a, b) => far(a) - far(b))[0];
      if (!next || turn !== this.#busy) return;
      const done = this.#dress(next);
      // The first time they stand up one after the other; later all turn at once, each as soon as it is cut.
      if (next.hero) await this.#stage.clock.wait(40); else await done;
    }
  }

  /** Brings one people to the front, the short way round. */
  choose(id: ContentId): void {
    const i = this.#parties.findIndex(p => p.id === id), n = this.#parties.length;
    if (i < 0) return;
    this.#front = i;
    this.#turn.target = i + n * Math.round((this.#turn.target - i) / n);
    if (this.#stage.clock.calm) this.#turn.value = this.#turn.target;
  }
  /** One people came to the front by hand; the wheel rests where the hand has it. */
  turned(id: ContentId): void { this.#front = this.#parties.findIndex(p => p.id === id); }
  /** Turns the wheel by hand, so many steps. */
  spin(steps: number): void { this.#turn.target += steps; this.#turn.value = this.#turn.target; this.#turn.speed = 0; }

  async arm(weapon: ContentId | null): Promise<void> { this.#weapon = weapon; await this.#dress(this.#chosen); await this.#others(); }

  /** Another stack falls in, when the one before has lain down. */
  async muster(kind: ContentId): Promise<void> {
    if (kind === this.#stack) return;
    this.#stack = kind; this.#ready = false;
    const art = figureOf(kind), cutout = await cut(art.draw(inksOf('warband')), { thick: 10 });
    if (this.#standing) await this.#stage.clock.wait(190);
    if (kind !== this.#stack || this.#ready) return;
    for (const b of this.#bodies) b.puppet.dispose();
    this.#bodies = ranks.map((_, i) => {
      const puppet = new Puppet(cutout, { size: art.size * 0.64, hover: art.hover, sway: art.sway, seed: i * 2.9, facing: 1 }, this.#stage.clock);
      puppet.root.userData.ground = 0; puppet.stand(0); this.#march.add(puppet.root);
      return { puppet, in: springy() };
    });
    this.#ready = true;
  }
  /** So many march along now: they step in, or step out, one after the other. */
  async headcount(count: number): Promise<void> {
    const going = this.#told !== this.#called;
    this.#called = Math.min(ranks.length, count);
    if (going) return;
    while (this.#told !== this.#called) { this.#told += Math.sign(this.#called - this.#told); await this.#stage.clock.wait(130); }
  }

  /** The hero, or the stack, shows what a point means. */
  async perform(who: 'hero' | 'troop', pose: PoseName): Promise<void> {
    const p = this.#chosen, { clock } = this.#stage, art = figureOf(who === 'hero' ? armed(p.id, p.held) : this.#stack), to = art.poses[pose] ?? art.poses.strike ?? {};
    await Promise.all((who === 'hero' ? [p.hero] : this.#bodies.slice(0, this.#told).map(b => b.puppet)).map(async (b, i) => {
      await clock.wait(i * 55);
      await b?.pose(art.poses.ready ?? {}, 110);
      await b?.pose(to, 120, ease.in);
      await clock.wait(150);
      await b?.pose({}, 380, ease.back);
    }));
  }

  /** Where the chosen hero, its stack and the others are. */
  chest(who: 'hero' | 'troop' = 'hero'): Vector3 { const g = this.#chosen.group; return g.position.clone().add(who === 'hero' ? new Vector3(0, 1.5 * g.scale.y, 0.4) : new Vector3(-1.05 * g.scale.x, 0.9 * g.scale.y, -0.4)); }
  /** Just above the head of the hero, or of its stack. */
  crown(who: 'hero' | 'troop'): Vector3 { const g = this.#chosen.group; return g.position.clone().add(who === 'hero' ? new Vector3(0, 2.75 * g.scale.y, 0) : new Vector3(-1.05 * g.scale.x, 1.7 * g.scale.y, -0.6)); }
  feet(id: ContentId): Vector3 | null { const g = this.#parties.find(p => p.id === id)?.group; return g ? g.position.clone() : null; }
  /** The top of the head of one of them, whether it stands yet or not. */
  head(id: ContentId): Vector3 | null { const p = this.#parties.find(q => q.id === id); return p ? p.group.position.clone().add(new Vector3(0, p.tall * p.group.scale.y, 0)) : null; }
  /** Where the front of the wheel is, for a camera that must keep it in view. */
  static readonly stand = new Vector3(0, FLOOR, MIDDLE + NEAR + 0.5);

  async rise(): Promise<void> {
    void this.open();
    await this.#stage.clock.wait(330);
    this.#standing = true;
    this.#chosen.up.target = 1;
    await this.#stage.clock.wait(260);
    await this.#others();
  }

  /** The ending: everyone else lies down, the page glows, and the hero stands up out of it. */
  async finish(onRise: () => void): Promise<void> {
    const { clock } = this.#stage, p = this.#chosen;
    this.#last = true;
    for (const q of this.#parties) q.up.target = 0;
    await clock.wait(330);
    void clock.tween(900, k => { this.#alone = k; }, ease.out);
    await clock.wait(190);
    onRise();
    void p.hero?.pose(figureOf(armed(p.id, p.held)).poses.ready ?? {}, 10);
    void clock.tween(900, k => { this.#grown = k; }, ease.out);
    p.up.target = 1;
    await clock.wait(330);
    void p.hero?.pose({}, 520, ease.back);
    this.#last = false;
    await clock.wait(570);
  }

  override update(dt: number, now: number): void {
    super.update(dt, now);
    const calm = this.#stage.clock.calm, turn = this.#turn.step(dt), hurry = Math.abs(this.#turn.speed), n = this.#parties.length, few = Math.min(1, 3 / Math.max(1, n)), small = FAR + (1.14 - FAR) * few ** 2;
    const follow = (s: Spring) => { if (calm) s.value = s.target; return Math.max(0, s.step(dt)); };
    if (this.#lands && turn !== this.#laid) {
      this.#laid = turn;
      this.#rim.rotation.y = (-turn * TAU) / n;
      for (let i = 0; i < n; i++) { const s = this.#steps(i); this.#lands.lay(i, this.#angle(s - 0.5), this.#angle(s + 0.5), this.#angle(s)); this.#edges[i]!.rotation.y = this.#angle(s + 0.5); }
    }
    this.#parties.forEach((p, i) => {
      const s = this.#steps(i), a = this.#angle(s), near = (Math.cos(a) + 1) / 2, chosen = i === this.#front, size = small + near ** 3 * (TALL - small) + (chosen ? this.#grown * 0.34 : 0);
      p.warm += ((this.eager === p.id ? 1 : 0) - p.warm) * Math.min(1, dt * 12);
      p.group.position.set(Math.sin(a) * NEAR * this.spread, FLOOR, MIDDLE + Math.cos(a) * (Math.cos(a) > 0 ? NEAR : BACK[i % 2]!) * (1 - (chosen ? this.#grown * 0.12 : 0)));
      p.group.scale.setScalar(size * (1 + p.warm * 0.2));
      p.group.rotation.z = Math.sin(now * 20 + i) * Math.min(0.02, hurry * 0.006);
      p.out.target = chosen && this.#standing && !this.#last && Math.abs(s) < 0.4 ? 1 : 0;
      const out = follow(p.out), up = follow(p.up);
      for (const h of p.props) h.stand(out);
      const b = p.hero;
      if (b) { b.stand(up); b.tint(this.#dusk); b.sheet('flash', Math.max(0, (1 - near) * 0.34 * (1 - p.warm))); b.sheet('glow', p.warm * 0.12); b.update(now); }
    });
    if (this.#parties.length) {
      const g = this.#chosen.group;
      this.#march.position.set(0, FLOOR, MIDDLE + NEAR); this.#march.scale.setScalar(Math.min(TALL, g.scale.y));
      this.#bodies.forEach(({ puppet, in: here }, i) => {
        here.target = this.#standing && !this.#last && this.#ready && i < this.#told ? 1 : 0;
        // Whoever is called comes in from the side with a hop, and leaves the same way.
        const k = follow(here), [x, z] = ranks[i]!, away = 1 - Math.min(1, k);
        puppet.root.position.set(x + Math.sign(x) * away * 1.1, Math.sin(away * Math.PI) * 0.35, z);
        puppet.stand(k); puppet.update(now);
      });
    }
    const colour = homeOf(this.#chosen?.id ?? '').pale;
    this.#light.color.lerp(new Color(colour), Math.min(1, dt * 4));
    this.#light.intensity = 6 + this.#alone * 7 + Math.sin(now * 7) * 0.5;
  }

  dispose(): void { this.#busy++; this.#lands?.dispose(); for (const p of this.#parties) p.hero?.dispose(); for (const b of this.#bodies) b.puppet.dispose(); }
}
