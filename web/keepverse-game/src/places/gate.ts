import { bell, GATE, grave, lychgate, moon, pine, ridge, rungArtOf, threshold, type RungArt } from '#art';
import { chance, ease, type Synth } from '#kit';
import { assemble, cut, Hinge, layFlat, Tome, type Stage, type Stand, type Vfx } from '#stage';
import { Group, PointLight } from 'three';
import { HIGH, Linen } from './linen.ts';

const FLOOR = -0.14, AT = -1.15, SIZE = 1.72;
/** Where the gate stands, and the lamp behind its linen, in world units; the lamp from the middle of the linen's foot. */
export const NIGHT_GATE = { FLOOR, AT, LAMP: { x: 0, y: HIGH * 0.36 } } as const;

/** The gate of the dead at night, with a linen and a lamp behind it. Who comes through it, and which way, is told by whoever extends it. */
export class NightGate extends Tome {
  protected readonly stage: Stage;
  protected readonly vfx: Vfx;
  protected readonly sound: Synth;
  protected readonly linen = new Linen();
  /** In the gate: what hangs there and what falls on it. */
  protected readonly door = new Group();
  protected readonly folk = new Group();
  readonly #glow = new PointLight('#ffc070', 0, 13, 1.5);
  /** Somebody holds up a light for those who stand before the gate. */
  readonly #lantern = new PointLight('#ffe2b8', 0, 16, 1.3);
  readonly #bell = new Group();
  readonly #hinges: [Hinge, number][] = [];
  #light: RungArt = rungArtOf('');
  #ring = 0;
  /** Nobody waits for it: everything runs as fast as it can, without a sound. */
  protected hurried = false;

  constructor(stage: Stage, vfx: Vfx, sound: Synth) {
    super(stage.clock);
    this.stage = stage; this.vfx = vfx; this.sound = sound;
    stage.sun.color.set('#7c88e6'); stage.sun.intensity = 1.05; stage.sky.color.set('#4d5bb4'); stage.sky.groundColor.set('#2b1f3e'); stage.sky.intensity = 0.8; stage.rim.color.set('#9fb6ff'); stage.rim.intensity = 1.2;
    this.candle = 0.5;
    this.door.position.set(0, FLOOR + 0.16, AT - 0.1); this.door.add(this.linen.root);
    this.#glow.position.set(0, 1.5, AT + 1.9);
    this.#lantern.position.set(-1.6, 3.6, 7.2);
    this.root.add(this.door, this.#glow, this.#lantern, this.folk);
    this.linen.light(this.#light, this.#light, 0);
    this.door.visible = false;
  }

  protected async build(): Promise<void> {
    const d = chance(41), stands: Stand[] = [
      { picture: moon(), x: -5.9, z: -9.9, y: 4.9, size: 1.15, hang: true, glow: 0.8 },
      { picture: ridge(d, '#3c4078', '#6a6fae', 250, 1), x: -6, z: -10, size: 3 }, { picture: ridge(d, '#3c4078', '#6a6fae', 240, 1), x: 6.4, z: -9.95, size: 3 }, { picture: ridge(d, '#262a56', '#474d86', 150, 0), x: 0.4, z: -9.3, size: 3.3 },
      ...([[-10.8, -7.2, 2.1], [-9.2, -8, 1.7], [-7.6, -7.4, 1.9], [-6.1, -8.2, 1.4], [6.2, -8, 1.5], [7.7, -7.3, 1.9], [9.3, -7.9, 1.8], [11, -6.8, 2.2], [-11.6, -4.4, 2.2], [11.5, -3.8, 2.1], [-4.9, -5.6, 1.7], [5, -5.5, 1.75]] as const).map(([x, z, size]): Stand => ({ picture: pine(d, '#152a48', '#33567e'), x, z, size })),
      ...([[-5.9, -2.2, 1], [-7.4, -0.9, 0.95], [-5.5, 0.9, 0.85], [-7.9, 1.9, 1.05], [-6.3, 3.4, 0.9], [5.8, -2.3, 1], [7.3, -1, 0.95], [5.6, 0.8, 0.9], [7.9, 1.7, 1], [6.4, 3.3, 0.9]] as const).map(([x, z, size], i): Stand => ({ picture: grave(d, i % 3 === 0), x, z, size, turn: (d() - 0.5) * 0.4 })),
    ];
    const [ground, door, ring] = await Promise.all([cut(threshold(d), { thick: 6, margin: 3 }), cut(lychgate(d), { thick: 12, margin: 5, detail: 1.35 }), cut(bell(), { thick: 9, margin: 3 }), this.furnish(stands)]);
    const floor = layFlat(ground, FLOOR - 0.03, 2.5); floor.position.z -= 2.1; this.root.add(floor);
    const gate = assemble(door).group, hinge = new Hinge(gate, -0.02); gate.scale.setScalar(SIZE); hinge.root.position.set(0, FLOOR, AT); this.root.add(hinge.root); this.#hinges.push([hinge, 150]);
    const b = assemble(ring).group; b.position.y = -130 / 215; this.#bell.add(b); this.#bell.scale.setScalar(0.62); this.#bell.position.set(0, (GATE.height - 64) / 215, 0.24); gate.add(this.#bell);
  }

  override open(): Promise<unknown> {
    const { clock } = this.stage;
    for (const [h, wait] of this.#hinges) void h.rise(clock, 950, wait);
    // The linen hangs in the gate, so it comes up with it: alone it is a black board.
    void clock.wait(420).then(() => { this.door.visible = true; return clock.tween(620, k => this.door.scale.set(1, Math.max(0.01, k), 1), ease.out); });
    return super.open();
  }
  hurry(): void { this.hurried = true; this.stage.clock.hurry = 22; }
  protected play(...cue: Parameters<Synth['play']>): void { if (!this.hurried) this.sound.play(...cue); }
  /** One stroke of the bell, and it swings for a while. */
  protected toll(): void { this.#ring = 1; this.play('toll'); }
  /** The light of the lamp goes over to that of another rung, and swells on its way. */
  protected async turn(to: RungArt, ms: number, swell: number): Promise<void> {
    const from = this.#light, start = this.linen.power, end = 0.95 + to.rays * 0.35;
    this.#light = to;
    await this.stage.clock.tween(ms, k => { this.linen.light(from, to, Math.min(1, k * 1.5)); this.linen.power = start + (end - start) * k + Math.sin(Math.PI * k) * swell; }, ease.out);
  }
  /** Whether somebody stands before the gate, who should be seen: then there is a light on this side too. */
  protected get outside(): boolean { return false; }
  /** How much of the lamp's light falls on the ground before the gate. */
  protected spill = 1;

  override update(dt: number, now: number): void {
    super.update(dt, now);
    const { calm, hurry } = this.stage.clock, flick = calm ? 0 : Math.sin(now * 9.7) * 0.5 + Math.sin(now * 16.3 + 1) * 0.3;
    this.linen.update(calm ? 0 : now);
    // Once the way is free the light stands behind those who come, and not among them.
    const free = Math.max(this.linen.open, this.linen.fallen); this.#glow.position.z = AT + 1.9 - 3.1 * free;
    this.#glow.color.copy(this.linen.tone); this.#glow.intensity = this.linen.power * (26 + flick * 2.4) * (1 - 0.35 * free) * this.spill;
    this.#lantern.intensity += ((this.outside ? 46 : 0) - this.#lantern.intensity) * Math.min(1, dt * 3 * hurry);
    this.#ring = Math.max(0, this.#ring - dt * 0.42); this.#bell.rotation.z = calm ? 0 : Math.sin(now * 7.2) * 0.5 * this.#ring * this.#ring;
  }
  dispose(): void { this.linen.dispose(); }
}
