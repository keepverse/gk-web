import { groundOf, picture, shape, type GroundArt } from '#art';
import { chance, ease, type Theme } from '#kit';
import { hexKey, sameHex, type ContentId, type Hex, type TileView } from '#port';
import { assemble, cut, Hinge, layFlat, paper, place, type Cutout, type PaperMaterial, type Stage, type Vfx } from '#stage';
import { Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Quaternion, Shape, ShapeGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import type { GroundLayer, Marks } from '../layers.ts';

const KINDS = 4;
interface Tile { at: Hex; ground: ContentId; group: Group; card: Mesh; props: Hinge[] }
interface Print { tiles: Cutout[]; props: Cutout[][] }

/** A hexagon ring or plate, lying flat. */
function hexShape(outer: number, inner = 0): BufferGeometry {
  const ring = (r: number) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + (i * Math.PI) / 3; return [Math.cos(a) * r, Math.sin(a) * r] as const; });
  const s = new Shape(); ring(outer).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  if (inner) { const hole = new Shape(); ring(inner).reverse().forEach(([x, y], i) => (i ? hole.lineTo(x, y) : hole.moveTo(x, y))); s.holes.push(hole); }
  return new ShapeGeometry(s).rotateX(-Math.PI / 2);
}

/** Many copies of one flat mark, set each time the choice changes. */
class Stamp {
  readonly mesh: InstancedMesh;
  constructor(geometry: BufferGeometry, material: MeshBasicMaterial | MeshStandardMaterial, most: number) {
    this.mesh = new InstancedMesh(geometry, material, most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 2;
  }
  set(places: readonly Matrix4[]): void { this.mesh.count = Math.min(places.length, this.mesh.instanceMatrix.count); places.slice(0, this.mesh.count).forEach((m, i) => this.mesh.setMatrixAt(i, m)); this.mesh.instanceMatrix.needsUpdate = true; }
}

/** The page under the fight: printed hexes, what stands on them, and the marks of a choice. */
export class Field implements GroundLayer {
  readonly root = new Group();
  readonly #stage: Stage;
  readonly #sparks: Vfx | null;
  readonly #dice = chance(17);
  readonly #prints = new Map<ContentId, Promise<Print>>();
  readonly #tiles = new Map<string, Tile>();
  readonly #swaying: { material: PaperMaterial; sway: number; phase: number }[] = [];
  readonly #waves: { group: Group; phase: number }[] = [];
  readonly #fires = Array.from({ length: 3 }, () => new PointLight('#ff8a24', 0, 6.5, 1.5));
  readonly #gold: MeshStandardMaterial;
  readonly #marks: Record<'edge' | 'fill' | 'target' | 'area' | 'step' | 'push' | 'plan' | 'planEdge', Stamp>;
  readonly #cursor: Mesh;
  readonly #seat: Mesh;
  #want = new Vector3();

  constructor(stage: Stage, theme: Theme, sparks: Vfx | null) {
    this.#stage = stage; this.#sparks = sparks;
    const gold = (this.#gold = new MeshStandardMaterial({ color: theme.gold, metalness: 0.35, roughness: 0.3, emissive: theme.gold, emissiveIntensity: 0.75 }));
    const wash = (c: string, opacity: number) => new MeshBasicMaterial({ color: c, transparent: true, opacity, depthWrite: false });
    const dash = new PlaneGeometry(0.34, 0.15).rotateX(-Math.PI / 2), head = new ShapeGeometry(new Shape([[0.34, 0], [-0.2, 0.3], [-0.08, 0], [-0.2, -0.3]].map(([x, y]) => new Vector2(x, y)))).rotateX(-Math.PI / 2);
    this.#marks = {
      fill: new Stamp(hexShape(0.94), wash(theme.goldLight, 0.17), 61), edge: new Stamp(new PlaneGeometry(1.04, 0.1).rotateX(-Math.PI / 2), gold, 180),
      area: new Stamp(hexShape(0.93), wash('#ffffff', 0.5), 30), target: new Stamp(hexShape(0.95, 0.8), new MeshBasicMaterial({ color: '#ffffff' }), 30),
      step: new Stamp(dash, gold, 60), push: new Stamp(head, new MeshBasicMaterial({ color: '#ffffff' }), 20), plan: new Stamp(dash, new MeshBasicMaterial({ color: theme.enemy }), 90), planEdge: new Stamp(head, new MeshBasicMaterial({ color: theme.enemy }), 12),
    };
    this.#cursor = new Mesh(hexShape(1.02, 0.86), gold);
    this.#seat = new Mesh(hexShape(0.9, 0.76), gold);
    this.#cursor.visible = this.#seat.visible = false;
    this.root.add(this.#cursor, this.#seat, ...Object.values(this.#marks).map(m => m.mesh), ...this.#fires);
  }

  #print(id: ContentId): Promise<Print> {
    let print = this.#prints.get(id);
    if (!print) {
      const art = groundOf(id), many = <T>(n: number, make: () => T) => Array.from({ length: n }, make);
      print = (async () => ({
        tiles: await Promise.all(many(KINDS, () => cut(art.tile(this.#dice), { margin: 0.5, thick: 22, detail: 1.5, paper: art.paper ?? '#f3e4c0' }))),
        props: await Promise.all(art.props.map(p => Promise.all(many(3, () => cut(p.draw(this.#dice), { margin: p.margin ?? 6, thick: 8, detail: Math.min(1.4, p.size * 1.3) }))))),
      }))();
      this.#prints.set(id, print);
    }
    return print;
  }

  async lay(tiles: readonly TileView[]): Promise<void> {
    await this.#plates();
    // Fire may come to any field, so its print is ready before the first spark.
    await Promise.all([...new Set([...tiles.map(t => t.ground), 'ground.open', 'ground.ember'])].map(id => this.#print(id)));
    for (const t of tiles) {
      const group = new Group(), tile: Tile = { at: t.at, ground: t.ground, group, card: new Mesh(), props: [] };
      group.position.copy(place(t.at));
      this.root.add(group);
      this.#tiles.set(hexKey(t.at), tile);
      await this.#dress(tile, t.ground);
      group.scale.setScalar(0.001);
    }
    this.#kindle();
  }

  /** Layers of cut paper under the field, like the heights on a map. */
  async #plates(): Promise<void> {
    const plate = (size: number, fill: string, edge: string) => {
      const next = chance(size * 10), points = Array.from({ length: 42 }, (_, i) => { const a = (i / 42) * Math.PI * 2, k = Math.cos((a % (Math.PI / 3)) - Math.PI / 6), r = ((400 * size * 0.866) / k) * (0.985 + next() * 0.03); return `${i ? 'L' : 'M'}${Math.round(500 + Math.cos(a) * r)} ${Math.round(500 + Math.sin(a) * r * 1.0)}`; });
      return picture(1000, 1000, shape(`${points.join('')}Z`, fill, 7, edge));
    };
    for (const [size, y, fill, edge] of [[1.2, -0.3, '#2f6f68', '#174945'], [1.1, -0.22, '#d09a4c', '#8a5a22'], [1.02, -0.14, '#4b2f3c', '#2d1a20']] as const) this.root.add(layFlat(await cut(plate(size, fill, edge), { margin: 9, thick: 9, detail: 0.9 }), y, 4.35));
  }

  async #dress(tile: Tile, ground: ContentId): Promise<void> {
    const art = groundOf(ground), print = await this.#print(ground), d = this.#dice;
    const source = print.tiles[Math.floor(d() * KINDS)]!.cards[0]!;
    tile.card.removeFromParent();
    tile.ground = ground;
    tile.card = new Mesh(source.geometry, paper({ map: source.map }));
    tile.card.receiveShadow = true;
    const flip = new Group();
    flip.rotation.x = -Math.PI / 2;
    flip.add(tile.card);
    tile.card.position.set(0, -100 / 215, 0);
    flip.scale.setScalar(2.1);
    flip.position.y = art.lift - 0.1;
    flip.rotation.z = (d() - 0.5) * 0.03;
    tile.group.add(flip);
    tile.card.userData.flip = flip;
    tile.props = art.props.flatMap((p, kind) => Array.from({ length: p.count }, (_, i) => this.#prop(art, print, tile, kind, i)));
  }

  #prop(art: GroundArt, print: Print, tile: Tile, kind: number, i: number): Hinge {
    const p = art.props[kind]!, d = this.#dice, picked = print.props[kind]![Math.floor(d() * 3)]!;
    const { group, materials } = assemble(picked, { glow: p.glow ?? 0 });
    const spread = p.count === 1 ? (d() - 0.5) * p.spread : ((i + 0.5) / p.count - 0.5) * 2 * p.spread + (d() - 0.5) * 0.22;
    group.scale.setScalar(p.size * (0.88 + d() * 0.24));
    const hinge = new Hinge(group, -0.16);
    hinge.root.position.set(spread * 0.86, art.lift, p.behind ? -0.5 + Math.abs(spread) * 0.25 + d() * 0.1 : tile.ground === 'ground.water' ? -0.42 + kind * 0.4 : 0.56 - Math.abs(spread) * 0.35 + d() * 0.1);
    tile.group.add(hinge.root);
    const phase = tile.at.q * 1.3 + tile.at.r * 0.8 + i * 2.1;
    if (p.sway) for (const material of materials) this.#swaying.push({ material, sway: p.sway, phase });
    if (tile.ground === 'ground.water') this.#waves.push({ group, phase: phase + kind * 2 });
    return hinge;
  }

  open(): Promise<unknown> {
    const clock = this.#stage.clock;
    return Promise.all([...this.#tiles.values()].map(async t => {
      await clock.wait(140 + (Math.hypot(t.group.position.x, t.group.position.z) + 1) * 46);
      await clock.tween(360, k => { t.group.scale.setScalar(Math.max(0.001, k)); t.group.position.y = (1 - k) * 0.9; }, ease.back);
      await Promise.all(t.props.map((p, i) => p.rise(clock, 620, i * 50)));
    }));
  }

  async change(at: Hex, ground: ContentId): Promise<void> {
    const tile = this.#tiles.get(hexKey(at));
    if (!tile) return;
    const clock = this.#stage.clock, old = tile.props;
    for (const p of old) void p.fall(clock, 200).then(() => p.root.removeFromParent());
    const flip = tile.card.userData.flip as Group;
    await clock.tween(130, k => { tile.group.position.y = k * 0.55; flip.rotation.x = -Math.PI / 2 - (k * Math.PI) / 2; }, ease.out);
    flip.removeFromParent();
    await this.#dress(tile, ground);
    this.#kindle();
    const fresh = tile.card.userData.flip as Group;
    void Promise.all(tile.props.map((p, i) => p.rise(clock, 520, 90 + i * 45)));
    await clock.tween(240, k => { tile.group.position.y = (1 - k) * 0.55; fresh.rotation.x = -Math.PI + (k * Math.PI) / 2; }, ease.out);
  }

  /** Puts the few real lights where the fire is, and lets every burning hex give off sparks. */
  #kindle(): void {
    const burning = [...this.#tiles.values()].filter(t => groundOf(t.ground).light);
    for (const t of this.#tiles.values()) this.#sparks?.smoulder(hexKey(t.at), groundOf(t.ground).light ? place(t.at, 0.3) : null);
    this.#fires.forEach((light, i) => {
      const group = burning.filter((_, j) => j % this.#fires.length === i);
      light.userData.power = group.length ? 2.4 + group.length * 0.8 : 0;
      if (group.length) light.position.copy(group.reduce((sum, t) => sum.add(t.group.position), new Vector3()).divideScalar(group.length)).setY(1.1);
    });
  }

  mark(m: Marks): void {
    const flat = (h: Hex, y: number, scale = 1) => new Matrix4().compose(place(h, y), new Quaternion(), new Vector3(scale, 1, scale));
    const line = (h: Vector3, angle: number, scale = 1) => new Matrix4().compose(h, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), angle), new Vector3(scale, 1, scale));
    const inside = new Set(m.reach.map(hexKey)), edges: Matrix4[] = [];
    for (const h of m.reach) [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]].forEach(([q, r]) => {
      const beyond = { q: h.q + q!, r: h.r + r! };
      if (inside.has(hexKey(beyond)) || (m.active && sameHex(beyond, m.active))) return;
      const a = place(h), b = place(beyond), way = b.clone().sub(a);
      edges.push(line(a.add(way.clone().multiplyScalar(0.5)).setY(0.19), Math.atan2(-way.z, way.x) + Math.PI / 2));
    });
    this.#marks.fill.set(m.reach.map(h => flat(h, 0.165)));
    this.#marks.edge.set(edges);
    this.#marks.target.set(m.targets.map(h => flat(h, 0.19)));
    this.#marks.area.set(m.area.map(h => flat(h, 0.17)));
    for (const s of [this.#marks.target, this.#marks.area, this.#marks.push]) (s.mesh.material as MeshBasicMaterial).color = new Color(m.ink).multiplyScalar(1.25);
    const along = (path: readonly Hex[], step: number): Matrix4[] => path.slice(1).flatMap((h, i) => { const a = place(path[i]!, 0.215), b = place(h, 0.215), angle = Math.atan2(-(b.z - a.z), b.x - a.x); return Array.from({ length: step }, (_, k) => line(a.clone().lerp(b, (k + 0.6) / step), angle)); });
    const tip = (path: readonly Hex[], scale: number) => { const a = place(path.at(-2)!, 0.225), b = place(path.at(-1)!, 0.225); return line(a.clone().lerp(b, 0.82), Math.atan2(-(b.z - a.z), b.x - a.x), scale); };
    this.#marks.step.set(along(m.path, 3));
    const real = m.arrows.filter(a => a.path.length > 1);
    this.#marks.push.set(real.filter(a => !a.plan).map(a => tip(a.path, 1.9)));
    this.#marks.plan.set(real.filter(a => a.plan).flatMap(a => along(a.path, 3)));
    this.#marks.planEdge.set(real.filter(a => a.plan).map(a => tip(a.path, 1.3)));
    this.#cursor.visible = !!m.cursor; this.#seat.visible = !!m.active;
    if (m.cursor) { const p = place(m.cursor, 0.24); if (!this.#cursor.userData.seen) this.#cursor.position.copy(p); this.#cursor.userData.seen = true; this.#want.copy(p); }
    if (m.active) this.#seat.position.copy(place(m.active, 0.2));
  }

  update(dt: number, now: number): void {
    const calm = this.#stage.clock.calm ? 0.2 : 1;
    for (const s of this.#swaying) { s.material.paper.bow.value = Math.sin(now * (s.sway > 0.1 ? 7.3 : 1.5) + s.phase) * s.sway * calm; s.material.paper.bend.value = Math.sin(now * (s.sway > 0.1 ? 9.1 : 1.1) + s.phase * 2) * s.sway * 1.6 * calm; }
    for (const w of this.#waves) { w.group.position.x = Math.sin(now * 1.1 + w.phase) * 0.07 * calm; w.group.position.y = Math.sin(now * 1.7 + w.phase) * 0.025 * calm; }
    for (const [i, l] of this.#fires.entries()) l.intensity = ((l.userData.power as number | undefined) ?? 0) * (0.86 + 0.1 * Math.sin(now * 11 + i * 2) + 0.07 * Math.sin(now * 27 + i));
    this.#cursor.position.lerp(this.#want, 1 - Math.exp(-dt * 26));
    const beat = 1 + Math.sin(now * 4.4) * 0.025 * calm;
    this.#cursor.scale.set(beat, 1, beat);
    this.#gold.emissiveIntensity = 0.72 + Math.sin(now * 2.6) * 0.14 * calm;
    (this.#marks.area.mesh.material as MeshBasicMaterial).opacity = 0.5 + Math.sin(now * 5) * 0.12 * calm;
  }
}
