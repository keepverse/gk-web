import { dressedParts, fern, figureOf, inksOf, moon, pine, post, ridge, seat, type Outfit } from '#art';
import { chance, ease } from '#kit';
import { Hearth, Linen, Shade, WIDE, type Glow } from '#places';
import { assemble, cut, extent, Hinge, Mannequin, Tome, type Stage, type Stand, type Vfx } from '#stage';
import { Group, Vector3 } from 'three';

const FLOOR = -0.14, FIRE = new Vector3(-3.15, 0, 2.2), AT = new Vector3(-0.7, FLOOR, 1.5);

/** The cloth of the hero's tent: the fire throws the shadow of whoever stands behind them on it. */
const CLOTH = new Vector3(0.2, FLOOR + 0.1, -1.5), HEARTH: Glow = { light: ['#ffdba0', '#d98a52', '#7d4038'], rays: 0 };

/** So large that everybody fills the cloth, a boar as well as a seraph. */
const largerThanLife = async (kind: string): Promise<number> => { const art = figureOf(kind), { left, right, top } = art.stands ?? extent(await cut(art.draw(inksOf('warband')), { thick: 10 })); return Math.min(3.15 / top, 3.7 / (right - left)); };

/** One evening, one fire, and somebody on the other side of it. */
export class Fireside extends Tome {
  readonly #stage: Stage;
  readonly #fire: Hearth;
  readonly #who: Mannequin;
  readonly #stands = new Group();
  readonly #log: Hinge[] = [];
  readonly #tall: number;
  #turned = false;
  #cloth: { linen: Linen; shade: Shade | null; glow: Glow; turn: number } | null = null;

  constructor(stage: Stage, vfx: Vfx, species: string) {
    super(stage.clock);
    this.#stage = stage;
    stage.sun.color.set('#7078d8'); stage.sun.intensity = 0.8; stage.sky.color.set('#4b57ad'); stage.sky.groundColor.set('#3a2034'); stage.sky.intensity = 0.75; stage.rim.color.set('#ff9d6c'); stage.rim.intensity = 1.3;
    this.candle = 0.3;
    this.#fire = new Hearth(stage, vfx, FIRE, FLOOR);
    const art = figureOf(species); this.#tall = art.stands?.top ?? 2.5;
    this.#who = new Mannequin(stage.clock, { size: 1.16 * Math.min(1.25, art.grand), hover: art.hover, sway: art.sway, seed: 3, facing: 1 }, { detail: 2 }, art.stands ? { left: 2.3, right: 2.3, tall: 2.9 } : { left: 1.35, right: 1.6, tall: 2.9 });
    this.#stands.position.copy(AT); this.#stands.add(this.#who.root); this.root.add(this.#fire.root, this.#stands);
  }

  async load(species: string, outfit: Outfit): Promise<void> {
    const d = chance(57), stands: Stand[] = [
      { picture: moon(), x: 1.2, z: -9.9, y: 5.1, size: 1, hang: true, glow: 0.7 }, { picture: ridge(d, '#343a70', '#5f66a6', 240, 1), x: -6, z: -10, size: 3 }, { picture: ridge(d, '#343a70', '#5f66a6', 230, 1), x: 6, z: -9.95, size: 3 },
      ...([[-9.8, -6.9, 2], [-8.2, -7.6, 1.7], [-6.8, -6.2, 1.9], [-5.1, -7.4, 1.5], [-3.5, -6.6, 1.7], [-1.6, -7.7, 1.5], [0.4, -6.9, 1.8], [2.2, -7.5, 1.5], [3.9, -6.6, 1.9], [5.8, -7.3, 1.8], [7.6, -6.4, 2.1], [-7.6, -2.6, 2.2], [5.4, -2.9, 2.1]] as const).map(([x, z, size]): Stand => ({ picture: pine(d, '#16304a', '#3a5f7c'), x, z, size })),
      ...([[-5.3, 1.1, 0.9], [2.6, -0.8, 0.9], [-4.9, -1.4, 0.8]] as const).map(([x, z, size]): Stand => ({ picture: fern(d, '#173b46', '#3c7a72'), x, z, size })),
    ];
    const log = assemble(await cut(seat(), { thick: 11, margin: 5 })).group, hinge = new Hinge(log, -0.07); hinge.root.position.set(1.35, FLOOR, 0.5); this.root.add(hinge.root); this.#log.push(hinge);
    await Promise.all([this.furnish(stands), this.#fire.load(), this.wear(species, outfit, false)]);
  }
  wear(species: string, outfit: Outfit, turn = true): Promise<void> { return this.#who.wear(dressedParts(species, outfit), turn); }

  /** Whoever has lost faith looks away. */
  away(turned: boolean): void {
    if (turned === this.#turned) return;
    this.#turned = turned;
    void this.#stage.clock.tween(260, k => { this.#who.root.scale.x = turned ? 1 - 2 * k : 2 * k - 1; }, ease.inOut);
  }
  /** Behind the hero, and only there, is the side of a tent. */
  async pitch(): Promise<void> {
    const linen = new Linen(), frame = assemble(await cut(post(), { thick: 11, margin: 5 }));
    linen.light(HEARTH, HEARTH, 0); linen.power = 0; linen.root.position.copy(CLOTH); linen.root.scale.setScalar(1.06); this.root.add(linen.root);
    for (const side of [-1, 1] as const) { const p = side < 0 ? frame.group : assemble(await cut(post(), { thick: 11, margin: 5 })).group, hinge = new Hinge(p, -0.03); p.scale.set(-side * 1.42, 1.42, 1.42); hinge.root.position.set(CLOTH.x + side * (WIDE * 0.53 + 0.34), FLOOR, CLOTH.z + 0.05); this.root.add(hinge.root); this.#log.push(hinge); }
    this.#cloth = { linen, shade: null, glow: HEARTH, turn: 0 };
  }
  /** Whoever stands behind the hero: as a shadow larger than life, and the cloth takes the colour of what they strike with. Null for nobody. */
  async behind(who: { kind: string; glow: Glow } | null, sure = true): Promise<void> {
    const c = this.#cloth;
    if (!c) return;
    const turn = ++c.turn, next = who ? await Shade.of(who.kind, 4) : null, size = who ? await largerThanLife(who.kind) : 1, old = c.shade, from = c.glow, to = who?.glow ?? HEARTH;
    if (turn !== c.turn) { next?.dispose(); return; }
    c.shade = next; c.glow = to;
    if (next) { Object.assign(next, { x: 0.98, y: 0.1, size, far: 0.42, dark: 0, way: 1 }); c.linen.root.add(next.root); }
    const was = old?.dark ?? 0, power = c.linen.power;
    await this.#stage.clock.tween(460, k => { if (old) old.dark = was * (1 - k); if (next) next.dark = (sure ? 1 : 0.72) * k; c.linen.light(from, to, k); c.linen.power = power + ((who ? 0.74 : 0.34) - power) * k; }, ease.out);
    old?.dispose();
  }
  nod(): void { void this.#who.pose({ lean: 7, head: -6, arm: 12 }, 180).then(() => this.#who.pose({}, 460, ease.back)); }

  /** Where the hand is that holds their end of the cord. */
  get hand(): Vector3 { return AT.clone().add(new Vector3(this.#turned ? -0.15 : 0.5, Math.min(this.#who.height, this.#tall) * 0.5, 0.5)); }

  override open(): Promise<unknown> { this.#fire.open(); for (const l of this.#log) void l.rise(this.#stage.clock, 800, 260); void this.#stage.clock.wait(420).then(() => this.#who.rise(900)); return super.open(); }
  override update(dt: number, now: number): void { super.update(dt, now); this.#fire.update(dt, now); this.#who.update(dt, now); const c = this.#cloth, { calm } = this.#stage.clock; if (c) { c.linen.update(calm ? 0 : now); c.shade?.update(now * 0.6, calm); } }
  dispose(): void { this.#who.dispose(); this.#cloth?.shade?.dispose(); this.#cloth?.linen.dispose(); }
}
/** What must be in the picture: the fire, and somebody with room over their head. */
export const SEEN = { x: 0.55, y: 1.42, z: 1.7, near: 0.315, pitch: 0.12 } as const;
