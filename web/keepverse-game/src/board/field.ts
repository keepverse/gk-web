import { groundOf, groundIds, picture, portraitOf, shape, type GroundArt } from '#art';
import { chance, ease, type Theme } from '#kit';
import { hexKey, sameHex, type ContentId, type Hex, type TileView } from '#port';
import { Batch, cut, hexShape, Hinge, layFlat, place, sketch, type Kind, type Piece, type Stage, type Vfx } from '#stage';
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Quaternion, Shape, ShapeGeometry, SRGBColorSpace, Vector2, Vector3,
} from 'three';
import type { GroundLayer, Marks } from './layers.ts';
import { Stamp } from './stamp.ts';
import { along, turned } from './steps.ts';

const TILES = 3, CUTS = 2, LOW = 0.74;
interface Tile { at: Hex; ground: ContentId; group: Group; flip: Group; pieces: Piece[]; props: Hinge[] }
/** Which grounds can lie on a field and how each is drawn. */
export interface Prints {
  ids: readonly ContentId[];
  of(id: ContentId): GroundArt;
  /** Layers of cut paper under the field. A page that is printed itself needs none. */
  plates: boolean;
  /** Ground that lies there already when the page opens. */
  rests?(id: ContentId): boolean;
}
const ofBattle: Prints = { ids: groundIds, of: groundOf, plates: true };

/** Faces printed on the page: one sheet of portraits, one draw call. */
class Seals {
  readonly mesh: InstancedMesh;
  readonly #c = sketch(1024, 256);
  readonly #map = new CanvasTexture(this.#c.canvas);
  readonly #cell = new InstancedBufferAttribute(new Float32Array(24), 1);
  readonly #cells = new Map<string, number>();
  constructor() {
    this.#map.colorSpace = SRGBColorSpace;
    const material = new MeshBasicMaterial({ map: this.#map, transparent: true, depthWrite: false });
    material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((mod(aCell, 8.) + uv.x)/8., 1. - (floor(aCell/8.) + 1. - uv.y)/2.);'); };
    const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    geometry.setAttribute('aCell', this.#cell);
    this.mesh = new InstancedMesh(geometry, material, 24);
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5;
  }
  #of(kind: ContentId, side: 'warband' | 'enemy', edge: string): number {
    const key = `${side} ${kind}`;
    let cell = this.#cells.get(key);
    if (cell === undefined) {
      this.#cells.set(key, (cell = this.#cells.size % 16));
      const x = (cell % 8) * 128, y = Math.floor(cell / 8) * 128, c = this.#c, image = new Image();
      image.src = portraitOf(kind, side);
      void image.decode().then(() => {
        c.clearRect(x, y, 128, 128);
        c.save(); c.beginPath(); c.arc(x + 64, y + 64, 56, 0, 7); c.fillStyle = '#fbeed2'; c.fill(); c.clip();
        if (side === 'enemy') { c.translate(x * 2 + 128, 0); c.scale(-1, 1); }
        c.drawImage(image, x + 10, y + 8, 108, 112);
        c.restore();
        c.lineWidth = 9; c.strokeStyle = edge; c.beginPath(); c.arc(x + 64, y + 64, 55, 0, 7); c.stroke();
        this.#map.needsUpdate = true;
      });
    }
    return cell;
  }
  dispose(): void { this.#map.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as MeshBasicMaterial).dispose(); this.mesh.dispose(); }
  set(list: readonly { at: Vector3; kind: ContentId; side: 'warband' | 'enemy'; size: number }[], edge: (side: 'warband' | 'enemy') => string): void {
    const n = Math.min(list.length, 24);
    this.mesh.count = n; this.mesh.visible = n > 0;
    for (let i = 0; i < n; i++) { const s = list[i]!; this.#cell.setX(i, this.#of(s.kind, s.side, edge(s.side))); this.mesh.setMatrixAt(i, new Matrix4().compose(s.at, new Quaternion(), new Vector3(s.size, 1, s.size))); }
    this.#cell.needsUpdate = true; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The page under the fight: printed hexes, what stands on them, and the marks of a choice. */
export class Field implements GroundLayer {
  readonly root = new Group();
  readonly #stage: Stage;
  readonly #theme: Theme;
  readonly #sparks: Vfx | null;
  readonly #prints: Prints;
  /** What moves the pieces. The batch alone is drawn, so this hangs in no scene. */
  readonly #tray = new Group();
  readonly #dice = chance(17);
  readonly #tiles = new Map<string, Tile>();
  readonly #tileKind = new Map<ContentId, number[]>();
  readonly #propKind = new Map<ContentId, number[][]>();
  #batch: Batch | null = null;
  #gone = false;
  #moving = 0;
  readonly #fires = Array.from({ length: 2 }, () => new PointLight('#ff8a24', 0, 6.5, 1.5));
  readonly #gold: MeshStandardMaterial;
  readonly #marks: Record<'edge' | 'fill' | 'target' | 'area' | 'step' | 'push' | 'plan' | 'planEdge' | 'burst' | 'change' | 'doom' | 'rush', Stamp<MeshBasicMaterial | MeshStandardMaterial>>;
  readonly #seals = new Seals();
  readonly #trace: Mesh<BufferGeometry, MeshBasicMaterial>;
  readonly #cursor: Mesh;
  readonly #seat: Mesh;
  #want = new Vector3();

  constructor(stage: Stage, theme: Theme, sparks: Vfx | null, prints = ofBattle) {
    this.#stage = stage; this.#sparks = sparks; this.#theme = theme; this.#prints = prints;
    const gold = (this.#gold = new MeshStandardMaterial({ color: theme.gold, metalness: 0.35, roughness: 0.3, emissive: theme.gold, emissiveIntensity: 0.75 }));
    const wash = (c: string, opacity: number) => new MeshBasicMaterial({ color: c, transparent: true, opacity, depthWrite: false }), ink = (c = '#ffffff') => new MeshBasicMaterial({ color: c });
    const dash = new PlaneGeometry(0.34, 0.15).rotateX(-Math.PI / 2), dot = new PlaneGeometry(0.2, 0.11).rotateX(-Math.PI / 2), head = new ShapeGeometry(new Shape([[0.34, 0], [-0.2, 0.3], [-0.08, 0], [-0.2, -0.3]].map(([x, y]) => new Vector2(x, y)))).rotateX(-Math.PI / 2);
    const run = new ShapeGeometry(new Shape([[0.5, 0], [0.02, 0.46], [-0.3, 0.46], [0.16, 0], [-0.3, -0.46], [0.02, -0.46]].map(([x, y]) => new Vector2(x, y)))).rotateX(-Math.PI / 2);
    const burst = new ShapeGeometry(new Shape(Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * 6.283, r = i % 2 ? 0.34 : 0.72 + (i % 4) * 0.06; return new Vector2(Math.cos(a) * r, Math.sin(a) * r); }))).rotateX(-Math.PI / 2);
    this.#marks = {
      fill: new Stamp(hexShape(0.94), wash(theme.goldLight, 0.17)), edge: new Stamp(new PlaneGeometry(1.04, 0.1).rotateX(-Math.PI / 2), gold),
      area: new Stamp(hexShape(0.93), wash('#ffffff', 0.5)), target: new Stamp(hexShape(0.95, 0.8), ink()), change: new Stamp(hexShape(0.72, 0.5), ink()), doom: new Stamp(hexShape(0.95, 0.62), ink(theme.enemy)),
      step: new Stamp(dash, gold, 4), push: new Stamp(head, ink(), 5), plan: new Stamp(dot, ink(), 3), planEdge: new Stamp(head, ink(), 4), burst: new Stamp(burst, ink(), 4), rush: new Stamp(run, ink(theme.enemy), 3),
    };
    this.#trace = new Mesh(new BufferGeometry(), wash('#ffffff', 0.9));
    this.#trace.frustumCulled = false; this.#trace.visible = false; this.#trace.renderOrder = 4;
    this.#cursor = new Mesh(hexShape(1.02, 0.86), gold);
    this.#seat = new Mesh(hexShape(0.9, 0.76), gold);
    this.#cursor.visible = this.#seat.visible = false;
    this.root.add(this.#cursor, this.#seat, this.#trace, this.#seals.mesh, ...Object.values(this.#marks).map(m => m.mesh), ...this.#fires);
  }

  async lay(tiles: readonly TileView[]): Promise<void> {
    // Any ground may come during a fight, so all of them are cut and printed on one sheet before it starts.
    const kinds: Kind[] = [], many = <T>(n: number, make: () => T) => Array.from({ length: n }, make), d = this.#dice;
    const [, ...prints] = await Promise.all([this.#prints.plates ? this.#plates() : null, ...this.#prints.ids.map(async id => {
      const art = this.#prints.of(id);
      return { id, art, tiles: await Promise.all(many(TILES, () => cut(art.tile(d), { margin: 0.5, thick: 22, detail: 1.5, paper: art.paper ?? '#f3e4c0' }))), props: await Promise.all(art.props.map(p => Promise.all(many(CUTS, () => cut(p.draw(d), { margin: p.margin ?? 6, thick: 8, detail: Math.min(1.4, p.size * 1.3) }))))) };
    })]);
    // The player may have left while it was being cut.
    if (this.#gone) return;
    for (const p of prints) {
      this.#tileKind.set(p.id, p.tiles.map(t => kinds.push({ card: t.cards[0]! }) - 1));
      this.#propKind.set(p.id, p.props.map((cuts, k) => cuts.map(c => kinds.push({ card: c.cards[0]!, sway: p.art.props[k]!.sway, glow: p.art.props[k]!.glow ?? 0, drift: p.id === 'ground.water' ? 1 : 0 }) - 1)));
    }
    this.#batch = new Batch(kinds);
    this.root.add(this.#batch.mesh);
    for (const t of tiles) this.#put(t, !this.#prints.rests?.(t.ground));
    this.#batch.update();
    this.#kindle();
  }

  /** One more hex on the page, still `shut` or standing. */
  #put({ at, ground }: TileView, shut: boolean): Tile {
    const group = new Group(), tile: Tile = { at, ground, group, flip: new Group(), pieces: [], props: [] };
    group.position.copy(place(at));
    this.#tray.add(group);
    this.#tiles.set(hexKey(at), tile);
    this.#dress(tile, ground);
    if (shut) group.scale.setScalar(0.001); else for (const p of tile.props) p.stand(1);
    return tile;
  }

  /** Layers of cut paper under the field, like the heights on a map. */
  async #plates(): Promise<void> {
    const plate = (size: number, fill: string, edge: string) => {
      const next = chance(size * 10), points = Array.from({ length: 42 }, (_, i) => { const a = (i / 42) * Math.PI * 2, k = Math.cos((a % (Math.PI / 3)) - Math.PI / 6), r = ((400 * size * 0.866) / k) * (0.985 + next() * 0.03); return `${i ? 'L' : 'M'}${Math.round(500 + Math.cos(a) * r)} ${Math.round(500 + Math.sin(a) * r)}`; });
      return picture(1000, 1000, shape(`${points.join('')}Z`, fill, 7, edge));
    };
    await Promise.all(([[1.2, -0.3, '#2f6f68', '#174945'], [1.1, -0.22, '#d09a4c', '#8a5a22'], [1.02, -0.14, '#4b2f3c', '#2d1a20']] as const).map(async ([size, y, fill, edge]) => this.root.add(layFlat(await cut(plate(size, fill, edge), { margin: 9, thick: 9, detail: 0.9 }), y, 4.35))));
  }

  #dress(tile: Tile, ground: ContentId): void {
    const art = this.#prints.of(ground), d = this.#dice, batch = this.#batch!, known = this.#tileKind.has(ground) ? ground : 'ground.open', flip = new Group(), card = new Group();
    tile.ground = ground;
    flip.rotation.set(-Math.PI / 2, 0, (d() - 0.5) * 0.03);
    flip.scale.setScalar(2.1);
    flip.position.y = art.lift - 0.1;
    card.position.y = -100 / 215;
    flip.add(card); tile.group.add(flip);
    tile.flip = flip;
    tile.pieces = [batch.put(this.#tileKind.get(known)![Math.floor(d() * TILES)]!, card)];
    tile.props = art.props.flatMap((p, kind) => Array.from({ length: p.count }, (_, i) => {
      const spread = p.count === 1 ? (d() - 0.5) * p.spread : ((i + 0.5) / p.count - 0.5) * 2 * p.spread + (d() - 0.5) * 0.22, holder = new Group(), hinge = new Hinge(holder, -0.5);
      tile.pieces.push(batch.put(this.#propKind.get(known)![kind]![Math.floor(d() * CUTS)]!, holder));
      // Nothing on a hex stands higher than somebody in front of it could.
      holder.scale.setScalar(p.size * (0.88 + d() * 0.24) * LOW);
      hinge.root.position.set(spread * 0.86, art.lift, p.behind ? -0.5 + Math.abs(spread) * 0.25 + d() * 0.1 : ground === 'ground.water' ? -0.42 + kind * 0.4 : 0.56 - Math.abs(spread) * 0.35 + d() * 0.1);
      tile.group.add(hinge.root);
      return hinge;
    }));
  }

  /** Pieces are only followed while something on the field moves. */
  async #while<T>(work: Promise<T>): Promise<T> { this.#moving++; const done = await work; this.#moving--; if (!this.#moving) this.#batch?.settle(); return done; }

  open(from: Hex = { q: 0, r: 0 }): Promise<unknown> {
    const o = place(from);
    return this.#while(Promise.all([...this.#tiles.values()].filter(t => t.group.scale.x < 1).map(async t => {
      await this.#stage.clock.wait(100 + (Math.hypot(t.group.position.x - o.x, t.group.position.z - o.z) + 1) * 34);
      await this.#rise(t);
    })));
  }
  async #rise(t: Tile): Promise<void> {
    const clock = this.#stage.clock;
    await clock.tween(320, k => { t.group.scale.setScalar(Math.max(0.001, k)); t.group.position.y = (1 - k) * 0.9; }, ease.back);
    await Promise.all(t.props.map((p, i) => p.rise(clock, 560, i * 40)));
  }

  async change(at: Hex, ground: ContentId): Promise<void> {
    const tile = this.#tiles.get(hexKey(at));
    await this.#while(tile ? this.#change(tile, ground) : this.#rise(this.#put({ at, ground }, true)));
  }
  async #change(tile: Tile, ground: ContentId): Promise<void> {
    const clock = this.#stage.clock, { props, pieces, flip } = tile;
    for (const p of pieces) p.awake = true;
    for (const p of props) void p.fall(clock, 120);
    await clock.tween(120, k => { tile.group.position.y = k * 0.55; flip.rotation.x = -Math.PI / 2 - (k * Math.PI) / 2; }, ease.out);
    for (const p of pieces) p.remove();
    for (const p of props) p.root.removeFromParent();
    flip.removeFromParent();
    this.#dress(tile, ground);
    this.#kindle();
    const fresh = tile.flip;
    await Promise.all([clock.tween(210, k => { tile.group.position.y = (1 - k) * 0.55; fresh.rotation.x = -Math.PI + (k * Math.PI) / 2; }, ease.out), ...tile.props.map((p, i) => p.rise(clock, 460, 60 + i * 35))]);
  }

  /** Puts the few real lights where the fire is, and lets every burning hex give off sparks. */
  #kindle(): void {
    const burning = [...this.#tiles.values()].filter(t => this.#prints.of(t.ground).light);
    for (const t of this.#tiles.values()) this.#sparks?.smoulder(hexKey(t.at), this.#prints.of(t.ground).light ? place(t.at, 0.3) : null);
    this.#fires.forEach((light, i) => {
      const group = burning.filter((_, j) => j % this.#fires.length === i);
      light.userData.power = group.length ? 3.2 + Math.min(6, group.length) * 0.9 : 0;
      if (group.length) light.position.copy(group.reduce((sum, t) => sum.add(t.group.position), new Vector3()).divideScalar(group.length)).setY(1.1);
    });
  }

  doom(marks: readonly { hexes: readonly Hex[]; from: Hex | null }[]): void {
    this.#marks.doom.set(marks.flatMap(m => m.hexes).map(h => new Matrix4().setPosition(place(h, 0.18))));
    this.#marks.rush.set(marks.flatMap(({ hexes, from }) => {
      if (!from || !hexes.length) return [];
      const way = place(hexes[0]!).sub(place(from)), turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-way.z, way.x));
      return hexes.map(h => new Matrix4().compose(place(h, 0.2), turn, new Vector3(1, 1, 1)));
    }));
  }

  mark(m: Marks): void {
    const flat = (h: Hex, y: number, scale = 1) => new Matrix4().compose(place(h, y), new Quaternion(), new Vector3(scale, 1, scale));
    const inside = new Set(m.reach.map(hexKey)), edges: Matrix4[] = [], k = this.#marks;
    for (const h of m.reach) [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]].forEach(([q, r]) => {
      const beyond = { q: h.q + q!, r: h.r + r! };
      if (inside.has(hexKey(beyond)) || (m.active && sameHex(beyond, m.active))) return;
      const a = place(h), b = place(beyond), way = b.clone().sub(a);
      edges.push(turned(a.add(way.clone().multiplyScalar(0.5)).setY(0.19), Math.atan2(-way.z, way.x) + Math.PI / 2));
    });
    k.fill.set(m.reach.map(h => flat(h, 0.165)));
    k.edge.set(edges);
    k.target.set(m.targets.map(h => flat(h, 0.19)));
    k.area.set(m.area.map(h => flat(h, 0.17)));
    k.change.set(m.grounds.map(g => flat(g.at, 0.2)), m.grounds.map(g => groundOf(g.ground).light?.colour ?? groundOf(g.ground).chip));
    const ink = new Color(m.ink).multiplyScalar(1.25);
    for (const s of [k.target, k.area, k.push, k.burst]) s.material.color = ink;
    const tip = (path: readonly Hex[], scale: number, at = 0.82) => { const a = place(path.at(-2)!, 0.225), b = place(path.at(-1)!, 0.225); return turned(a.clone().lerp(b, at), Math.atan2(-(b.z - a.z), b.x - a.x), scale); };
    k.step.set(along(m.path, 3));
    const thrown = m.throws.filter(t => t.path.length > 1);
    k.push.set(thrown.map(t => tip(t.path, 1.9, 0.5)));
    k.burst.set(m.throws.flatMap(t => (t.into ? [new Matrix4().setPosition(place(t.path.at(-1)!, 0.23).lerp(place(t.into, 0.23), 0.5))] : [])));
    // A plan: dots along the walk, the walker's face where it stops, an arrow on to its target.
    const plans = m.plans.map(p => ({ ...p, end: p.path.at(-1)! }));
    // A guess has lost its red, and has more paper between the dots.
    // One of the player's own who goes its own way has the colour of its side, until it means a friend.
    const tone = (p: { sure: boolean; side: string; friend: boolean }) => (p.side === 'warband' && !p.friend ? this.#theme.warbandDeep : p.sure ? this.#theme.enemy : this.#theme.inkSoft);
    const dots = plans.flatMap(p => [...along(p.path, p.sure ? 5 : 3), ...(p.target && !sameHex(p.target, p.end) ? along([p.end, p.target], p.sure ? 4 : 2.5, 0.3) : [])].map(at => ({ at, ink: tone(p) }))), aims = plans.filter(p => p.target && !sameHex(p.target, p.end));
    k.plan.set(dots.map(d => d.at), dots.map(d => d.ink));
    k.planEdge.set(aims.map(p => { const a = place(p.end, 0.225), b = place(p.target!, 0.225); return turned(b.clone().lerp(a, 0.62 / a.distanceTo(b)), Math.atan2(-(b.z - a.z), b.x - a.x), 1.35); }), aims.map(tone));
    this.#seals.set([...plans.filter(p => p.path.length > 1).map(p => ({ at: place(p.end, 0.24), kind: p.kind, side: p.side, size: p.sure ? 1.15 : 0.9 })), ...thrown.map(t => ({ at: place(t.path.at(-1)!, 0.245), kind: t.kind, side: t.side, size: 1.3 }))], side => (side === 'enemy' ? this.#theme.enemy : this.#theme.warband));
    this.#draw(m.shape, ink);
    this.#cursor.visible = !!m.cursor; this.#seat.visible = !!m.active;
    if (m.cursor) { const p = place(m.cursor, 0.24); if (!this.#cursor.userData.seen) this.#cursor.position.copy(p); this.#cursor.userData.seen = true; this.#want.copy(p); }
    if (m.active) this.#seat.position.copy(place(m.active, 0.2));
  }

  /** The blow as one brush line on the page: straight, curved, jagged or wavy. */
  #draw(shape: Marks['shape'], ink: Color): void {
    this.#trace.visible = !!shape && shape.through.length > 0;
    if (!shape || !shape.through.length) return;
    const from = place(shape.from), points: Vector3[] = [], y = 0.235;
    if (shape.kind === 'arc') {
      const turn = (h: Hex) => { const p = place(h).sub(from); return Math.atan2(p.z, p.x); }, middle = turn(shape.through[0]!), off = (h: Hex) => { const d = turn(h) - middle; return Math.atan2(Math.sin(d), Math.cos(d)); };
      const turns = shape.through.map(off), far = place(shape.through[0]!).distanceTo(from), a = Math.min(...turns) - 0.34, b = Math.max(...turns) + 0.34;
      for (let i = 0; i <= 36; i++) { const t = middle + a + ((b - a) * i) / 36; points.push(new Vector3(from.x + Math.cos(t) * far, y, from.z + Math.sin(t) * far)); }
    } else {
      const stops = [from, ...shape.through.map(h => place(h))];
      stops.slice(1).forEach((b, i) => { const a = stops[i]!, way = b.clone().sub(a), side = new Vector3(-way.z, 0, way.x).normalize(), n = shape.kind === 'line' ? 2 : 10; for (let j = i ? 1 : 0; j <= n; j++) { const t = (i || shape.kind === 'line' ? 0 : 0.16) + (j / n) * (i || shape.kind === 'line' ? 1 : 0.84); points.push(a.clone().addScaledVector(way, t).addScaledVector(side, shape.kind === 'chain' ? (j % 2 ? 0.17 : -0.17) * (j % n ? 1 : 0) : shape.kind === 'rope' ? Math.sin(t * 12) * 0.14 * Math.sin(t * Math.PI) : 0).setY(y)); } });
    }
    const wide = shape.kind === 'chain' ? 0.1 : shape.kind === 'rope' ? 0.09 : 0.2, at: number[] = [], index: number[] = [];
    points.forEach((p, i) => { const a = points[Math.max(0, i - 1)]!, b = points[Math.min(points.length - 1, i + 1)]!, way = b.clone().sub(a).normalize(), k = shape.kind === 'chain' || shape.kind === 'rope' ? 1 : 0.25 + 0.75 * Math.min(1, (i / (points.length - 1)) * 2.2); at.push(p.x - way.z * wide * k, p.y, p.z + way.x * wide * k, p.x + way.z * wide * k, p.y, p.z - way.x * wide * k); if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1); });
    const end = points.at(-1)!, before = points.at(-2)!, way = end.clone().sub(before).normalize(), n = at.length / 3, tip = end.clone().addScaledVector(way, 0.42);
    at.push(end.x - way.z * 0.36, y, end.z + way.x * 0.36, end.x + way.z * 0.36, y, end.z - way.x * 0.36, tip.x, y, tip.z);
    index.push(n, n + 2, n + 1);
    this.#trace.geometry.dispose();
    this.#trace.geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(at), 3)).setIndex(index);
    this.#trace.material.color = ink;
    (this.#trace.material).side = 2;
  }

  update(dt: number, now: number): void {
    const calm = this.#stage.clock.calm ? 0.2 : 1;
    if (this.#moving) this.#batch?.update();
    for (const [i, l] of this.#fires.entries()) l.intensity = ((l.userData.power as number | undefined) ?? 0) * (0.86 + 0.1 * Math.sin(now * 11 + i * 2) + 0.07 * Math.sin(now * 27 + i));
    this.#cursor.position.lerp(this.#want, 1 - Math.exp(-dt * 26));
    const beat = 1 + Math.sin(now * 4.4) * 0.025 * calm;
    this.#cursor.scale.set(beat, 1, beat);
    this.#gold.emissiveIntensity = 0.72 + Math.sin(now * 2.6) * 0.14 * calm;
    this.#marks.area.material.opacity = 0.46 + Math.sin(now * 5) * 0.12 * calm;
    for (const s of [this.#marks.doom, this.#marks.rush]) s.material.color.set(this.#theme.enemy).multiplyScalar(1.25 + Math.sin(now * 5) * 0.45 * calm);
  }
  dispose(): void {
    this.#gone = true;
    this.#batch?.dispose();
    for (const m of Object.values(this.#marks)) m.dispose();
    for (const m of [this.#trace, this.#cursor, this.#seat]) m.geometry.dispose();
    for (const light of this.#fires) light.dispose();
    this.#trace.material.dispose(); this.#gold.dispose(); this.#seals.dispose();
  }
}
