import { Stamp } from '#board';
import { chance, type } from '#kit';
import type { MapView } from '#port';
import { compass, paint, place, sketch, Tome, type Layer, type Stage } from '#stage';
import { BoxGeometry, Group, InstancedMesh, Light, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3, type CanvasTexture } from 'three';
import { blanks, hexOf } from './chart.ts';

/** Paper left around the land, in world units. */
const RIM = 2.6, TOP = 0.02;
/** How many times larger the desk is than under a book. */
const DESK = 2.6;
const pencil = '#8b8791';

export interface Extent { left: number; right: number; top: number; bottom: number }
/** The room the hexes of a land take on the page. */
export const extentOf = (map: MapView): Extent => ({ left: -0.87, right: Math.sqrt(3) * map.wide, top: -1, bottom: 1.5 * (map.rows.length - 1) + 1 });

/** The page folded out of the book on which the land is drawn. Where nobody has been there is only paper: a pencilled net of
 *  hexes, and the words that say so. */
export class Sheet implements Layer {
  readonly root = new Group();
  /** Its table, its candle and the dust in the light are those of every book. */
  readonly desk: Tome;
  readonly #net: Stamp;
  readonly #words = new Group();
  readonly #say: string;

  constructor(stage: Stage, map: MapView, say: string) {
    this.desk = new Tome(stage.clock, false);
    this.#say = say;
    const { left, right, top, bottom } = extentOf(map), wide = right - left + RIM * 2, high = bottom - top + RIM * 2, middle = new Vector3((left + right) / 2, 0, (top + bottom) / 2);
    this.desk.root.position.copy(middle); this.desk.root.scale.setScalar(DESK);
    const cover = new Mesh(new BoxGeometry(wide * 0.52, 0.5, high + 3.4), new MeshStandardMaterial({ color: '#5b1a2c', roughness: 0.62 })), block = new Mesh(new BoxGeometry(wide * 0.49, 0.9, high + 1.6), new MeshStandardMaterial({ color: '#cdb487', roughness: 1 }));
    cover.position.copy(middle).setY(-1.35); block.position.copy(middle).setY(-0.7);
    const page = new Mesh(new BoxGeometry(wide, 0.1, high), new MeshStandardMaterial({ map: paint(print(wide, high, map).canvas), roughness: 0.97 }));
    page.position.copy(middle).setY(TOP - 0.05);
    for (const m of [cover, block, page]) { m.receiveShadow = true; m.castShadow = m !== page; }
    this.#net = new Stamp(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: net(), transparent: true, depthWrite: false }), 1);
    this.root.add(this.desk.root, cover, block, page, this.#net.mesh, this.#words);
  }

  /** Draws the net and the words anew where there is still nothing else. */
  show(map: MapView): void {
    const turn = new Quaternion(), one = new Vector3(1, 1, 1), up = new Vector3(0, 1, 0);
    this.#net.set(map.ages.flatMap((age, i) => (age < 0 ? [new Matrix4().compose(place(hexOf(i, map.wide), TOP + 0.02), turn.clone().setFromAxisAngle(up, ((i * 7) % 6) * (Math.PI / 3)), one)] : [])));
    this.#wipe();
    for (const { at, far } of blanks(map, 4, 3)) {
      const wide = Math.min(13, far * 2 * 1.5), { canvas } = written(this.#say), mesh = new Mesh(new PlaneGeometry(wide, (wide * canvas.height) / canvas.width).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: paint(canvas), transparent: true, depthWrite: false }));
      mesh.position.copy(place(at, TOP + 0.03)); mesh.rotation.y = 0.04; mesh.renderOrder = 2;
      this.#words.add(mesh);
    }
  }
  #wipe(): void { for (const m of this.#words.children.splice(0) as Mesh<PlaneGeometry, MeshBasicMaterial>[]) { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); } }

  update(dt: number, now: number): void { this.desk.update(dt, now); }
  /** All of it was made for this page, its desk too. */
  dispose(): void {
    this.#wipe(); this.#net.dispose();
    this.root.traverse(o => {
      const { geometry, material } = o as Mesh;
      geometry?.dispose();
      for (const m of [material ?? []].flat() as MeshStandardMaterial[]) { m.map?.dispose(); m.dispose(); }
      if (o instanceof Light || o instanceof InstancedMesh) o.dispose();
    });
  }
}

/** Words in pencil. */
function written(text: string) {
  const font = `700 110px ${type.display}`, probe = sketch(8, 8);
  probe.font = font;
  const c = sketch(Math.ceil(probe.measureText(text).width) + 40, 170);
  c.font = font; c.fillStyle = pencil; c.textBaseline = 'middle'; c.globalAlpha = 0.85;
  c.fillText(text, 20, 84);
  c.globalAlpha = 0.8; c.strokeStyle = pencil; c.lineWidth = 4; c.beginPath(); c.moveTo(24, 150); c.bezierCurveTo(c.canvas.width * 0.3, 140, c.canvas.width * 0.6, 160, c.canvas.width - 30, 146); c.stroke();
  return c;
}

/** One hex of the net: a light pencil line drawn twice, as a hand does. */
function net(): CanvasTexture {
  const c = sketch(256, 256), next = chance(9);
  c.strokeStyle = pencil; c.lineWidth = 2.4; c.lineCap = 'round';
  for (const [far, alpha] of [[121, 0.5], [117, 0.28]] as const) {
    c.globalAlpha = alpha;
    for (let i = 0; i < 6; i++) {
      const at = (k: number, slip: number) => { const a = Math.PI / 6 + (k * Math.PI) / 3; return [128 + Math.cos(a) * far + (next() - 0.5) * slip, 128 + Math.sin(a) * far + (next() - 0.5) * slip] as const; };
      c.beginPath(); c.moveTo(...at(i, 3)); c.lineTo(...at(i + 1, 3)); c.stroke();
    }
  }
  return paint(c.canvas);
}

/** The bare page: where it was folded, its frame, and the name of the land. */
function print(wide: number, high: number, map: MapView) {
  const w = 4096, k = w / wide, h = Math.round(high * k), c = sketch(w, h), next = chance(map.name.length + 5), rim = RIM * k;
  c.fillStyle = '#efe7d6'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(${next() < 0.5 ? '255,252,242' : '196,178,146'},${next() * 0.16})`; c.beginPath(); c.ellipse(next() * w, next() * h, 90 + next() * 300, 60 + next() * 200, next() * 3, 0, 7); c.fill(); }
  const fold = (x1: number, y1: number, x2: number, y2: number, across: boolean) => {
    const g = across ? c.createLinearGradient(x1 - 60, 0, x1 + 60, 0) : c.createLinearGradient(0, y1 - 60, 0, y1 + 60);
    g.addColorStop(0, 'rgba(120,96,70,0)'); g.addColorStop(0.47, 'rgba(120,96,70,.2)'); g.addColorStop(0.5, 'rgba(90,66,48,.42)'); g.addColorStop(0.53, 'rgba(255,252,240,.6)'); g.addColorStop(1, 'rgba(255,252,240,0)');
    c.fillStyle = g; if (across) c.fillRect(x1 - 60, y1, 120, y2 - y1); else c.fillRect(x1, y1 - 60, x2 - x1, 120);
  };
  for (const x of [0.25, 0.5, 0.75]) fold(w * x, 0, w * x, h, true);
  fold(0, h / 2, w, h / 2, false);
  c.strokeStyle = '#7b2b3c'; c.lineWidth = 11; c.strokeRect(rim * 0.42, rim * 0.42, w - rim * 0.84, h - rim * 0.84);
  c.strokeStyle = '#b98a33'; c.lineWidth = 5; c.strokeRect(rim * 0.56, rim * 0.56, w - rim * 1.12, h - rim * 1.12);
  c.font = `700 ${Math.round(rim * 0.78)}px ${type.display}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const name = c.measureText(map.name).width + rim;
  c.fillStyle = '#efe7d6'; c.fillRect(w / 2 - name / 2, h - rim, name, rim * 0.9);
  c.fillStyle = '#4a3550'; c.fillText(map.name, w / 2, h - rim * 0.48);
  compass(c, w - rim * 0.52, rim * 0.52, rim * 0.44);
  return c;
}
