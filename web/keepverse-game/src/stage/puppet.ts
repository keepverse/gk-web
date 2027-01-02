import { BufferAttribute, Group, MathUtils, Matrix4, Mesh, Plane, Vector3, type Raycaster, type BufferGeometry, type Color, type IUniform, type MeshDepthMaterial, type Texture } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ease, type Clock, type Ease } from '#kit';
import { STEP, type Cutout } from './cutout.ts';
import { atlas, onAtlas } from './batch.ts';
import { joinedShadow, paper, PARTS, type PaperMaterial, type PaperState } from './paper.ts';

const back = new Matrix4();

/** Degrees per part, plus `lean` for the upper body and `reach` to slide forward. */
export type Joints = Readonly<Record<string, number>>;
export interface PuppetStyle { size: number; hover: number; sway: Joints; seed: number; /** 1 looks right, -1 left. */ facing: 1 | -1; /** How far it leans back, in radians, to meet a camera that looks down. */ lean?: number; /** How far it stands in the page, in world units: what is below is hidden by the page. */ sink?: number; /** Where its middle is, right of the drawing's middle; it is set over the root. */ middle?: number }

interface Joined { worn: number; geometry: BufferGeometry; map: Texture; parts: { name: string; pin: readonly [number, number]; z: number; below: boolean }[] }
const joined = new WeakMap<Cutout, Joined>();

/** All cards of a figure as one shape on one sheet; each corner remembers its part. */
function join(cutout: Cutout): Joined {
  let result = joined.get(cutout);
  if (!result) {
    const sheet = atlas(cutout.cards.map(c => c.map.image as HTMLCanvasElement)), pieces = cutout.cards.map((c, i) => onAtlas(c, sheet.places[i]!));
    const geometry = mergeGeometries(pieces)!, part = new Float32Array(geometry.getAttribute('position').count);
    let at = 0;
    pieces.forEach((g, i) => { const n = g.getAttribute('position').count; part.fill(i, at, at + n); at += n; });
    geometry.setAttribute('aPart', new BufferAttribute(part, 1));
    joined.set(cutout, (result = { worn: 0, geometry, map: sheet.map, parts: cutout.cards.map(c => ({ name: c.name, pin: c.pin, z: c.z, below: c.name === 'legs' })) }));
  }
  result.worn++;
  return result;
}

/** One puppet less wears this figure. The last one takes the sheet with it. */
function release(cutout: Cutout): void { const j = joined.get(cutout); if (j && !--j.worn) { j.geometry.dispose(); j.map.dispose(); joined.delete(cutout); } }

/** A paper figure: cards joined at pins, standing in the page. It poses, flinches, turns, tears and burns.
 *  The whole figure is one draw call. */
export class Puppet {
  /** Move this one. Its origin is the ground under the figure. */
  readonly root = new Group();
  readonly #turn = new Group();
  readonly #leaf = new Group();
  readonly #parts: Joined['parts'];
  readonly #hip: readonly [number, number];
  readonly #matrices: IUniform<Matrix4[]> = { value: Array.from({ length: PARTS }, () => new Matrix4()) };
  readonly #material: PaperMaterial;
  readonly #shadow: MeshDepthMaterial;
  readonly #mesh: Mesh<BufferGeometry, PaperMaterial>;
  readonly #clock: Clock;
  readonly #style: PuppetStyle;
  readonly #cutout: Cutout;
  #pose: Record<string, number> = {};
  #facing: number;
  #rising = 1;
  #busy = 0;
  #gone = false;
  #load: Group | null = null;
  #let = false;

  constructor(cutout: Cutout, style: PuppetStyle, clock: Clock) {
    this.#clock = clock; this.#style = style; this.#cutout = cutout; this.#facing = style.facing;
    const { geometry, map, parts } = join(cutout);
    this.#parts = parts;
    this.#hip = parts.find(c => c.name === 'body')?.pin ?? [0, 0];
    this.#material = paper({ map, binding: 'joined', joints: this.#matrices });
    this.#shadow = joinedShadow(this.#material, this.#matrices);
    this.#mesh = this.#sheetOf(geometry, this.#material, this.#shadow);
    this.#mesh.position.y = -(style.sink ?? 0) / style.size;
    this.#leaf.add(this.#mesh);
    this.#turn.add(this.#leaf);
    this.#turn.scale.set(style.size * style.facing, style.size, style.size);
    this.root.add(this.#turn);
    this.stand(1);
    this.#bend(0, 0, 0);
  }

  #sheetOf(geometry: BufferGeometry, material: PaperMaterial, shadow: MeshDepthMaterial): Mesh<BufferGeometry, PaperMaterial> {
    const mesh = new Mesh(geometry, material);
    mesh.customDepthMaterial = shadow;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Works out where every part is from the pose, the sway and the breath. */
  #bend(lean: number, breath: number, now: number): void {
    const upper = new Matrix4().makeRotationZ(lean).setPosition(this.#hip[0], this.#hip[1] + breath, 0), own = new Matrix4(), calm = this.#clock.calm ? 0.25 : 1, t = now * 1.7 + this.#style.seed * 2.3;
    this.#parts.forEach((p, i) => {
      const beat = p.name.startsWith('wing') ? Math.sin(now * 5.2 + this.#style.seed) : Math.sin(t + p.z * 0.56);
      const turn = MathUtils.degToRad((this.#pose[p.name] ?? 0) + (this.#style.sway[p.name] ?? 0) * calm * beat * (now ? 1 : 0)), low = p.below && this.#style.hover === 0;
      // Out to the pin, turn, and back again.
      own.makeRotationZ(turn).setPosition(p.pin[0] - (low ? 0 : this.#hip[0]), p.pin[1] - (low ? 0 : this.#hip[1]), p.z * STEP);
      const m = this.#matrices.value[i]!;
      (low ? m.copy(own) : m.multiplyMatrices(upper, own)).multiply(back.makeTranslation(-p.pin[0], -p.pin[1], 0));
    });
    if (this.#load) { this.#load.matrix.copy(upper).multiply(back.makeTranslation(-this.#hip[0], -this.#hip[1], 0)); this.#load.matrixWorldNeedsUpdate = true; }
  }

  /** Where something it bears is hung up, in the measure of its cards: the origin is the bottom centre of the drawing, and it
   *  leans and breathes with the upper body. */
  get hook(): Group {
    if (!this.#load) { this.#load = new Group(); this.#load.matrixAutoUpdate = false; this.#mesh.add(this.#load); this.#bend(0, 0, 0); }
    return this.#load;
  }

  get height(): number { return this.#cutout.height * this.#style.size + this.#style.hover - (this.#style.sink ?? 0); }
  get facing(): number { return this.#facing; }

  /** 0 lies in the page, 1 stands. Figures lean back a little to meet the eye. */
  stand(k: number): void { this.#rising = k; this.#leaf.rotation.x = -Math.PI / 2 + (Math.PI / 2 - (this.#style.lean ?? 0.2)) * k; this.root.visible = k > 0.01; }

  /** How far away the figure is along a line of sight, or null when the line passes it by. Its trunk counts as solid, so
   *  that nobody has to aim past an arm or between two legs. What stands below the page does not count. */
  hit(ray: Raycaster): number | null {
    if (!this.root.visible || this.#gone) return null;
    this.#mesh.updateWorldMatrix(true, false);
    const local = ray.ray.clone().applyMatrix4(this.#mesh.matrixWorld.clone().invert()), p = local.intersectPlane(new Plane(new Vector3(0, 0, 1), 0), new Vector3()), low = (this.#style.sink ?? 0) / this.#style.size;
    this.#mesh.geometry.boundingBox ?? this.#mesh.geometry.computeBoundingBox();
    const box = this.#mesh.geometry.boundingBox!;
    if (!p || p.y < low || p.y > box.max.y || p.x < box.min.x || p.x > box.max.x) return null;
    const middle = (box.min.x + box.max.x) / 2, trunk = Math.abs(p.x - middle) < (box.max.x - box.min.x) * 0.24 && p.y < low + (box.max.y - low) * 0.8;
    return trunk || ray.intersectObject(this.#mesh, false).length ? p.applyMatrix4(this.#mesh.matrixWorld).distanceTo(ray.ray.origin) : null;
  }

  /** Sets one state of the paper on the whole figure. */
  sheet(name: Exclude<keyof PaperState, 'tint' | 'hue'>, value: number): void { this.#material.paper[name].value = value; }
  tint(colour: Color): void { this.#material.paper.tint.value.copy(colour); }
  /** Lays a steady colour over the figure; 0 takes it off. */
  dye(colour: string, amount: number): void { this.#material.paper.hue.value.set(colour); this.#material.paper.dye.value = amount; }

  update(now: number): void {
    if (this.#gone) return;
    const t = now * 1.7 + this.#style.seed * 2.3, calm = this.#clock.calm ? 0.25 : 1, { hover, sway } = this.#style;
    this.#bend(MathUtils.degToRad((this.#pose.lean ?? 0) + (sway.lean ?? 0) * Math.sin(t * 0.9) * calm), Math.sin(t * 1.3) * 0.012 * calm, now);
    this.#turn.position.y = (hover + (hover > 0 ? Math.sin(now * 2.3 + this.#style.seed) * 0.09 * calm : 0)) * Math.min(1, this.#rising);
    this.#turn.position.x = ((this.#pose.reach ?? 0) * 1.7 - (this.#style.middle ?? 0) * this.#style.size) * this.#facing;
  }

  /** Moves the joints to a pose. Parts the pose does not name return to rest. */
  pose(to: Joints, ms: number, curve: Ease = ease.out): Promise<void> {
    const from = { ...this.#pose }, names = new Set([...Object.keys(from), ...Object.keys(to)]), turn = ++this.#busy;
    return this.#clock.tween(ms, k => {
      if (turn !== this.#busy) return;
      for (const n of names) this.#pose[n] = (from[n] ?? 0) + ((to[n] ?? 0) - (from[n] ?? 0)) * k;
    }, curve);
  }

  /** Turns like a card on a stand. */
  async face(side: number): Promise<void> {
    if (!side || Math.sign(side) === this.#facing) return;
    const from = this.#facing;
    this.#facing = Math.sign(side);
    await this.#clock.tween(90, k => { this.#turn.rotation.y = (k * Math.PI * from) / 2; }, ease.in);
    this.#turn.scale.x = this.#style.size * this.#facing;
    await this.#clock.tween(150, k => { this.#turn.rotation.y = (-(1 - k) * Math.PI * from) / 2; }, ease.back);
  }

  /** Bends away from a blow and springs back. */
  flinch(away: number, strength: number): Promise<void> {
    return this.#clock.tween(520, k => {
      const wave = Math.exp(-k * 4.2) * Math.cos(k * 15) * (1 - k);
      this.sheet('bend', -0.34 * strength * wave * away * this.#facing);
      this.sheet('bow', 0.1 * strength * wave);
      this.sheet('flash', Math.max(0, 1 - k * 7) * 0.9);
      this.#leaf.rotation.z = -0.2 * strength * wave * away * this.#facing;
    }, ease.linear);
  }

  /** Runs `each` with the eased progress of a hop that peaks at `height`. */
  hop(ms: number, height: number, each: (k: number) => void): Promise<void> {
    return this.#clock.tween(ms, k => { each(k); this.root.position.y = this.root.userData.ground + Math.sin(Math.PI * Math.min(1, Math.max(0, k))) * height; }, ease.inOut);
  }

  /** Ripped in two: both halves fall away. */
  async tear(away: number): Promise<void> {
    this.#gone = true;
    const other = new Group(), half = paper({ map: this.#material.map, binding: 'joined', joints: this.#matrices }), shade = joinedShadow(half, this.#matrices), halves = [this.#material, half];
    half.paper.side.value = -1;
    const sheet = this.#sheetOf(this.#mesh.geometry, half, shade);
    sheet.position.y = this.#mesh.position.y;
    other.add(sheet);
    other.rotation.copy(this.#leaf.rotation);
    this.sheet('side', 1); this.sheet('bend', 0); this.sheet('flash', 0);
    this.#turn.add(other);
    const start = this.#leaf.rotation.x, spin = away * this.#facing;
    await this.#clock.tween(200, k => { this.#leaf.position.x = 0.13 * k; other.position.x = -0.13 * k; this.#leaf.rotation.z = -0.1 * k; other.rotation.z = 0.12 * k; }, ease.out);
    await this.#clock.tween(520, k => {
      const f = k * k;
      this.#leaf.rotation.x = start + (-Math.PI / 2 - start) * f; this.#leaf.rotation.z = -0.1 - 0.55 * f; this.#leaf.position.set(0.13 + (0.42 + 0.3 * spin) * k, 0.06 * k, 0.1 * k);
      other.rotation.x = start + (Math.PI / 2 - 0.1 - start) * f; other.rotation.z = 0.12 + 0.5 * f; other.position.set(-0.13 - (0.36 - 0.3 * spin) * k, 0.05 * k, 0.16 * k);
      for (const m of halves) m.paper.bow.value = 0.16 * Math.sin(k * 3.1);
    }, ease.linear);
    await this.#clock.tween(420, k => { for (const m of halves) m.paper.burn.value = k * 1.25; }, ease.in);
    half.dispose(); shade.dispose();
    this.dispose();
  }

  /** Burnt from the feet up. */
  async burn(): Promise<void> {
    await this.#clock.tween(800, k => { this.sheet('burn', k * 1.3); this.sheet('bow', -0.14 * k); }, ease.in);
    this.#gone = true;
    this.dispose();
  }

  /** Folds into the page and stands up again wherever the root is by then. */
  async fold(ms: number, between: () => void): Promise<void> {
    await this.#clock.tween(ms, k => this.stand(1 - k), ease.in);
    between();
    await this.#clock.tween(ms * 1.7, k => this.stand(k), ease.spring);
  }

  dispose(): void {
    this.root.removeFromParent();
    if (this.#let) return;
    this.#let = true;
    this.#material.dispose(); this.#shadow.dispose(); release(this.#cutout);
  }
}
