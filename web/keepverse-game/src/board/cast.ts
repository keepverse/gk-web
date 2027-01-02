import { figureOf, packPlace, packStrap, statusArtOf, type FigureArt, type PoseName } from '#art';
import { chance, ease, type Clock, type Theme } from '#kit';
import type { StatusView } from '#port';
import { assemble, cut, extent, hexShape, Puppet, SCALE, sketch, STEP, type Cutout, type Stage, type Vfx } from '#stage';
import { CanvasTexture, Color, Group, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type IUniform, type Material } from 'three';
import { bodyOf, pictureOfBody } from './body.ts';
import type { Figured, FigureLayer, Guise, Spot } from './layers.ts';
import { Stamp } from './stamp.ts';
import { veil } from './veil.ts';

/** The room one actor may take, in world units; a hex is 1.73 wide and the next row stands 1.5 behind. Nobody reaches
 *  into the hex beside it, and nobody hides more than the feet of whoever stands behind: see `PITCH`. */
const ROOM = { hero: { wide: 1.62, tall: 1.68 }, commander: { wide: 1.62, tall: 1.68 }, elite: { wide: 1.62, tall: 1.68 }, troop: { wide: 1.5, tall: 1.5 } } as const;
/** Head and weapon tell who it is, so a figure is drawn larger than its room and stands in the page up to its knees, at most
 *  this share of it. */
const SUNK = 0.27;
/** How far figures lean back, to face a camera that looks down on the field. */
const LEAN = 0.62;
/** The edge around everyone, in the colour of its side. */
const EDGE = { warband: '#2fe0b8', enemy: '#ff3f5f' } as const;

const DEEP = { warband: '#15806f', enemy: '#a3213f' } as const;
/** A stack is one figure with its fellows close behind it, like cards in a hand, in the colour of their side: whoever they
 *  are is told by the first. More than three are only counted; the label says how many. */
const files: readonly (readonly [number, number])[] = [[-0.09, 0.3], [0.06, 0.13], [0.21, -0.04]];

/** Somebody who is there and seen. */
export const inTheFlesh = (a: Figured, theme: Theme): Guise => ({ art: figureOf(bodyOf(a)), picture: pictureOfBody(a), edge: EDGE[a.side], deep: DEEP[a.side], plate: theme[a.side] });

interface Sign { group: Group; spin: boolean; bob: number }
interface Troupe { view: Figured; guise: Guise; plate: Color | null; art: FigureArt; cutout: Cutout; holder: Group; bodies: Puppet[]; worn: string; signs: Sign[]; glow: number; size: number; middle: number; sink: number; /** How much its wings let through. */ clear: IUniform<number>[]; /** It is at something: then they are whole. */ acts: boolean; /** What it bears, and the card that shows it. */ pack: string | null; load: Group | null }

/** Every actor as paper figures, one per body. They stand where the director puts their spot. */
export class Cast implements FigureLayer {
  readonly root = new Group();
  readonly #stage: Stage;
  readonly #clock: Clock;
  readonly #spots: ReadonlyMap<string, Spot>;
  readonly #sparks: Vfx | null;
  readonly #troupes = new Map<string, Troupe>();
  /** Soft dark under every pair of feet, where no light reaches: one draw call for all. */
  readonly #under: Stamp;
  /** The side an actor is on, as the colour of its hex. */
  readonly #sides: Stamp;
  readonly #theme: Theme;
  /** How much larger than on a field everybody stands, for an eye that is far away. */
  size = 1;
  #warm = new Set<string>();
  #gone = false;

  constructor(stage: Stage, spots: ReadonlyMap<string, Spot>, sparks: Vfx | null, theme: Theme) {
    this.#stage = stage; this.#clock = stage.clock; this.#spots = spots; this.#sparks = sparks;
    const c = sketch(64, 64), g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(24,12,34,.85)'); g.addColorStop(0.5, 'rgba(24,12,34,.4)'); g.addColorStop(1, 'rgba(24,12,34,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    this.#under = new Stamp(new PlaneGeometry(1.25, 0.66).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(c.canvas), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 6);
    this.#theme = theme;
    this.#sides = new Stamp(hexShape(0.95), new MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), 1);
    this.root.add(this.#under.mesh, this.#sides.mesh);
  }

  async enter(actors: readonly Figured[], guised = (a: Figured): Guise => inTheFlesh(a, this.#theme)): Promise<void> {
    await Promise.all(actors.map(async view => {
      const guise = guised(view), { art, edge, plate } = guise, cutout = await cut(guise.picture, { thick: 10, margin: 7, band: { ink: edge, wide: 11 } }), holder = new Group();
      if (this.#gone) return;
      const troupe: Troupe = { view, guise, plate: plate === null ? null : new Color(plate), art, cutout, holder, bodies: [], worn: '', signs: [], glow: 0, clear: [], acts: false, pack: null, load: null, ...this.#measure(view, guise, cutout) };
      const spot = this.#spots.get(view.id);
      if (spot) spot.tall = (art.stands ?? extent(cutout)).top * troupe.size - troupe.sink + art.hover * 0.3;
      for (let i = 0; i < Math.min(files.length, view.bodies.now); i++) this.#body(troupe, i);
      for (const b of troupe.bodies) b.stand(0);
      this.#troupes.set(view.id, troupe);
      this.root.add(holder);
      this.wear(view.id, view.statuses, view.ward);
    }));
  }

  /** The largest size at which the figure stays inside its room, and where its middle is. */
  #measure(view: Figured, { art, sunk = SUNK }: Guise, cutout: Cutout): { size: number; middle: number; sink: number } {
    const e = art.stands ?? extent(cutout), room = ROOM[view.rank], tall = room.tall * art.grand - art.hover * 0.3, size = Math.min((room.wide - (view.bodies.max > 1 ? 0.3 : 0)) / (e.right - e.left), tall / (1 - sunk) / e.top);
    return { size, middle: (e.left + e.right) / 2, sink: Math.max(0, e.top * size - tall) };
  }

  #body(t: Troupe, i: number): Puppet {
    const [x, z] = files[i]!;
    const puppet = new Puppet(t.cutout, { size: t.size, middle: t.middle, lean: LEAN, sink: t.sink, hover: t.art.hover * 0.3, sway: t.art.sway, seed: i * 3.7 + t.view.id.length, facing: this.#spots.get(t.view.id)?.facing ?? 1 }, this.#clock);
    puppet.root.position.set(x, 0, z);
    puppet.root.rotation.y = (chance(i + 3)() - 0.5) * 0.1;
    if (i) puppet.dye(t.guise.deep, 0.92);
    puppet.root.userData.shade = t.size * (t.art.hover ? 1.35 : 1);
    if (t.art.veils.length) t.clear.push(veil(puppet, t.cutout, t.art.veils));
    t.holder.add(puppet.root);
    t.bodies.push(puppet);
    return puppet;
  }

  async open(): Promise<void> { await Promise.all([...this.#troupes.values()].flatMap((t, n) => t.bodies.filter(b => !b.root.visible).map(async (b, i) => { await this.#clock.wait(n * 80 + i * 60); await this.#clock.tween(640, k => b.stand(k), ease.spring); }))); }

  update(dt: number, now: number): void {
    const q = new Quaternion(), s = new Vector3(), p = new Vector3(), feet: Matrix4[] = [], sides: Matrix4[] = [], inks: Color[] = [];
    for (const [id, t] of this.#troupes) {
      const spot = this.#spots.get(id), size = this.size * (spot?.size ?? 1);
      t.holder.scale.setScalar(size);
      if (spot) { t.holder.position.set(spot.x, spot.y, spot.z); if (t.bodies.length && t.plate) { inks.push(t.plate); sides.push(new Matrix4().makeTranslation(spot.hex?.x ?? spot.x, 0.16, spot.hex?.z ?? spot.z)); } }
      const follow = 1 - Math.exp(-dt * 14);
      t.glow += ((this.#warm.has(id) ? 0.17 + Math.sin(now * 6) * 0.05 : 0) - t.glow) * follow;
      if (t.clear.length && spot) {
        const behind = !t.acts && [...this.#troupes].some(([other, o]) => { const s = this.#spots.get(other); return other !== id && s && o.bodies.length > 0 && spot.z - s.z > 0.3 && spot.z - s.z < 4.8 && Math.abs(s.x - spot.x) < 2.7; });
        for (const c of t.clear) c.value += ((behind ? 1 : 0) - c.value) * follow * 0.5;
      }
      for (const b of t.bodies) {
        b.update(now); b.sheet('glow', t.glow);
        if (b.root.visible) feet.push(new Matrix4().compose(p.set(t.holder.position.x + b.root.position.x * size + 0.02, 0.17, t.holder.position.z + b.root.position.z * size + 0.04), q, s.setScalar((b.root.userData.shade as number) * size)));
      }
      for (const [i, g] of t.signs.entries()) { g.group.position.y = (g.group.userData.y as number) + Math.sin(now * 2.6 + i * 2) * g.bob; if (g.spin) g.group.rotation.y = Math.sin(now * 3.4) * 0.9; }
    }
    this.#under.set(feet);
    this.#sides.set(sides, inks);
  }

  wear(actor: string, statuses: readonly StatusView[], ward: number): void {
    const t = this.#troupes.get(actor);
    if (!t) return;
    const all = [...statuses.filter(s => s.id !== 'status.ward'), ...(ward > 0 ? [{ id: 'status.ward', stacks: 1, left: null }] : [])], key = all.map(s => `${s.id}${s.stacks}`).join();
    if (key === t.worn) return;
    t.worn = key;
    const old = t.signs.splice(0);
    void this.#clock.tween(160, k => old.forEach(s => s.group.scale.setScalar((s.group.userData.size as number) * Math.max(0.01, 1 - k)))).then(() => old.forEach(s => this.#drop(s.group)));
    const dyes = all.map(s => ({ dye: statusArtOf(s.id).dye, stacks: s.stacks })).filter(d => d.dye).sort((a, b) => b.dye![1] * b.stacks - a.dye![1] * a.stacks)[0];
    // Only a breath of it: the colour of its side has to stay.
    t.bodies[0]?.dye(dyes?.dye?.[0] ?? '#ffffff', dyes ? Math.min(0.28, dyes.dye![1] * dyes.stacks) : 0);
    const spark = all.map(s => statusArtOf(s.id).sparks).find(Boolean), spot = this.#spots.get(actor);
    this.#sparks?.smoulder(`on ${actor}`, spark && spot ? spot : null, spark);
    const head = (t.bodies[0]?.height ?? 2) * 0.98, dice = chance(actor.length);
    for (const s of all) {
      const card = statusArtOf(s.id).card;
      if (!card) continue;
      for (let i = 0; i < Math.min(card.most, s.stacks); i++) void cut(card.draw(dice), { thick: 5, margin: 4 }).then(c => {
        if (t.worn !== key) return;
        const { group } = assemble(c, { glow: card.glow, shadow: false }), pin = new Group();
        const [x, y, z] = card.place === 'feet' ? [[-0.52, 0.5, 0.02][i % 3]!, 0.02, [0.56, 0.48, 0.66][i % 3]!] : card.place === 'head' ? [all.indexOf(s) * 0.2 - 0.1, head, 0.1] : card.place === 'around' ? [0, head * 0.3, 0.42] : [0.5, 0.5, 0.62];
        pin.position.set(x, y, z); pin.rotation.x = -0.3; pin.userData.y = y; pin.userData.size = card.size * (card.place === 'around' ? Math.min(1, head / 2.1) : 1);
        pin.add(group); t.holder.add(pin);
        t.signs.push({ group: pin, spin: !!card.spin, bob: card.place === 'feet' ? 0 : 0.05 });
        void this.#clock.tween(420, k => pin.scale.setScalar(Math.max(0.01, (pin.userData.size as number) * k)), ease.spring);
      });
    }
  }
  #drop(g: Group): void { g.removeFromParent(); g.traverse(o => { if (o instanceof Mesh) (o.material as Material).dispose(); }); }

  /** It hangs on the first of a stack: those behind are only counted. */
  bear(actor: string, pack: string | null): void {
    const t = this.#troupes.get(actor), first = t?.bodies[0];
    if (!t || !first || t.pack === pack) return;
    if (t.load) { this.#drop(t.load); t.load = null; }
    t.pack = pack;
    if (pack) void cut(pack, { thick: 8, margin: 7, detail: 0.9, band: { ink: t.guise.edge, wide: 11 } }).then(c => {
      if (t.pack !== pack || t.load || this.#gone || t.bodies[0] !== first) return;
      const { group } = assemble(c), holder = new Group(), [x, y, size, z] = packPlace(t.view.kind);
      group.position.set((150 - packStrap[0]) * SCALE, (packStrap[1] - 560) * SCALE, 0);
      holder.position.set(x * SCALE - t.cutout.width / 2, t.cutout.height - y * SCALE, z * STEP); holder.scale.setScalar(size); holder.add(group);
      first.hook.add(holder); t.load = holder;
    });
  }

  async pose(actor: string, pose: string, ms: number): Promise<void> {
    const t = this.#troupes.get(actor);
    if (!t) return;
    t.acts = pose !== 'rest';
    const to = t.art.poses[pose as PoseName] ?? t.art.poses.strike ?? {};
    await Promise.all(t.bodies.map((b, i) => this.#clock.wait(i * 24).then(() => b.pose(pose === 'rest' ? {} : to, ms, pose === 'rest' ? ease.back : pose === 'strike' ? ease.in : ease.out))));
  }

  async face(actor: string, way: number): Promise<void> { await Promise.all((this.#troupes.get(actor)?.bodies ?? []).map(b => b.face(way))); }

  flinch(actor: string, away: number, strength: number): void { this.#troupes.get(actor)?.bodies.forEach((b, i) => void this.#clock.wait(i * 30).then(() => b.flinch(away, strength))); }

  async fall(actor: string, left: number, how: 'tear' | 'burn', away: number): Promise<void> {
    const t = this.#troupes.get(actor);
    if (!t) return;
    if (!left) this.bear(actor, null);
    const gone = t.bodies.splice(left);
    // One of those who are only counted: it is seen for the moment in which it falls.
    if (left && !gone.length) { const b = this.#body(t, 1); t.bodies.pop(); gone.push(b); }
    if (!left) { this.#troupes.delete(actor); for (const s of t.signs) this.#drop(s.group); this.#sparks?.smoulder(`on ${actor}`, null); }
    await Promise.all(gone.map(b => { b.update(0); b.sheet('glow', 0); return how === 'burn' ? b.burn() : b.tear(away); }));
    if (!left) t.holder.removeFromParent();
  }

  async leave(actor: string): Promise<void> {
    const t = this.#troupes.get(actor);
    if (!t) return;
    this.#sparks?.smoulder(`on ${actor}`, null);
    await this.#clock.tween(360, k => { for (const b of t.bodies) b.stand(1 - k); for (const s of t.signs) s.group.scale.setScalar(Math.max(0.01, (s.group.userData.size as number) * (1 - k))); }, ease.in);
    this.bear(actor, null);
    this.#troupes.delete(actor);
    for (const s of t.signs) this.#drop(s.group);
    t.holder.removeFromParent();
  }

  rise(actor: string, bodies: number): void {
    const t = this.#troupes.get(actor);
    while (t && t.bodies.length < Math.min(files.length, bodies)) { const b = this.#body(t, t.bodies.length); void this.#clock.tween(700, k => b.stand(k), ease.spring); }
  }

  async fold(actor: string, between: () => void): Promise<void> {
    const t = this.#troupes.get(actor);
    if (!t) { between(); return; }
    let once = false;
    await Promise.all(t.bodies.map(b => b.fold(170, () => { if (!once) { once = true; between(); } })));
  }

  at(clientX: number, clientY: number): string | null {
    const ray = this.#stage.ray(clientX, clientY);
    let who: string | null = null, near = Infinity;
    for (const [id, t] of this.#troupes) for (const b of t.bodies) { const far = b.hit(ray); if (far !== null && far < near) { near = far; who = id; } }
    return who;
  }

  warm(actors: readonly string[]): void { this.#warm = new Set(actors); }

  dispose(): void {
    this.#gone = true;
    for (const t of this.#troupes.values()) { if (t.load) this.#drop(t.load); for (const b of t.bodies) b.dispose(); for (const s of t.signs) this.#drop(s.group); }
    this.#under.dispose(); this.#sides.dispose();
  }
}
