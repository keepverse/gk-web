import { broadStone, cloud, dawn, fern, graveLight, groundOf, headstone, lychgate, meadow, moon, oldTree, pine, ridge } from '#art';
import { chance, ease } from '#kit';
import { assemble, cut, Hinge, layFlat, sketch, Tome, type PaperMaterial, type Stage, type Stand, type Vfx } from '#stage';
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, Vector3 } from 'three';

/** How many lie in a row. */
export const ROW = 5;
const FLOOR = -0.14, WIDE = 2.1, DEEP = 2.5;
/** Where a stone stands: those who died last are nearest to the path, row behind row. */
export const placeOf = (i: number, all: number): Vector3 => { const back = Math.floor(i / ROW), inRow = Math.min(ROW, all - back * ROW), k = i % ROW; return new Vector3((k - (inRow - 1) / 2) * WIDE + (back % 2 ? 0.55 : 0), FLOOR, 2.3 - back * DEEP); };

/** Beside the gate, in the first light: a stone for everybody who had a name, with their face in it. */
export class Yard extends Tome {
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #stones: { hinge: Hinge; materials: PaperMaterial[]; light: Group | null; at: Vector3; glow: number }[] = [];
  readonly #mist: { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; x: number; speed: number }[] = [];
  readonly #flame = new PointLight('#ffbe6a', 0, 6, 1.7);
  #flameCut: Awaited<ReturnType<typeof cut>> | null = null;
  eager = -1;
  chosen = -1;

  constructor(stage: Stage, vfx: Vfx) {
    super(stage.clock);
    this.#stage = stage; this.#vfx = vfx;
    stage.mood({ sun: '#ffd9c0', power: 2.1, from: [-9, 7, 9], sky: '#b9c6f2', ground: '#4a4a66', fill: 1.1, rim: '#ffc9a8', shade: '#39406e' });
    this.candle = 0.25;
    this.root.add(this.#flame);
  }

  /** One stone for each: somebody's with their face, or the broad one of a stack. */
  async load(graves: readonly { kind: string; broad?: boolean }[]): Promise<void> {
    const d = chance(73), grass = groundOf('ground.brush').props[1]!.draw, stands: Stand[] = [
      { picture: dawn(d), x: 0, z: -10.9, size: 7, glow: 0.3 }, { picture: moon(), x: 1.2, z: -10.5, y: 2.2, size: 1.5, hang: true, glow: 0.9 }, { picture: cloud(d), x: -5.2, z: -10.3, y: 5, size: 1.2, hang: true }, { picture: cloud(d), x: 6.4, z: -10.4, y: 5.6, size: 1.1, hang: true },
      ...([[-3.4, 3.9, 0.5], [3.1, 4.1, 0.5], [-1.1, 4.4, 0.4], [1.3, 3.9, 0.36], [-4.6, 1.2, 0.6], [4.4, 1, 0.6], [0.6, -0.3, 0.44], [-2, -1.4, 0.5]] as const).map(([x, z, size]): Stand => ({ picture: grass(d), x, z, size })),
      { picture: ridge(d, '#8fa0cc', '#c7cfe8', 240, 1), x: -6, z: -10.2, size: 3 }, { picture: ridge(d, '#8fa0cc', '#c7cfe8', 230, 1), x: 6.3, z: -10.15, size: 3 }, { picture: ridge(d, '#6a7cb0', '#a3b0d8', 150, 0), x: 0, z: -9.6, size: 3.2 },
      { picture: lychgate(d), x: -5.1, z: -5.2, size: 1, turn: 0.22 }, { picture: oldTree(d), x: 6.6, z: -4.6, size: 1.15, turn: -0.15 },
      ...([[-10.6, -6.9, 1.9], [-4.6, -8.1, 1.5], [-2.9, -8.6, 1.3], [3.2, -8.4, 1.4], [9.6, -7.2, 1.9], [11.2, -5.4, 2]] as const).map(([x, z, size]): Stand => ({ picture: pine(d, '#3f5f86', '#7f9cc0'), x, z, size })),
      ...([[-6.3, 2.6, 0.9], [6.2, 2.9, 0.9], [-5.4, -1.2, 0.8], [5.5, -0.8, 0.8]] as const).map(([x, z, size]): Stand => ({ picture: fern(d, '#3c6a62', '#7fae94'), x, z, size })),
    ];
    this.#flameCut = await cut(graveLight(), { thick: 5, margin: 3, detail: 1.6 });
    const green = layFlat(await cut(meadow(d), { thick: 5 }), -0.19, 6); green.position.z -= 1.2; this.root.add(green);
    await Promise.all([this.furnish(stands), ...graves.map(async (g, i) => {
      const { group, materials } = assemble(await cut((g.broad ? broadStone : headstone)(chance(i * 7 + 11), g.kind), { thick: 20, margin: 5, detail: 1.25 })), hinge = new Hinge(group, -0.05), at = placeOf(i, graves.length);
      group.scale.setScalar(g.broad ? 0.78 : 0.95); hinge.root.position.copy(at); hinge.root.rotation.y = (chance(i + 3)() - 0.5) * 0.14; this.root.add(hinge.root);
      this.#stones[i] = { hinge, materials, light: null, at, glow: 0 };
    })]);
    // Mist lies between the rows and drifts.
    const c = sketch(256, 64), f = c.createRadialGradient(128, 128, 4, 128, 128, 124); f.addColorStop(0, 'rgba(235,240,255,.6)'); f.addColorStop(0.5, 'rgba(235,240,255,.28)'); f.addColorStop(1, 'rgba(235,240,255,0)'); c.setTransform(1, 0, 0, 0.25, 0, 0); c.fillStyle = f; c.fillRect(0, 0, 256, 256);
    const map = new CanvasTexture(c.canvas);
    for (let i = 0; i < 6; i++) { const mesh = new Mesh(new PlaneGeometry(9, 1.3), new MeshBasicMaterial({ map, transparent: true, opacity: 0.5, depthWrite: false })); mesh.position.set(0, 0.58, 3.1 - i * 1.5); mesh.rotation.x = -0.25; this.root.add(mesh); this.#mist.push({ mesh, x: (d() - 0.5) * 12, speed: 0.1 + d() * 0.16 }); }
  }

  override open(): Promise<unknown> { this.#stones.forEach((s, i) => void s.hinge.rise(this.#stage.clock, 900, 300 + i * 90)); return super.open(); }

  /** Whoever stands before a stone sets a light down there, and it stays. */
  visit(i: number): void {
    const s = this.#stones[i];
    this.chosen = i;
    if (!s) return;
    this.#flame.position.copy(s.at).add(new Vector3(0.75, 0.9, 1)); void this.#stage.clock.tween(700, k => { this.#flame.intensity = 9 * k; }, ease.out);
    if (s.light || !this.#flameCut) return;
    const { group, materials } = assemble(this.#flameCut, { glow: 0.7 }), holder = new Group(); for (const m of materials) m.paper.glow.value = 0.9;
    holder.add(group); holder.position.copy(s.at).add(new Vector3(0.82, 0, 0.5)); holder.scale.setScalar(0.01); this.root.add(holder); s.light = holder;
    void this.#stage.clock.tween(520, k => holder.scale.setScalar(Math.max(0.01, 0.8 * k)), ease.spring);
    this.#vfx.sparks(holder.position.clone().setY(0.6), '#ffce6e', 5, 0.3);
  }

  override update(dt: number, now: number): void {
    super.update(dt, now);
    const { calm } = this.#stage.clock;
    this.#stones.forEach((s, i) => { s.glow += ((i === this.eager ? 0.22 : i === this.chosen ? 0.12 : 0) - s.glow) * Math.min(1, dt * 9); for (const m of s.materials) m.paper.glow.value = s.glow; });
    for (const m of this.#mist) m.mesh.position.x = m.x + (calm ? 0 : Math.sin(now * m.speed) * 2.2);
  }
  dispose(): void { for (const m of this.#mist) { m.mesh.geometry.dispose(); m.mesh.material.dispose(); } }
}
