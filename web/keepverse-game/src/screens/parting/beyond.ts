import { dressed, figureOf, heldBy, type Outfit } from '#art';
import { ease } from '#kit';
import { HIGH, NIGHT_GATE, NightGate, Shade, WIDE } from '#places';
import { cut, extent, Puppet } from '#stage';
import { Vector3 } from 'three';

const { FLOOR, AT, LAMP } = NIGHT_GATE, BEFORE = new Vector3(-0.55, FLOOR, 2.5);
/** Where those stand who went before, from the middle of the linen outwards. */
const places = [[1.5, 0.78], [-1.75, 0.84], [0.72, 0.9], [-0.95, 0.94], [2.2, 0.86], [-2.3, 0.9], [0, 1]] as const;

/** The same gate the other way round: somebody who stood at the fire goes back through the linen, and is a shadow among the others. */
export class Beyond extends NightGate {
  readonly #shades: Shade[] = [];
  #who: { puppet: Puppet; shade: Shade; size: number; tall: number; at: Vector3; to: Vector3; seed: number } | null = null;
  #gone = 0;

  /** `before` are the kinds of those who are dead already. */
  async load(before: readonly string[]): Promise<void> {
    this.spill = 0.3;
    await this.build();
    for (const [i, kind] of before.slice(-places.length + 1).entries()) { const s = await Shade.of(kind, i * 5 + 3); this.#settle(s, i); s.dark = 0; this.#shades.push(s); this.door.add(s.root); }
    this.#gone = Math.min(before.length, places.length - 1);
  }
  #settle(s: Shade, i: number): void { const [x, y] = places[i % places.length]!; s.x = x; s.y = y - 0.35; s.size = 0.4; s.far = 0.62; s.way = x > 0 ? -1 : 1; }

  /** They stand before the gate once more, as they were. */
  async bring(kind: string, outfit: Outfit): Promise<void> {
    const old = this.#who;
    if (old) { old.puppet.dispose(); this.#shades.push(old.shade); }
    const art = figureOf(heldBy({ kind, weapon: null, worn: outfit as never })), cutout = await cut(dressed(kind, outfit), { thick: 10, detail: 1.6 }), e = art.stands ?? extent(cutout), size = Math.min(art.size * (art.grand > 1 ? 1 : 1.14), 2.7 / (e.right - e.left)), seed = this.#gone * 3.1 + 1;
    const puppet = new Puppet(cutout, { size, hover: art.hover, sway: art.sway, seed, facing: 1, middle: (e.left + e.right) / 2 }, this.stage.clock), shade = await Shade.of(kind, seed);
    puppet.stand(0); this.folk.add(puppet.root); shade.dark = 0; shade.update(0, true); this.door.add(shade.root);
    this.hurried = false; this.stage.clock.hurry = 1;
    this.#who = { puppet, shade, size, tall: Math.min(puppet.height, e.top * size + art.hover), at: BEFORE.clone(), to: BEFORE.clone(), seed };
  }
  get hand(): Vector3 { const w = this.#who; return w ? w.at.clone().add(new Vector3(0.5, w.tall * 0.48, 0.4)) : BEFORE.clone(); }

  override async open(): Promise<void> {
    const { clock } = this.stage;
    void super.open();
    await clock.wait(420);
    void clock.tween(900, k => { this.linen.power = 0.72 * k; for (const s of this.#shades) s.dark = 0.8 * k; }, ease.out);
    await this.appear();
  }
  async appear(): Promise<void> { const w = this.#who; if (w) await this.stage.clock.tween(900, k => w.puppet.stand(k), ease.spring); }

  /** They turn and go; `through` is when the linen falls shut behind them. */
  async go(through: () => void): Promise<void> {
    const w = this.#who, { clock } = this.stage;
    if (!w) return;
    this.toll();
    await w.puppet.pose({ head: -5, lean: -3 }, 320); await clock.wait(360);
    void w.puppet.pose({}, 400); await w.puppet.face(-1);
    w.to.set(0, FLOOR, AT + 0.55);
    await clock.wait(900);
    this.play('unfold');
    await clock.tween(560, k => { this.linen.open = 0.62 * k; }, ease.inOut);
    w.to.set(0, FLOOR, AT - 0.9);
    await clock.wait(620);
    // On the other side they are what the lamp makes of them.
    w.puppet.root.visible = false; w.puppet.stand(0);
    const s = w.shade, [x, y] = places[this.#gone % places.length]!, own = w.size; s.way = -1; s.x = 0.05; s.y = 0.1; s.size = own; s.far = 0.05; s.dark = 0;
    void clock.tween(420, k => { s.dark = k; });
    await clock.tween(520, k => { this.linen.open = 0.62 * (1 - k); }, ease.inOut);
    this.play('fall'); through();
    await clock.wait(700);
    // Away from the linen, towards the others: smaller, softer, and still there.
    await clock.tween(2300, k => { s.size = own + (0.4 - own) * k; s.x = 0.05 + (x - 0.05) * k; s.y = 0.1 + (y - 0.45) * k; s.far = 0.05 + 0.57 * k; s.step = Math.sin(Math.PI * k); s.dark = 1 - 0.18 * k; this.linen.power = 0.72 - 0.16 * Math.sin(Math.PI * k); }, ease.inOut);
    s.step = 0; s.way = x > 0 ? -1 : 1; this.#gone++;
    clock.hurry = 1;
  }

  protected override get outside(): boolean { return true; }
  override update(dt: number, now: number): void {
    super.update(dt, now);
    const { calm, hurry } = this.stage.clock, w = this.#who;
    for (const s of this.#shades) s.update(now, calm);
    if (!w) return;
    w.shade.update(now, calm);
    const d = w.to.clone().sub(w.at), far = Math.hypot(d.x, d.z);
    if (calm || far < 0.02) w.at.copy(w.to); else w.at.addScaledVector(d, Math.min(1, (dt * hurry * (1.5 + far * 0.5)) / far));
    w.puppet.root.position.set(w.at.x, w.at.y + (far > 0.1 && !calm ? Math.abs(Math.sin(now * 7 + w.seed)) * 0.07 : 0), w.at.z);
    w.puppet.update(now);
  }
  override dispose(): void { super.dispose(); this.#who?.puppet.dispose(); this.#who?.shade.dispose(); for (const s of this.#shades) s.dispose(); }
}
/** What must be seen: the gate with its linen, and whoever stands before it. */
export const seenHere = [[-2.9, FLOOR, 2.9], [2.9, FLOOR, 2.9], [-2.9, HIGH + 0.3, AT], [WIDE * 0.55, HIGH + 0.3, AT], [LAMP.x, FLOOR, 2.9]].map(([x, y, z]) => new Vector3(x, y, z));
