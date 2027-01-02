import { dressed, figureOf, goodPicture, heldBy, inksOf, itemPicture, marchHill, marchRoad, packPicture, packPlace, packSpots, packStrap, placeOf, spread, type PackSize } from '#art';
import { chance, ease, Spring, type Clock } from '#kit';
import type { BackView, BurdenView, HeroBrief, ItemView } from '#port';
import { assemble, cut, extent, layFlat, Puppet, SCALE, STEP, Tome, type Cutout, type PaperMaterial, type Stage, type Vfx } from '#stage';
import { Group, Vector3 } from 'three';

const FLOOR = -0.08, ROAD = 0.7, HILL = { y: 2.04, z: -2.5 };
/** How high the eye stands. */
export const PITCH = 0.34;
/** Up to so many walk in one row; of more, those who lead go behind and higher. */
const ONE_ROW = 6, TALL = 2.12;
const leads = (b: BackView) => !b.id.startsWith('stack');

/** Where everyone walks and where things are put down, and how much room each has to the sides. */
export interface Places { step: number; at: ReadonlyMap<string, Vector3>; ground: Vector3; behind: ReadonlySet<string> }
export function places(line: readonly BackView[]): Places {
  const two = line.length > ONE_ROW, back = two ? line.filter(leads) : [], front = line.filter(b => !back.includes(b)), n = front.length + 1, step = Math.min(3, Math.max(2.04, 17 / n)), at = new Map<string, Vector3>();
  front.forEach((b, i) => at.set(b.id, new Vector3((i - (n - 1) / 2) * step, FLOOR, ROAD)));
  back.forEach((b, i) => at.set(b.id, new Vector3((i - (back.length - 1) / 2) * Math.max(step, 3.2), HILL.y, HILL.z)));
  return { step, at, ground: new Vector3(((n - 1) / 2) * step, FLOOR, ROAD), behind: new Set(back.map(b => b.id)) };
}
/** Everything that must be seen. */
export const everything = ({ step, at, ground }: Places): Vector3[] => [...at.values(), ground].flatMap(p => [new Vector3(p.x - step / 2, p.y, p.z), new Vector3(p.x + step / 2, p.y, p.z), new Vector3(p.x, p.y + TALL + 0.2, p.z)]);

interface Card { id: string; group: Group; materials: readonly PaperMaterial[]; up: Spring; size: number; x: number; y: number; z: number; turn: number; gone: boolean }
/** Cards that come and go, each with a spring of its own: what is laid on a pack, or on the ground. */
class Heap {
  readonly root = new Group();
  readonly #clock: Clock;
  #cards: Card[] = [];
  constructor(clock: Clock) { this.#clock = clock; }
  /** What lies there now, by place. What stays where it was is left alone. */
  lay(next: readonly { id: string; cutout: Cutout; x: number; y: number; z: number; size: number; turn: number }[]): void {
    const keep = new Set<Card>();
    for (const n of next) {
      const had = this.#cards.find(c => !c.gone && !keep.has(c) && c.id === n.id && c.x === n.x && c.y === n.y);
      if (had) { keep.add(had); continue; }
      const { group, materials } = assemble(n.cutout), turned = new Group(), up = new Spring(0, 190, 14);
      // It turns around its middle, not around its foot.
      group.position.y = -n.cutout.height / 2; turned.add(group); turned.position.set(n.x, n.y, n.z); turned.rotation.z = (-n.turn * Math.PI) / 180; turned.scale.setScalar(0.001); up.target = 1;
      const card: Card = { id: n.id, group: turned, materials, up, size: n.size, x: n.x, y: n.y, z: n.z, turn: n.turn, gone: false };
      this.root.add(turned); this.#cards.push(card); keep.add(card);
    }
    for (const c of this.#cards) if (!keep.has(c)) { c.gone = true; c.up.target = 0; }
  }
  glow(k: number): void { for (const c of this.#cards) for (const m of c.materials) m.paper.glow.value = k; }
  update(dt: number): void {
    for (const c of this.#cards) {
      const k = this.#clock.calm ? (c.up.value = c.up.target) : Math.max(0, c.up.step(dt));
      c.group.visible = k > 0.02; c.group.scale.setScalar(Math.max(0.001, k * c.size)); c.group.position.y = c.y + (c.gone ? 0 : (1 - Math.min(1, k)) * 0.5);
      if (c.gone && k < 0.03) { this.root.remove(c.group); for (const m of c.materials) m.dispose(); }
    }
    this.#cards = this.#cards.filter(c => !c.gone || c.group.parent);
  }
  dispose(): void { for (const c of this.#cards) for (const m of c.materials) m.dispose(); }
}

interface Walker { id: string; puppet: Puppet; spot: Vector3; pack: Heap; sink: Spring; share: number; level: number; rises: number; glow: number; wears: string }

/** The line of march on its road: everyone with a pack that shows what is in it, and a cloth for what was put down. */
export class March extends Tome {
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #walkers = new Map<string, Walker>();
  readonly #pictures = new Map<string, Cutout>();
  #ground: Heap;
  #open = false;
  spots: Places = { step: 2, at: new Map(), ground: new Vector3(), behind: new Set() };
  /** How well a back suits what is asked about, 0 to 1, by id; and who is looked at. */
  lit: ReadonlyMap<string, number> = new Map();
  eager: string | null = null;

  constructor(stage: Stage, vfx: Vfx) { super(stage.clock); this.#stage = stage; this.#vfx = vfx; this.#ground = new Heap(stage.clock); }

  async load(hero: HeroBrief, view: BurdenView, gear: readonly ItemView[]): Promise<void> {
    const d = chance(41), { mood, pieces } = placeOf('Burdens in the birch wood', chance);
    this.#stage.mood({ ...mood, power: 3.3, fill: 1.55 }); this.candle = mood.candle;
    this.spots = places(view.line);
    const two = this.spots.behind.size > 0, [road, cloth] = await Promise.all([cut(marchRoad(d), { thick: 7, margin: 3, detail: 1.1 }), cut(spread(), { thick: 5, margin: 3, detail: 1.4 })]), ground = layFlat(road!, FLOOR - 0.04, 2.5), rug = layFlat(cloth!, FLOOR + 0.02, Math.min(1.25, (this.spots.step * 0.98) / (420 * SCALE)));
    ground.position.z += -2.55; rug.position.x = this.spots.ground.x; rug.position.z += ROAD - 0.72; this.root.add(ground, rug, this.#ground.root);
    const things = [...new Set([...view.line.flatMap(b => b.pack.map(p => p.id)), ...view.ground.map(g => g.id)])];
    await Promise.all([
      this.furnish([...pieces.map((p, i) => (i ? p : { ...p, glow: 0.42 })), { picture: marchHill(d), x: 0, z: two ? HILL.z + 0.12 : -4.6, size: two ? 2.28 : 2.5, y: two ? 0 : -0.3 }]),
      ...([0, 1, 2] as const).map(async size => this.#pictures.set(`pack ${size}`, await cut(packPicture(size), { thick: 12, detail: 1.35 }))),
      ...things.map(async id => { const item = gear.find(i => i.id === id); this.#pictures.set(id, await cut(item ? itemPicture(item) : goodPicture(id), { thick: 9, margin: 7, detail: 0.9 })); }),
      ...view.line.map(b => this.#walker(b, b.id === 'hero' ? hero : null)),
    ]);
    this.show(view);
  }

  async #walker(b: BackView, hero: HeroBrief | null): Promise<void> {
    const art = figureOf(hero ? heldBy({ kind: hero.species, weapon: null, worn: hero.worn }) : b.kind), cutout = await cut(hero ? dressed(hero.species, hero.worn) : art.draw(inksOf('warband')), { thick: 10, detail: 1.4 }), e = extent(cutout);
    const size = Math.min(art.size, (this.spots.step * 0.84) / (e.right - e.left), (TALL - art.hover) / e.top), puppet = new Puppet(cutout, { size, middle: (e.left + e.right) / 2, hover: art.hover, sway: art.sway, seed: this.#walkers.size * 2.7 + 1, facing: 1, lean: 0.12 }, this.#stage.clock);
    const at = this.spots.at.get(b.id)!.clone(), pack = new Heap(this.#stage.clock), [x, y, k, z] = packPlace(b.kind);
    // The pack hangs by its strap on the figure's own drawing, whatever size that is.
    pack.root.position.set(x * SCALE - cutout.width / 2, cutout.height - y * SCALE, z * STEP); pack.root.scale.setScalar(k);
    puppet.hook.add(pack.root); puppet.root.position.copy(at).add(new Vector3(this.spots.step * 0.1, 0, 0)); puppet.stand(0); this.root.add(puppet.root);
    this.#walkers.set(b.id, { id: b.id, puppet, spot: at, pack, sink: new Spring(0, 150, 9.5), share: 0, level: 0, rises: 0, glow: 0, wears: '' });
  }

  /** The line as it is, or as it would be. `real` is how it is from now on: then it is felt as well. Tells the heaviest load that came down and whether someone stood up. */
  show(view: BurdenView, real = false): { weight: number; freed: boolean } {
    let weight = 0, freed = false;
    for (const b of view.line) {
      const w = this.#walkers.get(b.id);
      if (!w) continue;
      const level = Math.max(0, view.levels.findIndex(l => l.id === b.level.id)), size = (b.pack.length ? Math.min(2, level) : null) as PackSize | null, by = b.share - w.share;
      const goods = [...b.pack].sort((a, c) => Number(a.gear) - Number(c.gear) || c.n - a.n).map(p => p.id), wears = `${size} ${goods.join()}`;
      if (wears !== w.wears) { w.wears = wears; this.#dress(w, size, goods); }
      if (Math.abs(by) > 0.5) { w.sink.speed += Math.max(-7, Math.min(9, by * 0.3)); if (real && by > 0) { weight = Math.max(weight, by); if (this.#open) this.#vfx.dust(w.puppet.root.position.clone().setY(w.spot.y + 0.1), by > 20 ? 7 : 4, by > 20 ? 1 : 0.7); } }
      if (level !== w.level) {
        if (real && level < w.level) freed = true;
        void w.puppet.pose([{}, { lean: -3.5, head: -3, tail: -4 }, { lean: -8.5, head: -7, tail: -10, wing: -12, wing2: -9 }][Math.min(2, level)]!, 360, ease.back);
        w.level = level; w.sink.target = [0, 0.5, 1.1][Math.min(2, level)]!;
      }
      w.share = b.share;
    }
    const each = Math.max(1, Math.round(6 / Math.max(1, view.ground.length))), cards = view.ground.slice(0, 6).flatMap(g => Array.from({ length: Math.min(each, g.n) }, () => g.id)), d = chance(9), scale = this.spots.step / 2.6;
    this.#ground.root.position.copy(this.spots.ground);
    this.#ground.lay(cards.flatMap((id, i) => { const cutout = this.#pictures.get(id), row = i % 2, wide = cards.length > 1 ? (i / (cards.length - 1) - 0.5) * 1.5 : 0; return cutout ? [{ id, cutout, x: wide * scale, y: 0.3 * scale, z: row ? -0.28 : 0.16, size: (id.startsWith('good') ? 0.56 : 0.4) * scale, turn: (d() - 0.5) * 26 }] : []; }));
    return { weight, freed };
  }

  #dress(w: Walker, size: PackSize | null, goods: readonly string[]): void {
    const pack = size === null ? null : this.#pictures.get(`pack ${size}`);
    if (size === null || !pack) { w.pack.lay([]); return; }
    const place = (x: number, y: number) => ({ x: (x - packStrap[0]) * SCALE, y: (packStrap[1] - y) * SCALE }), spots = packSpots(size), many = goods.length > 1 || size === 0 ? Math.min(spots.length, goods.length) : spots.length;
    // What there is most of is seen most: the goods go round until every loop of the pack holds something.
    w.pack.lay([{ id: `pack ${size}`, cutout: pack, ...place(150, 280), z: 0, size: 1, turn: 0 },
      ...spots.slice(0, size === 0 ? many : spots.length).flatMap(([x, y, k, turn, z], i) => { const id = goods[i % goods.length]!, cutout = this.#pictures.get(id); return cutout ? [{ id, cutout, ...place(x, y), z: z * 0.055, size: k * (id.startsWith('good') ? 1 : 0.68), turn }] : []; })]);
  }

  override async open(): Promise<void> {
    void super.open();
    const { clock } = this.#stage, all = [...this.#walkers.values()];
    await clock.wait(240);
    this.#open = true;
    all.forEach((w, i) => void clock.wait(i * 75).then(() => clock.tween(700, k => w.puppet.stand(k), ease.spring)));
    await clock.wait(420 + all.length * 75);
  }

  /** The feet and the head of one of them, or of the cloth on the ground. */
  reach(id: string): { low: Vector3; top: Vector3 } { const p = this.spots.at.get(id) ?? this.spots.ground; return { low: p, top: p.clone().setY(p.y + (this.spots.at.has(id) ? TALL : 0.85)) }; }

  override update(dt: number, now: number): void {
    super.update(dt, now);
    const calm = this.#stage.clock.calm;
    for (const w of this.#walkers.values()) {
      const s = calm ? (w.sink.value = w.sink.target) : w.sink.step(dt), want = Math.max((this.lit.get(w.id) ?? 0) * 0.42, this.eager === w.id ? 0.16 : 0);
      w.glow += (want - w.glow) * Math.min(1, dt * 11);
      w.puppet.root.scale.y = Math.max(0.7, 1 - s * 0.055); w.puppet.root.position.y = w.spot.y - (this.spots.behind.has(w.id) ? 0.02 : 0);
      w.puppet.sheet('glow', w.glow); w.pack.glow(w.glow * 0.8); w.pack.update(dt); w.puppet.update(now);
    }
    this.#ground.update(dt); this.#ground.glow(Math.max((this.lit.get('ground') ?? 0) * 0.3, this.eager === 'ground' ? 0.18 : 0));
  }

  dispose(): void { this.#ground.dispose(); for (const w of this.#walkers.values()) { w.pack.dispose(); w.puppet.dispose(); } }
}
