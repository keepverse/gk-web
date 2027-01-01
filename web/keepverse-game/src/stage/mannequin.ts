import { Group } from 'three';
import { ease, type Clock, type Ease } from '#kit';
import { cut, extent, type CutStyle, type Cutout } from './cutout.ts';
import { Puppet, release, type Joints, type PuppetStyle } from './puppet.ts';
import type { Layer } from './stage.ts';

/** The room one figure may take at size 1: to the left and to the right of where it stands, and up. Who needs more is
 *  drawn smaller, and steps aside as far as it must. */
export interface Room { left: number; right: number; tall: number }

/** A figure that changes clothes. Each part is its own picture, so only what changed is cut again. */
export class Mannequin implements Layer {
  readonly root = new Group();
  readonly #clock: Clock;
  readonly #style: PuppetStyle;
  readonly #detail: Partial<CutStyle>;
  readonly #room: Room;
  #puppet: Puppet | null = null;
  #cutout: Cutout | null = null;
  #worn = '';
  #asked = 0;
  #pose: Joints = {};
  #glow = 0;
  /** 0 to 1: light of its own, for something that is only being tried on. */
  shine = 0;

  constructor(clock: Clock, style: PuppetStyle, detail: Partial<CutStyle> = {}, room: Partial<Room> = {}) { this.#clock = clock; this.#style = style; this.#room = { left: 1.15, right: 1.45, tall: 2.6, ...room }; this.#detail = { thick: 10, ...detail }; }

  get height(): number { return this.#puppet?.height ?? 2.4; }

  /** Puts these parts on. The figure turns like a card on a stand and comes round changed. */
  async wear(parts: readonly { name: string; picture: string }[], turn = true): Promise<void> {
    const key = parts.map(p => p.picture).join('|');
    if (key === this.#worn) return;
    this.#worn = key;
    const ask = ++this.#asked, cuts = await Promise.all(parts.map(p => cut(p.picture, this.#detail)));
    if (ask !== this.#asked) return;
    const first = cuts[0]!, whole: Cutout = { width: first.width, height: first.height, cards: cuts.flatMap(c => c.cards) };
    const old = this.#puppet;
    if (old && turn) await this.#clock.tween(85, k => { this.root.rotation.y = (k * Math.PI) / 2; }, ease.in);
    if (ask !== this.#asked) return;
    old?.dispose();
    if (this.#cutout) release(this.#cutout);
    this.#cutout = whole;
    const e = extent(whole), { size, hover } = this.#style, room = this.#room, fit = Math.min(1, (room.left + room.right) / (e.right - e.left), room.tall / (e.top + hover));
    this.#puppet = new Puppet(whole, { ...this.#style, size: size * fit, middle: Math.min(Math.max(0, e.right - room.right / fit), e.left + room.left / fit) }, this.#clock);
    void this.#puppet.pose(this.#pose, 1);
    this.root.add(this.#puppet.root);
    if (!old) this.#puppet.stand(0);
    else if (turn) await this.#clock.tween(240, k => { this.root.rotation.y = (-(1 - k) * Math.PI) / 2; }, ease.back);
    if (ask === this.#asked) this.root.rotation.y = 0;
  }

  rise(ms = 800): Promise<void> { return this.#clock.tween(ms, k => this.#puppet?.stand(k), ease.spring); }

  async pose(to: Joints, ms: number, curve?: Ease): Promise<void> { this.#pose = to; await this.#puppet?.pose(to, ms, curve); }

  update(_dt: number, now: number): void {
    this.#glow += (this.shine - this.#glow) * 0.18;
    this.#puppet?.update(now);
    this.#puppet?.sheet('glow', this.#glow * (0.2 + Math.sin(now * 5) * 0.05));
  }

  dispose(): void { this.#asked++; this.#puppet?.dispose(); if (this.#cutout) release(this.#cutout); }
}
