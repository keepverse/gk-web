import { greyPaper, needle, pine, ridge, riseHill, rolledCloth, shears, standardPole, tent } from '#art';
import { chance, ease, type Synth } from '#kit';
import { assemble, cut, extent, paint, Puppet, sketch, type Layer, type Stage, type Vfx } from '#stage';
import { DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Vector3, type CanvasTexture } from 'three';

/** How it stands: with no cloth yet, flying over whoever carries it, rolled and leaning on the tent, or bare because the enemy has the cloth. */
export type How = 'bare' | 'flies' | 'rolled' | 'taken';
export interface Worn { how: How; name: string; colour: string; /** One for every rank that is sewn on, by ribbon. */ ribbons: readonly { colour: string; rank: number }[]; bearer: { picture: string; kind: { size: number; hover: number; sway: Record<string, number> } } | null }

const POLE = -1.25, TOP = 4.42, WIDE = 2.9, HIGH = 1.9, NOTCH = 0.15;
const INK = '#1b1830', CREAM = '#f6e9c8';
/** Where the ribbons are made fast on the outer edge, from the top of the cloth down. */
const SLOTS = [0.05, 0.19, 0.33, 0.67, 0.81, 0.95];
/** How far out the cloth reaches at so far down: it ends in two tails. */
const edge = (v: number) => 1 - NOTCH * (1 - Math.abs(v - 0.5) * 2);

interface Strip { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; v: number; long: number; grown: number; phase: number }

/** The rise over the camp at dusk: the pole, its cloth in the wind, the ribbons at its outer edge and whoever carries it. */
export class Rise implements Layer {
  readonly root = new Group();
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #sound: Synth;
  readonly #pole = new Group();
  readonly #cloth: Mesh<PlaneGeometry, MeshStandardMaterial>;
  readonly #canvas = sketch(768, 512);
  readonly #map: CanvasTexture;
  readonly #rolled = new Group();
  readonly #tent = new Group();
  readonly #strips = new Map<string, Strip>();
  readonly #ribbons = new Group();
  readonly #needle: Mesh<PlaneGeometry, MeshBasicMaterial>;
  readonly #shears = new Group();
  readonly #fire = new PointLight('#ffac55', 9, 7, 1.6);
  readonly #maps = new Map<string, CanvasTexture>();
  #bearer: { key: string; puppet: Puppet } | null = null;
  #worn: Worn | null = null;
  #unfurl = 1;
  #gust = 0;
  #turn = 0;

  constructor(stage: Stage, vfx: Vfx, sound: Synth) {
    this.#stage = stage; this.#vfx = vfx; this.#sound = sound;
    stage.mood({ sun: '#ffd6b0', power: 1.9, from: [-6, 7, 10], sky: '#a7a4e4', ground: '#4c3a4e', fill: 1.05, rim: '#ffa878', shade: '#2a2050' });
    this.#map = paint(this.#canvas.canvas);
    const geometry = new PlaneGeometry(WIDE, HIGH, 32, 16).translate(WIDE / 2, -HIGH / 2, 0);
    this.#cloth = new Mesh(geometry, new MeshStandardMaterial({ map: this.#map, alphaTest: 0.5, side: DoubleSide, roughness: 0.95, emissive: '#ffffff', emissiveMap: this.#map, emissiveIntensity: 0.22 }));
    this.#cloth.position.set(0.09, TOP, 0.12); this.#cloth.visible = false;
    this.#needle = new Mesh(new PlaneGeometry(0.34, 1.02).translate(0, -0.46, 0), new MeshBasicMaterial({ transparent: true, depthWrite: true, alphaTest: 0.3, side: DoubleSide }));
    this.#needle.visible = false;
    this.#pole.position.set(POLE, -0.04, 0); this.#pole.add(this.#cloth, this.#ribbons, this.#rolled, this.#needle, this.#shears);
    this.#fire.position.set(3.6, -0.7, 0.4);
    this.root.add(this.#pole, this.#tent, this.#fire);
  }

  #texture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): CanvasTexture { const c = sketch(w, h); draw(c); return paint(c.canvas); }

  async load(): Promise<void> {
    const d = chance(29);
    // The evening, and the land below the rise.
    const sky = this.#texture(512, 512, c => {
      const g = c.createLinearGradient(0, 0, 0, 512);
      for (const [at, ink] of [[0, '#1f1c48'], [0.3, '#39336c'], [0.48, '#6d4b86'], [0.6, '#b4637c'], [0.68, '#ee8f66'], [0.685, '#53496a'], [0.76, '#33405c'], [1, '#1c2338']] as const) g.addColorStop(at, ink);
      c.fillStyle = g; c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,240,210,${0.25 + d() * 0.6})`; const r = 0.5 + d(); c.fillRect(d() * 512, d() * d() * 230, r, r * 0.6); }
    });
    const back = new Mesh(new PlaneGeometry(52, 22), new MeshBasicMaterial({ map: sky }));
    back.position.set(0, 2.6, -11); this.root.add(back);
    const stand = async (picture: string, x: number, y: number, z: number, size: number, thick = 10) => { const { group } = assemble(await cut(picture, { thick, margin: 5, detail: Math.min(1.4, size) })); group.scale.setScalar(size); group.position.set(x, y, z); this.root.add(group); return group; };
    const [hill, pole] = await Promise.all([
      cut(riseHill(), { thick: 16, margin: 5, detail: 1.1 }), cut(standardPole(), { thick: 13, margin: 5, detail: 1.5 }),
      stand(ridge(d, '#5c4878', '#8a6c98', 180, 1), -5.5, -1.7, -9, 3), stand(ridge(d, '#4d4270', '#776292', 160, 1), 6, -1.8, -8.8, 3),
      // The camp below the rise.
      ...([[-7, -1.5, -3.2, 0.8], [-4.6, -1.15, -2.4, 0.4], [1.75, -1.15, -2.2, 0.42], [3.25, -0.95, -3.2, 0.36], [4.9, -1.5, -2.6, 0.62]] as const).map(([x, y, z, size]) => stand(tent(), x, y, z, size)),
      ...([[-8.4, -2.2, -4.2, 1.1], [-3.9, -2.9, -4, 0.8], [3.4, -2.8, -3.8, 0.75], [8.6, -2.1, -4.4, 1.15]] as const).map(([x, y, z, size]) => stand(pine(d, '#1c3a4c', '#3d6a74'), x, y, z, size)),
    ]);
    const mound = assemble(hill).group; mound.scale.set(1.2, 1.75, 1.2); mound.position.set(POLE - 0.15, -2.06, -0.35); this.root.add(mound);
    const post = assemble(pole).group; post.scale.setScalar(1.16); this.#pole.add(post);
    // The tent it leans on while whoever carries it stays at home.
    const own = assemble(await cut(tent(), { thick: 10, margin: 5, detail: 1.1 })).group; own.scale.setScalar(0.82); own.position.set(POLE - 1.25, -0.2, -0.3); this.#tent.add(own); this.#tent.visible = false;
    const image = new Image(); image.src = `data:image/svg+xml,${encodeURIComponent(needle())}`; await image.decode();
    this.#needle.material.map = this.#texture(120, 360, c => c.drawImage(image, 0, 0, 120, 360)); this.#needle.material.needsUpdate = true;
    const blades = assemble(await cut(shears(), { thick: 7, margin: 4, detail: 1.6 }), { glow: 0.3 }).group; blades.scale.setScalar(0.85); blades.position.y = -0.48; blades.rotation.y = Math.PI; this.#shears.add(blades); this.#shears.visible = false;
  }

  /** The cloth as it is sewn: its name on it. With `to`, that colour has come in from the edge so far. */
  #sew(colour: string, name: string, to?: string, k = 0): void {
    const c = this.#canvas, W = 768, H = 512;
    c.clearRect(0, 0, W, H); c.save();
    const shape = new Path2D(`M8 14C200 -2 420 34 ${W - 8} 16L${W * (1 - NOTCH)} 256L${W - 8} 496C420 476 200 514 8 498Z`);
    c.clip(shape);
    c.fillStyle = colour; c.fillRect(0, 0, W, H);
    if (to && k > 0) { const in_ = (1 - k) * H * 0.52; c.beginPath(); c.rect(0, 0, W, H); if (k < 1) c.rect(in_, in_, W - in_ * 2, H - in_ * 2); c.fillStyle = to; c.fill('evenodd'); }
    // Folds the wind has left in it.
    for (const [x, wide, ink] of [[150, 90, 'rgba(10,4,24,.2)'], [330, 70, 'rgba(255,240,220,.1)'], [500, 100, 'rgba(10,4,24,.24)']] as const) { const g = c.createLinearGradient(x, 0, x + wide, 0); g.addColorStop(0, 'transparent'); g.addColorStop(0.5, ink); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(x, 0, wide, H); }
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 15; c.lineJoin = 'round'; c.stroke(shape);
    c.strokeStyle = CREAM; c.lineWidth = 5; c.setLineDash([16, 13]); c.stroke(new Path2D(`M36 44C220 30 420 62 ${W - 60} 46L${W * (1 - NOTCH) - 36} 256L${W - 60} 466C420 448 220 482 36 468Z`)); c.setLineDash([]);
    c.strokeStyle = '#e6ab2f'; c.lineWidth = 13; c.lineCap = 'round'; c.stroke(new Path2D('M120 96C240 132 400 128 500 92'));
    // A long name goes on two lines.
    const words = name.split(' '), two = name.length > 11 && words.length > 1, half = Math.ceil(words.length / 2), lines = two ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [name];
    let size = two ? 104 : 128;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    do { c.font = `700 ${size}px "Grenze Gotisch"`; size -= 4; } while (size > 40 && Math.max(...lines.map(l => c.measureText(l).width)) > 560);
    lines.forEach((l, i) => { const y = 286 + (i - (lines.length - 1) / 2) * size * 1.02; c.lineWidth = 11; c.strokeStyle = INK; c.strokeText(l, 344, y); c.fillStyle = CREAM; c.fillText(l, 344, y); });
    this.#map.needsUpdate = true;
  }

  #strip(colour: string): CanvasTexture {
    let m = this.#maps.get(colour);
    if (!m) this.#maps.set(colour, (m = this.#texture(256, 40, c => { c.fillStyle = colour; c.fillRect(0, 0, 256, 40); c.fillStyle = INK; c.fillRect(0, 0, 256, 6); c.fillRect(0, 34, 256, 6); c.fillRect(250, 0, 6, 40); c.strokeStyle = 'rgba(255,245,220,.75)'; c.lineWidth = 3; c.setLineDash([9, 9]); c.beginPath(); c.moveTo(0, 20); c.lineTo(244, 20); c.stroke(); })));
    return m;
  }

  /** One strip for each rank of each ribbon. */
  #hang(ribbons: Worn['ribbons']): void {
    const want = new Set<string>();
    ribbons.forEach((r, slot) => {
      for (let i = 0; i < r.rank; i++) {
        const key = `${slot} ${i} ${r.colour}`;
        want.add(key);
        if (this.#strips.has(key)) continue;
        const mesh = new Mesh(new PlaneGeometry(1, 0.1, 18, 1), new MeshBasicMaterial({ map: this.#strip(r.colour), side: DoubleSide }));
        mesh.frustumCulled = false; this.#ribbons.add(mesh);
        this.#strips.set(key, { mesh, v: SLOTS[slot % SLOTS.length]! + ((i % 2 ? 1 : -1) * Math.ceil(i / 2)) * 0.027, long: 1.35 - i * 0.14, grown: 1, phase: slot * 1.7 + i * 0.9 });
      }
    });
    for (const [key, s] of this.#strips) if (!want.has(key)) { s.mesh.removeFromParent(); s.mesh.geometry.dispose(); s.mesh.material.dispose(); this.#strips.delete(key); }
  }

  /** Sets everything as it is now. */
  async show(worn: Worn): Promise<void> {
    const turn = ++this.#turn, had = this.#worn, flies = worn.how === 'flies';
    this.#worn = worn;
    this.#cloth.visible = flies; this.#ribbons.visible = flies;
    if (flies) { this.#sew(worn.colour, worn.name); this.#hang(worn.ribbons); }
    this.#tent.visible = worn.how === 'rolled';
    this.#pole.rotation.z = worn.how === 'rolled' ? 0.34 : 0;
    this.#stage.dim = worn.how === 'taken' ? 0.18 : 0;
    this.#rolled.clear();
    if (worn.how === 'rolled') {
      const roll = assemble(await cut(rolledCloth(worn.colour), { thick: 12, margin: 4, detail: 1.4 })).group;
      if (turn !== this.#turn) return;
      roll.position.set(0.05, 1.7, 0.18); this.#rolled.add(roll);
    }
    if (flies && had && had.how !== 'flies') { this.#unfurl = 0; this.#sound.play('unfold'); void this.#stage.clock.tween(900, k => { this.#unfurl = k; }, ease.out); }
    await this.#stand(worn, turn);
  }

  /** Whoever carries it stands under it; grey when the enemy has the cloth, and not here while it leans on the tent. */
  async #stand(worn: Worn, turn: number): Promise<void> {
    const who = worn.how === 'flies' || worn.how === 'taken' ? worn.bearer : null, key = who ? `${worn.how} ${who.picture}` : '';
    if (this.#bearer?.key === key) return;
    this.#bearer?.puppet.dispose(); this.#bearer = null;
    if (!who) return;
    const grey = worn.how === 'taken', cutout = await cut(grey ? greyPaper(who.picture) : who.picture, { thick: 10, detail: 1.5, ...(grey ? { paper: '#d9d6d2' } : {}) });
    if (turn !== this.#turn) return;
    const e = extent(cutout), size = Math.min(who.kind.size * 0.86, 2 / (e.right - e.left), 2 / e.top), puppet = new Puppet(cutout, { size, hover: who.kind.hover, sway: grey ? {} : who.kind.sway, seed: 5, facing: 1, middle: (e.left + e.right) / 2 }, this.#stage.clock);
    puppet.root.position.set(POLE - 0.72, 0, 0.55); puppet.stand(0); this.root.add(puppet.root); this.#bearer = { key, puppet };
    void this.#stage.clock.tween(640, k => puppet.stand(k), ease.spring);
  }

  /** The shears cut along the outer edge; then the new colour comes in from there. */
  async cutAnew(from: string, to: string): Promise<void> {
    const { clock } = this.#stage, name = this.#worn?.name ?? '';
    this.#sew(from, name);
    this.#shears.visible = true; this.#sound.play('snip');
    let snips = 0;
    await clock.tween(760, k => {
      const v = 0.08 + k * 0.84, p = this.#point(edge(v), v, clock.now / 1000);
      this.#shears.position.set(p.x + 0.16, p.y + 0.5, p.z + 0.3); this.#shears.rotation.z = -0.5 + Math.abs(Math.sin(k * 16)) * 0.3;
      if (k > 0.5 && !snips++) this.#sound.play('snip');
    }, ease.linear);
    this.#shears.visible = false; this.#sound.play('rustle');
    await clock.tween(1000, k => this.#sew(from, name, to, k), ease.inOut);
    this.#sew(to, name); this.#gust = 1;
  }

  /** The needle goes through the cloth while it flies, and the new strip unrolls. */
  async sewOn(slot: number, worn: Worn): Promise<void> {
    const { clock } = this.#stage, ribbon = worn.ribbons[slot]!;
    const before = new Set(this.#strips.keys());
    this.#worn = worn; this.#hang(worn.ribbons);
    const fresh = [...this.#strips].filter(([key]) => !before.has(key)).map(([, s]) => s);
    for (const s of fresh) s.grown = 0;
    const v = SLOTS[slot % SLOTS.length]!;
    this.#needle.visible = true; this.#sound.play('thread');
    await clock.tween(1100, k => {
      const p = this.#point(edge(v) - 0.05, v, clock.now / 1000), through = Math.sin(k * Math.PI * 2);
      this.#needle.position.set(p.x + 0.9 - k * 1.25, p.y + 0.55 - k * 0.75, p.z + 0.08 + through * 0.34); this.#needle.rotation.z = 2.2;
    }, ease.inOut);
    this.#needle.visible = false; this.#sound.play('unfold');
    const at = this.#point(edge(v), v, clock.now / 1000).add(this.#pole.position);
    this.#vfx.sparks(at, ribbon.colour, 14, 0.8);
    await clock.tween(800, k => { for (const s of fresh) s.grown = k; }, ease.out);
    this.#sound.play('bloom');
  }

  /** A point of the cloth in the wind, in the measure of the pole: `u` out from the pole, `v` down from the top. */
  #point(u: number, v: number, now: number): Vector3 {
    const t = this.#stage.clock.calm ? 1.2 : now, wind = 1 + this.#gust;
    return new Vector3(this.#cloth.position.x + u * WIDE * this.#unfurl, TOP - v * HIGH + (Math.sin(u * 4.4 - t * 2.7) * 0.11 - u * 0.1) * u * wind, this.#cloth.position.z + Math.sin(u * 6.5 - t * 3.6 + v * 1.4) * 0.24 * u * wind);
  }

  update(dt: number, now: number): void {
    this.#gust = Math.max(0, this.#gust - dt * 0.9);
    this.#fire.intensity = 9 + (this.#stage.clock.calm ? 0 : Math.sin(now * 9) * 0.9);
    this.#bearer?.puppet.update(now);
    if (!this.#cloth.visible) return;
    const at = this.#cloth.geometry.getAttribute('position'), uv = this.#cloth.geometry.getAttribute('uv'), base = this.#cloth.position;
    for (let i = 0; i < at.count; i++) { const p = this.#point(uv.getX(i), 1 - uv.getY(i), now); at.setXYZ(i, p.x - base.x, p.y - base.y, p.z - base.z); }
    at.needsUpdate = true; this.#cloth.geometry.computeVertexNormals(); this.#cloth.geometry.computeBoundingSphere();
    const t = this.#stage.clock.calm ? 1.2 : now;
    for (const s of this.#strips.values()) {
      const u = edge(s.v) - 0.015, from = this.#point(u, s.v, now), pos = s.mesh.geometry.getAttribute('position'), seg = pos.count / 2;
      for (let i = 0; i < pos.count; i++) {
        const k = (i % seg) / (seg - 1), along = k * s.long * s.grown, wide = (i < seg ? 0.05 : -0.05) * (s.grown < 0.02 ? 0 : 1);
        pos.setXYZ(i, from.x + along, from.y + wide - along * along * 0.16 + Math.sin(along * 4.6 - t * 4.2 + s.phase) * 0.09 * k, from.z + 0.02 + Math.sin(along * 3.4 - t * 3.1 + s.phase) * 0.16 * k);
      }
      pos.needsUpdate = true;
    }
  }

  /** What must be in sight: the pole from its foot to its tip, the whole cloth with its tails, and whoever stands under it. */
  readonly seen = [[POLE - 2.1, -0.55], [POLE + WIDE + 1.45, -0.55], [POLE - 2.1, 5.15], [POLE + WIDE + 1.45, 5.15]].map(([x, y]) => new Vector3(x, y, 0));

  dispose(): void {
    this.#bearer?.puppet.dispose();
    for (const s of this.#strips.values()) { s.mesh.geometry.dispose(); s.mesh.material.dispose(); }
    for (const m of [...this.#maps.values(), this.#map]) m.dispose();
    this.#cloth.geometry.dispose(); this.#cloth.material.dispose();
    this.#needle.geometry.dispose(); this.#needle.material.map?.dispose(); this.#needle.material.dispose();
  }
}
