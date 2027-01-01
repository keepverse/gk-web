import { figureOf, inksOf, statusArtOf, type FigureArt, type PoseName } from '#art';
import { chance, ease, type Clock } from '#kit';
import type { ActorView, StatusView } from '#port';
import { assemble, cut, Puppet, sketch, type Cutout, type Stage, type Vfx } from '#stage';
import { CanvasTexture, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type Material } from 'three';
import { bodyOf } from '../body.ts';
import type { FigureLayer, Spot } from '../layers.ts';

/** Where the bodies of a stack stand inside one hex, by how many there are. */
const ranks: readonly (readonly (readonly [number, number])[])[] = [
  [], [[0, 0.1]], [[-0.36, 0.26], [0.34, -0.14]], [[-0.46, 0.14], [0.04, 0.42], [0.42, -0.2]], [[-0.48, 0.2], [0.1, 0.44], [0.5, 0.02], [-0.04, -0.26]], [[-0.52, 0.16], [-0.06, 0.46], [0.46, 0.28], [0.38, -0.26], [-0.18, -0.24]],
];

interface Sign { group: Group; spin: boolean; bob: number }
interface Troupe { view: ActorView; art: FigureArt; cutout: Cutout; holder: Group; bodies: Puppet[]; worn: string; signs: Sign[]; glow: number; veil: number }

/** Every actor as paper figures, one per body. They stand where the director puts their spot. */
export class Cast implements FigureLayer {
  readonly root = new Group();
  readonly #clock: Clock;
  readonly #spots: ReadonlyMap<string, Spot>;
  readonly #sparks: Vfx | null;
  readonly #troupes = new Map<string, Troupe>();
  /** Soft dark under every pair of feet, where no light reaches: one draw call for all. */
  readonly #under: InstancedMesh;
  #warm = new Set<string>();
  #veiled: ReadonlyMap<string, number> = new Map();

  constructor(stage: Stage, spots: ReadonlyMap<string, Spot>, sparks: Vfx | null) {
    this.#clock = stage.clock; this.#spots = spots; this.#sparks = sparks;
    const c = sketch(64, 64), g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(24,12,34,.85)'); g.addColorStop(0.5, 'rgba(24,12,34,.4)'); g.addColorStop(1, 'rgba(24,12,34,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    this.#under = new InstancedMesh(new PlaneGeometry(1.25, 0.66).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(c.canvas), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 64);
    this.#under.instanceMatrix.setUsage(DynamicDrawUsage);
    this.#under.frustumCulled = false; this.#under.renderOrder = 6;
    this.root.add(this.#under);
  }

  async enter(actors: readonly ActorView[]): Promise<void> {
    await Promise.all(actors.map(async view => {
      const art = figureOf(bodyOf(view)), cutout = await cut(art.draw(inksOf(view.side)), { thick: 10 }), holder = new Group();
      const troupe: Troupe = { view, art, cutout, holder, bodies: [], worn: '', signs: [], glow: 0, veil: 0 };
      for (let i = 0; i < view.bodies.now; i++) this.#body(troupe, i, view.bodies.now);
      for (const b of troupe.bodies) b.stand(0);
      this.#troupes.set(view.id, troupe);
      this.root.add(holder);
      this.wear(view.id, view.statuses, view.ward);
    }));
  }

  #body(t: Troupe, i: number, of: number): Puppet {
    const many = Math.min(5, t.view.bodies.max), [x, z] = (ranks[Math.min(5, of)] ?? ranks[5]!)[i % 5]!;
    const size = t.art.size * (t.view.rank === 'elite' ? 1.25 : 1) * (many > 3 ? 0.84 : many > 1 ? 0.94 : 1) * 1.04;
    const puppet = new Puppet(t.cutout, { size, hover: t.art.hover, sway: t.art.sway, seed: i * 3.7 + t.view.id.length, facing: this.#spots.get(t.view.id)?.facing ?? 1 }, this.#clock);
    puppet.root.position.set(x, 0, z);
    puppet.root.rotation.y = (chance(i + 3)() - 0.5) * 0.22;
    puppet.root.userData.shade = size * (t.art.hover ? 1.35 : 1);
    t.holder.add(puppet.root);
    t.bodies.push(puppet);
    return puppet;
  }

  async open(): Promise<void> { await Promise.all([...this.#troupes.values()].flatMap((t, n) => t.bodies.filter(b => !b.root.visible).map(async (b, i) => { await this.#clock.wait(n * 80 + i * 60); await this.#clock.tween(640, k => b.stand(k), ease.spring); }))); }

  update(dt: number, now: number): void {
    const m = new Matrix4(), q = new Quaternion(), s = new Vector3(), p = new Vector3();
    let n = 0;
    for (const [id, t] of this.#troupes) {
      const spot = this.#spots.get(id);
      if (spot) t.holder.position.set(spot.x, spot.y, spot.z);
      const follow = 1 - Math.exp(-dt * 14);
      t.glow += ((this.#warm.has(id) ? 0.17 + Math.sin(now * 6) * 0.05 : 0) - t.glow) * follow;
      t.veil += ((this.#veiled.get(id) ?? 0) - t.veil) * follow;
      for (const b of t.bodies) {
        b.update(now); b.sheet('glow', t.glow); b.sheet('veil', t.veil < 0.03 ? 0 : t.veil);
        if (b.root.visible && n < 64) this.#under.setMatrixAt(n++, m.compose(p.set(t.holder.position.x + b.root.position.x + 0.02, 0.17, t.holder.position.z + b.root.position.z + 0.04), q, s.setScalar(b.root.userData.shade as number)));
      }
      for (const [i, g] of t.signs.entries()) { g.group.position.y = (g.group.userData.y as number) + Math.sin(now * 2.6 + i * 2) * g.bob; if (g.spin) g.group.rotation.y = Math.sin(now * 3.4) * 0.9; }
    }
    this.#under.count = n; this.#under.visible = n > 0;
    this.#under.instanceMatrix.needsUpdate = true;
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
    for (const b of t.bodies) b.dye(dyes?.dye?.[0] ?? '#ffffff', dyes ? Math.min(0.62, dyes.dye![1] * dyes.stacks) : 0);
    const spark = all.map(s => statusArtOf(s.id).sparks).find(Boolean), spot = this.#spots.get(actor);
    this.#sparks?.smoulder(`on ${actor}`, spark && spot ? spot : null, spark);
    const head = (t.bodies[0]?.height ?? 2) * 0.98, dice = chance(actor.length);
    for (const s of all) {
      const card = statusArtOf(s.id).card;
      if (!card) continue;
      for (let i = 0; i < Math.min(card.most, s.stacks); i++) void cut(card.draw(dice), { thick: 5, margin: 4 }).then(c => {
        if (t.worn !== key) return;
        const { group } = assemble(c, { glow: card.glow, shadow: false }), pin = new Group();
        const [x, y, z] = card.place === 'feet' ? [[-0.52, 0.5, 0.02][i % 3]!, 0.02, [0.56, 0.48, 0.66][i % 3]!] : card.place === 'head' ? [all.indexOf(s) * 0.2 - 0.1, head, 0.1] : [0.5, 0.5, 0.62];
        pin.position.set(x, y, z); pin.rotation.x = -0.3; pin.userData.y = y; pin.userData.size = card.size;
        pin.add(group); t.holder.add(pin);
        t.signs.push({ group: pin, spin: !!card.spin, bob: card.place === 'feet' ? 0 : 0.05 });
        void this.#clock.tween(420, k => pin.scale.setScalar(Math.max(0.01, card.size * k)), ease.spring);
      });
    }
  }
  #drop(g: Group): void { g.removeFromParent(); g.traverse(o => { if (o instanceof Mesh) (o.material as Material).dispose(); }); }

  async pose(actor: string, pose: string, ms: number): Promise<void> {
    const t = this.#troupes.get(actor);
    if (!t) return;
    const to = t.art.poses[pose as PoseName] ?? t.art.poses.strike ?? {};
    await Promise.all(t.bodies.map((b, i) => this.#clock.wait(i * 24).then(() => b.pose(pose === 'rest' ? {} : to, ms, pose === 'rest' ? ease.back : pose === 'strike' ? ease.in : ease.out))));
  }

  async face(actor: string, way: number): Promise<void> { await Promise.all((this.#troupes.get(actor)?.bodies ?? []).map(b => b.face(way))); }

  flinch(actor: string, away: number, strength: number): void { this.#troupes.get(actor)?.bodies.forEach((b, i) => void this.#clock.wait(i * 30).then(() => b.flinch(away, strength))); }

  async fall(actor: string, left: number, how: 'tear' | 'burn', away: number): Promise<void> {
    const t = this.#troupes.get(actor);
    if (!t) return;
    const gone = t.bodies.splice(left);
    if (!left) { this.#troupes.delete(actor); for (const s of t.signs) this.#drop(s.group); this.#sparks?.smoulder(`on ${actor}`, null); }
    await Promise.all(gone.map(b => { b.update(0); b.sheet('glow', 0); b.sheet('veil', 0); return how === 'burn' ? b.burn() : b.tear(away); }));
    if (!left) t.holder.removeFromParent();
  }

  rise(actor: string, bodies: number): void {
    const t = this.#troupes.get(actor);
    while (t && t.bodies.length < bodies) { const b = this.#body(t, t.bodies.length, bodies); void this.#clock.tween(700, k => b.stand(k), ease.spring); }
  }

  async fold(actor: string, between: () => void): Promise<void> {
    const t = this.#troupes.get(actor);
    if (!t) { between(); return; }
    let once = false;
    await Promise.all(t.bodies.map(b => b.fold(170, () => { if (!once) { once = true; between(); } })));
  }

  warm(actors: readonly string[], veiled: ReadonlyMap<string, number>): void { this.#warm = new Set(actors); this.#veiled = veiled; }

  dispose(): void { for (const t of this.#troupes.values()) for (const b of t.bodies) b.dispose(); }
}
