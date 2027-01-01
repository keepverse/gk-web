import { figureOf, inksOf, type FigureArt, type PoseName } from '#art';
import { chance, ease } from '#kit';
import type { ActorView } from '#port';
import { cut, Puppet, sketch, type Cutout, type Stage } from '#stage';
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import type { FigureLayer, Spot } from '../layers.ts';

/** Where the bodies of a stack stand inside one hex, by how many there are. */
const ranks: readonly (readonly (readonly [number, number])[])[] = [
  [], [[0, 0.1]], [[-0.36, 0.26], [0.34, -0.14]], [[-0.46, 0.14], [0.04, 0.42], [0.42, -0.2]], [[-0.48, 0.2], [0.1, 0.44], [0.5, 0.02], [-0.04, -0.26]], [[-0.52, 0.16], [-0.06, 0.46], [0.46, 0.28], [0.38, -0.26], [-0.18, -0.24]],
];

interface Troupe { view: ActorView; art: FigureArt; cutout: Cutout; holder: Group; bodies: Puppet[] }

/** Every actor as paper figures, one per body. They stand where the director puts their spot. */
export class Cast implements FigureLayer {
  readonly root = new Group();
  readonly #stage: Stage;
  readonly #spots: ReadonlyMap<string, Spot>;
  readonly #troupes = new Map<string, Troupe>();
  /** Soft dark under the feet, where no light reaches. */
  readonly #under: Mesh<PlaneGeometry, MeshBasicMaterial>;
  #warm = new Set<string>();

  constructor(stage: Stage, spots: ReadonlyMap<string, Spot>) {
    this.#stage = stage; this.#spots = spots;
    const c = sketch(64, 64), g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(24,12,34,.85)'); g.addColorStop(0.5, 'rgba(24,12,34,.4)'); g.addColorStop(1, 'rgba(24,12,34,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    this.#under = new Mesh(new PlaneGeometry(1.25, 0.66).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(c.canvas), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  }

  async enter(actors: readonly ActorView[]): Promise<void> {
    await Promise.all(actors.map(async view => {
      const art = figureOf(view.kind), cutout = await cut(art.draw(inksOf(view.side)), { thick: 10 }), holder = new Group();
      const troupe: Troupe = { view, art, cutout, holder, bodies: [] };
      for (let i = 0; i < view.bodies.now; i++) this.#body(troupe, i, view.bodies.now);
      for (const b of troupe.bodies) b.stand(0);
      this.#troupes.set(view.id, troupe);
      this.root.add(holder);
    }));
  }

  #body(t: Troupe, i: number, of: number): Puppet {
    const many = Math.min(5, t.view.bodies.max), [x, z] = (ranks[Math.min(5, of)] ?? ranks[5]!)[i % 5]!;
    const size = t.art.size * (t.view.rank === 'elite' ? 1.25 : 1) * (many > 3 ? 0.84 : many > 1 ? 0.94 : 1) * 1.04;
    const puppet = new Puppet(t.cutout, { size, hover: t.art.hover, sway: t.art.sway, seed: i * 3.7 + t.view.id.length, facing: this.#spots.get(t.view.id)?.facing ?? 1 }, this.#stage.clock);
    puppet.root.position.set(x, 0, z);
    puppet.root.rotation.y = (chance(i + 3)() - 0.5) * 0.22;
    const under = this.#under.clone();
    under.position.set(0.02, 0.05, 0.04); under.scale.setScalar(size * (t.art.hover ? 1.35 : 1));
    puppet.root.add(under);
    t.holder.add(puppet.root);
    t.bodies.push(puppet);
    return puppet;
  }

  async open(): Promise<void> {
    const clock = this.#stage.clock;
    await Promise.all([...this.#troupes.values()].flatMap((t, n) => t.bodies.map(async (b, i) => { await clock.wait(n * 110 + i * 80); await clock.tween(760, k => b.stand(k), ease.spring); })));
  }

  update(_dt: number, now: number): void {
    for (const [id, t] of this.#troupes) {
      const s = this.#spots.get(id);
      if (s) t.holder.position.set(s.x, s.y, s.z);
      const glow = this.#warm.has(id) ? 0.16 + Math.sin(now * 6) * 0.05 : 0;
      for (const b of t.bodies) { b.update(now); b.sheet('glow', glow); }
    }
  }

  async pose(actor: string, pose: string, ms: number): Promise<void> {
    const t = this.#troupes.get(actor);
    if (!t) return;
    const to = t.art.poses[pose as PoseName] ?? t.art.poses.strike ?? {};
    await Promise.all(t.bodies.map((b, i) => this.#stage.clock.wait(i * 28).then(() => b.pose(pose === 'rest' ? {} : to, ms, pose === 'rest' ? ease.back : pose === 'strike' ? ease.in : ease.out))));
  }

  async face(actor: string, way: number): Promise<void> { await Promise.all((this.#troupes.get(actor)?.bodies ?? []).map(b => b.face(way))); }

  flinch(actor: string, away: number, strength: number): void { this.#troupes.get(actor)?.bodies.forEach((b, i) => void this.#stage.clock.wait(i * 30).then(() => b.flinch(away, strength))); }

  async fall(actor: string, left: number, how: 'tear' | 'burn', away: number): Promise<void> {
    const t = this.#troupes.get(actor);
    if (!t) return;
    const gone = t.bodies.splice(left);
    if (!left) this.#troupes.delete(actor);
    await Promise.all(gone.map(b => { b.update(0); b.sheet('glow', 0); return how === 'burn' ? b.burn() : b.tear(away); }));
    if (!left) t.holder.removeFromParent();
  }

  rise(actor: string, bodies: number): void {
    const t = this.#troupes.get(actor);
    while (t && t.bodies.length < bodies) { const b = this.#body(t, t.bodies.length, bodies); void this.#stage.clock.tween(700, k => b.stand(k), ease.spring); }
  }

  warm(actors: readonly string[]): void { this.#warm = new Set(actors); }

  dispose(): void { for (const t of this.#troupes.values()) for (const b of t.bodies) b.dispose(); }
}
