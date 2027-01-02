import { books, candle, dressed, figureOf, foil, goodPicture, heldBy, homeOf, inkedOf, inkwell, lantern, planks, pressBar, pressFrame, pressPlate, vellum, type Outfit } from '#art';
import { chance, ease, type Synth } from '#kit';
import { assemble, cut, extent, Hinge, layFlat, paint, Puppet, sketch, Tome, type Stage, type Stand, type Vfx } from '#stage';
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, RepeatWrapping, Vector3, type Texture } from 'three';

const FLOOR = -0.14, SIZE = 1.25, BED = FLOOR + 128 / 215 * SIZE, TOP = BED + 3.3, Z = 0.25, INK = '#5a3324';
/** Where somebody stands who only watches, or waits for a star. */
const BESIDE = new Vector3(-3.75, FLOOR, 1.5);
export interface Laid { id: string; kind: string; outfit: Outfit }
interface Sheet { who: Laid; puppet: Puppet; print: Mesh<PlaneGeometry, MeshBasicMaterial>; at: Vector3; tall: number; size: number; up: number; seed: number }

const prints = new Map<string, Promise<Texture>>();
function textureOf(picture: string, n = 512): Promise<Texture> {
  let t = prints.get(picture);
  if (!t) prints.set(picture, (t = (async () => { const image = new Image(); image.src = `data:image/svg+xml,${encodeURIComponent(picture)}`; await image.decode(); const c = sketch(n, n), k = n / Math.max(image.width, image.height), w = image.width * k, h = image.height * k; c.drawImage(image, (n - w) / 2, n - h, w, h); return paint(c.canvas); })()));
  return t;
}
const smooth = (k: number) => { const u = Math.min(1, Math.max(0, k)); return u * u * (3 - 2 * u); };

/** The bookbinder's press on its bench. People lie down in it by themselves before the plate comes; what was two is one sheet then. */
export class Bench extends Tome {
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #sound: Synth;
  readonly #hinges: [Hinge, number][] = [];
  readonly #plate = new Group();
  readonly #bar = new Group();
  #screw: Mesh<CylinderGeometry, MeshStandardMaterial> | null = null;
  readonly #lamp = new PointLight('#ffc27a', 0, 15, 1.35);
  /** What shines out from under the plate. */
  readonly #under = new PointLight('#ffd27a', 0, 8, 1.4);
  #laid: Sheet[] = [];
  #goods: { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; key: string }[] = [];
  #watcher: { key: string; puppet: Puppet } | null = null;
  #born: { puppet: Puppet; tall: number } | null = null;
  #star: Group | null = null;
  #p = 0;
  #lift = 0;
  #shake = 0;
  #hurried = false;

  constructor(stage: Stage, vfx: Vfx, sound: Synth) {
    super(stage.clock);
    this.#stage = stage; this.#vfx = vfx; this.#sound = sound;
    stage.mood({ sun: '#ffd9a8', power: 1.5, from: [-7, 9, 8], sky: '#a88f9a', ground: '#3a2430', fill: 0.85, rim: '#ffc98a', shade: '#2a1830' });
    this.candle = 0.5;
    this.#lamp.position.set(-3.4, 4.4, 3.2); this.#under.position.set(0, BED + 0.35, Z + 1.6);
    this.root.add(this.#lamp, this.#under, this.#plate, this.#bar);
  }

  async load(): Promise<void> {
    const d = chance(83), wall: Stand[] = [
      { picture: planks(d), x: -4.5, z: -4.6, size: 1.75 }, { picture: planks(d), x: 6.2, z: -4.65, size: 1.75 }, { picture: books(), x: -4.9, z: -2.7, size: 1, turn: 0.1 }, { picture: books(), x: 5.6, z: -3.1, size: 1.15, turn: -0.16 }, { picture: candle(), x: 4.3, z: -1.2, size: 0.72, glow: 0.1 }, { picture: inkwell(), x: 5.6, z: 0.5, size: 0.72, turn: -0.2 },
      { picture: lantern(true), x: -3.5, z: 0.1, y: 4.1, size: 1, hang: true, glow: 1.3 },
    ];
    const [frame, plate, bar, sheet] = await Promise.all([cut(pressFrame(), { thick: 16, margin: 5, detail: 1.3 }), cut(pressPlate(), { thick: 14, margin: 4, detail: 1.4 }), cut(pressBar(), { thick: 16, margin: 3, detail: 1.4 }), cut(vellum(d), { thick: 4, margin: 1, detail: 1.2 }), this.furnish(wall)]);
    const back = assemble(frame).group, hinge = new Hinge(back, -0.01); back.scale.setScalar(SIZE); hinge.root.position.set(0, FLOOR, Z - 0.75); this.root.add(hinge.root); this.#hinges.push([hinge, 120]);
    const oak = new MeshStandardMaterial({ color: '#7d5030', roughness: 0.85 }), iron = this.#thread(), box = (w: number, h: number, l: number) => { const m = new Mesh(new BoxGeometry(w, h, l), oak); m.castShadow = m.receiveShadow = true; return m; };
    const bed = box(4.7, 0.2, 2.1); bed.position.set(0, BED - 0.11, Z + 0.1); this.root.add(bed);
    for (const x of [-2, 2]) { const leg = box(0.4, BED - FLOOR - 0.2, 0.4); leg.position.set(x, (BED + FLOOR - 0.2) / 2, Z + 0.85); this.root.add(leg); }
    const page = layFlat(sheet, BED, 1.22); page.position.z += Z + 0.15; this.root.add(page);
    const body = box(3.72, 0.5, 1.75), front = assemble(plate).group; body.position.y = 0.3; front.scale.setScalar(1.06); front.position.set(0, 0, 0.9); this.#plate.add(body, front);
    this.#screw = new Mesh(new CylinderGeometry(0.17, 0.17, 3.9, 20, 1, true), iron); this.#screw.position.y = 2.5; this.#plate.add(this.#screw);
    const handle = assemble(bar).group; handle.position.set(0, -40 / 215, 0); handle.scale.setScalar(1.05); this.#bar.add(handle);
    this.turn(0);
  }
  #thread(): MeshStandardMaterial {
    const c = sketch(64, 64); c.fillStyle = '#aab4bd'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#1b1830'; c.lineWidth = 9; for (const y of [-32, 32, 96]) { c.beginPath(); c.moveTo(-4, y + 20); c.lineTo(68, y - 20); c.stroke(); } c.strokeStyle = '#f1f5f7'; c.lineWidth = 4; for (const y of [-32, 32, 96]) { c.beginPath(); c.moveTo(-4, y + 30); c.lineTo(68, y - 10); c.stroke(); }
    const map = paint(c.canvas); map.wrapS = map.wrapT = RepeatWrapping; map.repeat.set(2, 11); return new MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.3 });
  }

  async #puppet(who: Laid, size: number, facing: 1 | -1, seed: number): Promise<{ puppet: Puppet; tall: number; size: number }> {
    const art = figureOf(heldBy({ kind: who.kind, weapon: null, worn: who.outfit as never })), cutout = await cut(dressed(who.kind, who.outfit), { thick: 10, detail: 1.5 }), e = art.stands ?? extent(cutout), s = Math.min(art.size * size, (2.1 * size) / (e.right - e.left), (2.95 * size) / e.top), puppet = new Puppet(cutout, { size: s, hover: art.hover, sway: art.sway, seed, facing, middle: (e.left + e.right) / 2 }, this.#stage.clock);
    puppet.stand(0); this.root.add(puppet.root);
    return { puppet, tall: e.top * s + art.hover, size: s };
  }

  /** Who stands on the sheet now. Those who stay keep their place; the others step down. */
  async lay(people: readonly Laid[]): Promise<void> {
    const gone = this.#laid.filter(s => !people.some(p => p.id === s.who.id)), kept = this.#laid.filter(s => !gone.includes(s)), n = people.length, small = n > 2 ? Math.max(0.42, 1.25 / Math.sqrt(n)) : 1;
    for (const s of gone) void this.#stage.clock.tween(260, k => { s.up = Math.min(s.up, 1 - k); }).then(() => this.#drop(s));
    this.#laid = (await Promise.all(people.map(async (who, i) => {
      const at = n > 2 ? new Vector3(((i + 0.5) / n - 0.5) * 3.7, BED + 0.02, Z + (i % 2 ? -0.28 : 0.35)) : new Vector3(n === 1 ? 0 : i ? 0.95 : -0.95, BED + 0.02, Z + 0.1), had = kept.find(s => s.who.id === who.id);
      if (had && n <= 2) { had.at = at; had.puppet.root.scale.setScalar(1); return had; }
      if (had) this.#drop(had);
      const { puppet, tall, size } = await this.#puppet(who, small, n === 2 && i === 1 ? -1 : 1, i * 2.3 + 1), side = tall * 1.05, print = new Mesh(new PlaneGeometry(side, side).translate(0, side / 2, 0), new MeshBasicMaterial({ map: await textureOf(inkedOf(who.kind, INK)), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
      print.rotation.x = -Math.PI / 2; if (n === 2 && i === 1) print.scale.x = -1; print.renderOrder = 1; this.root.add(print);
      const s: Sheet = { who, puppet, print, at, tall, size, up: had ? 1 : 0, seed: i };
      if (!had) void this.#stage.clock.tween(560, k => { s.up = k; }, ease.spring);
      return s;
    }))).filter(s => s !== null);
  }
  #drop(s: Sheet): void { s.puppet.dispose(); s.print.removeFromParent(); s.print.geometry.dispose(); s.print.material.dispose(); }

  /** What makes a trait sure lies before them like a pressed flower; what is missing shows only where it would lie. */
  async things(goods: readonly { id: string; here: boolean }[]): Promise<void> {
    const want = goods.slice(0, 8).map((g, i) => ({ ...g, key: `${g.id} ${g.here} ${i} ${Math.min(8, goods.length)}` }));
    for (const g of this.#goods.filter(g => !want.some(w => w.key === g.key))) { g.mesh.removeFromParent(); g.mesh.geometry.dispose(); g.mesh.material.dispose(); }
    const had = this.#goods.filter(g => want.some(w => w.key === g.key));
    this.#goods = await Promise.all(want.map(async (w, i) => {
      const old = had.find(g => g.key === w.key);
      if (old) return old;
      const mesh = new Mesh(new PlaneGeometry(0.8, 0.8), new MeshBasicMaterial({ map: await textureOf(goodPicture(w.id), 256), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, ...(w.here ? {} : { color: '#5a3324' }) })), x = (i - (want.length - 1) / 2) * 0.78;
      mesh.rotation.set(-Math.PI / 2, 0, (i % 2 ? 1 : -1) * 0.2); mesh.position.set(x, BED + 0.03, Z + 0.86); mesh.renderOrder = 2; this.root.add(mesh);
      void this.#stage.clock.tween(420, k => { mesh.position.y = BED + 0.03 + (1 - k) * 0.9; mesh.material.opacity = (w.here ? 1 : 0.16) * Math.min(1, k); }, ease.out);
      return { mesh, key: w.key };
    }));
  }

  /** Somebody beside the press, who waits for a star. */
  async beside(who: Laid | null): Promise<void> {
    const key = who ? `${who.id} ${who.kind}` : '';
    if (this.#watcher?.key === key) return;
    this.#watcher?.puppet.dispose(); this.#watcher = null;
    if (!who) return;
    const { puppet } = await this.#puppet(who, 1.06, 1, 7); puppet.root.position.copy(BESIDE); this.#watcher = { key, puppet };
    void this.#stage.clock.tween(600, k => puppet.stand(k), ease.spring);
  }

  /** How far the screw is turned: 0 stands open, 1 is shut. One after another they lie down; then the prints come together; the last
   *  quarter only brings the plate down. */
  turn(p: number): void {
    this.#p = p;
    const n = this.#laid.length;
    this.#laid.forEach((s, i) => { const each = 0.52 / Math.max(1, n), down = smooth((p - 0.04 - i * each) / Math.max(0.16, each)); s.up = this.#lift ? s.up : Math.min(1, 1 - down); s.print.material.opacity = 0.9 * down * (n > 2 ? 1 - 0.7 * smooth((p - 0.6) / 0.3) : 1); });
  }
  /** Where the plate hangs, over the sheet. */
  get #gap(): number { const p = this.#p; return (1 - this.#lift) * ((1 - smooth(p / 0.78)) * (TOP - BED - 0.5) + (1 - smooth((p - 0.7) / 0.3)) * 0.5) + this.#lift * (TOP - BED); }

  /** The plates have met. Silence; then the plate goes up. What lies there is no longer what went in. */
  async part(): Promise<void> {
    const { clock } = this.#stage;
    this.#play('press'); this.#shake = 1; this.#stage.look({});
    this.#vfx.dust(new Vector3(-1.6, BED, Z + 1.1), 7, 0.8); this.#vfx.dust(new Vector3(1.6, BED, Z + 1.1), 7, 0.8);
    await clock.wait(1150);
  }
  /** Somebody stands up out of the sheet who was in neither. */
  async rise(who: Laid, of: readonly string[]): Promise<void> {
    const { clock } = this.#stage, { puppet, tall } = await this.#puppet(who, 1.02, 1, 3);
    puppet.root.position.set(0, BED + 0.02, Z + 0.1); this.#born = { puppet, tall };
    for (const s of this.#laid) s.puppet.root.visible = false;
    void this.things([]);
    this.#play('unfold'); await clock.tween(1100, k => { this.#lift = k; }, ease.inOut);
    await clock.wait(320); this.#play('crown');
    const inks = of.map(k => homeOf(k).ink);
    for (const [i, ink] of inks.entries()) this.#vfx.sparks(new Vector3(i ? 0.8 : -0.8, BED + 0.3, Z + 0.3), ink, 26, 1.3);
    this.#vfx.light(new Vector3(0, BED + 1, Z + 1.4), '#ffe08a', 46, 1500);
    await clock.tween(1000, k => puppet.stand(k), ease.spring);
    this.#vfx.scraps(new Vector3(0, BED + 1.4, Z + 0.4), [...inks, '#f6e9c8'], 26, 1.1);
    void puppet.pose({ lean: 6, head: -5, arm: 14 }, 240).then(() => puppet.pose({}, 520, ease.back));
    // The prints of both stay on the sheet for a while.
    void clock.tween(5200, k => { for (const s of this.#laid) s.print.material.opacity = 0.9 - 0.62 * k; });
  }
  /** A star of gold leaf lies where they lay, and goes to whom it was made for. */
  async strike(): Promise<void> {
    const { clock } = this.#stage, leaf = assemble(await cut(foil(), { thick: 5, margin: 2, detail: 2 }), { glow: 0.5 }).group, holder = new Group(), from = new Vector3(0, BED + 0.1, Z + 0.3), to = BESIDE.clone().add(new Vector3(0.1, 2.9, 0.2));
    leaf.position.y = -60 / 215; holder.add(leaf); holder.position.copy(from); holder.scale.setScalar(1.5); this.root.add(holder); this.#star = holder;
    for (const s of this.#laid) { s.puppet.root.visible = false; s.print.material.opacity = 0; }
    this.#play('unfold'); await clock.tween(460, k => { this.#lift = k; }, ease.out);
    this.#vfx.sparks(from, '#ffe08a', 18, 0.9); this.#play('lift');
    await clock.tween(620, k => { holder.position.lerpVectors(from, to, k); holder.position.y += Math.sin(Math.PI * k) * 0.9; holder.rotation.y = k * Math.PI * 2; holder.scale.setScalar(1.5 - 0.7 * k); }, ease.inOut);
    this.#play('bloom'); this.#vfx.sparks(to, '#ffe08a', 26, 1); const w = this.#watcher?.puppet; if (w) void w.pose({ lean: 5, head: -6, arm: 20 }, 200).then(() => w.pose({}, 460, ease.back));
    await clock.tween(420, k => { holder.scale.setScalar(Math.max(0.01, 0.8 * (1 - k))); holder.position.y = to.y - k * 0.9; });
    holder.removeFromParent(); this.#star = null;
  }
  /** The bench is empty again. */
  clear(): void { for (const s of this.#laid) this.#drop(s); this.#laid = []; this.#born?.puppet.dispose(); this.#born = null; this.#lift = 0; this.#star?.removeFromParent(); this.turn(0); this.#hurried = false; this.#stage.clock.hurry = 1; }

  /** The middle of somebody on the bench, for words that lie on them. */
  get chest(): Vector3 { const b = this.#born; return new Vector3(0, BED + (b ? b.tall * 0.42 : 1), Z + 0.3); }
  hurry(): void { this.#hurried = true; this.#stage.clock.hurry = 16; }
  #play(...cue: Parameters<Synth['play']>): void { if (!this.#hurried) this.#sound.play(...cue); }

  override open(): Promise<unknown> { for (const [h, wait] of this.#hinges) void h.rise(this.#stage.clock, 900, wait); void this.#stage.clock.tween(1100, k => { this.#lamp.intensity = 30 * k; }); return super.open(); }
  override update(dt: number, now: number): void {
    super.update(dt, now);
    const { calm } = this.#stage.clock, gap = this.#gap, turns = (TOP - BED - gap) * 2.1, last = smooth((this.#p - 0.72) / 0.28) * (1 - this.#lift);
    this.#shake = Math.max(0, this.#shake - dt * 2.6);
    const tremble = calm ? 0 : Math.sin(now * 61) * 0.02 * this.#shake + Math.sin(now * 23) * 0.006 * last;
    this.#plate.position.set(tremble, BED + 0.05 + gap, Z + 0.1); this.#plate.rotation.y = 0;
    if (this.#screw) { this.#screw.material.map!.offset.set(turns * 0.5, 0); this.#screw.rotation.y = turns * Math.PI; }
    this.#bar.position.set(0, FLOOR + 4.02 * SIZE + 0.14 + Math.min(0.5, gap * 0.16), Z + 0.1); this.#bar.rotation.y = turns * Math.PI;
    // The deeper the screw, the darker the shop: in the end only the sheet has light.
    this.#stage.dim = Math.max(0, 0.5 * last + (this.#lift ? 0.5 * (1 - this.#lift) : 0));
    this.#under.intensity = last * 20 + this.#shake * 50 + (this.#born ? 9 : 0); this.#lamp.position.x = -3.4 + (calm ? 0 : Math.sin(now * 0.9) * 0.12);
    const near = smooth((this.#p - 0.52) / 0.26);
    for (const s of this.#laid) {
      const two = this.#laid.length === 2, x = two ? s.at.x * (1 - near * 0.93) : s.at.x * (1 - near * 0.6);
      s.puppet.root.position.set(s.at.x, s.at.y, s.at.z); if (!this.#born) s.puppet.stand(s.up); s.puppet.update(now);
      s.print.position.set(x, BED + 0.022 + s.seed * 0.002, Z + 0.1 + s.tall * 0.42);
    }
    this.#watcher?.puppet.update(now); this.#born?.puppet.update(now);
  }
  dispose(): void { for (const s of this.#laid) this.#drop(s); this.#watcher?.puppet.dispose(); this.#born?.puppet.dispose(); }
}
/** What must be in sight: the whole press, whoever stands next to it as well, or only who has come out of it. */
export const seenHere = (what: 'press' | 'beside' | 'born'): Vector3[] => (what === 'born' ? [[-1.75, BED - 0.5, Z + 1], [1.75, BED - 0.5, Z + 1], [-1.75, BED + 3.1, Z], [1.75, BED + 3.1, Z]] : [[what === 'beside' ? -5 : -3.3, FLOOR, 1.9], [3.3, FLOOR, 1.9], [what === 'beside' ? -4.9 : -3.2, FLOOR + 4.66 * SIZE, 0], [3.2, FLOOR + 4.66 * SIZE, 0]]).map(([x, y, z]) => new Vector3(x, y, z));
