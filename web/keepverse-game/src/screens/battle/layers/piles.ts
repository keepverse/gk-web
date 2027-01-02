import { iconOf, pilePicture } from '#art';
import { thingsIn } from '#band';
import type { Spot } from '#board';
import { ease, h, Spring, svg, type Theme } from '#kit';
import { hexKey, type IntentView, type PileView } from '#port';
import { assemble, cut, place, type Stage } from '#stage';
import { Group, Vector3, type Material, Mesh } from 'three';
import type { PileLayer } from '../layers.ts';

/** Where packs lie on a hex: in its middle while nobody stands there, else at the feet, one beside the other. */
const AT_FEET = [[-0.54, 0.4], [0.56, 0.36], [-0.2, 0.62], [0.24, 0.6]] as const, FREE = [[0, 0.24], [0.46, 0.3], [-0.46, 0.34], [0.1, 0.5]] as const;
const SIZE = { feet: 0.5, free: 0.66 }, LEAN = -0.62, FLOOR = 0.17;
interface Lying { view: PileView; nth: number; holder: Group; card: Group | null; drawn: string; x: number; z: number; size: number; /** Squashed by its own weight when it comes down. */ squash: Spring; /** On its way down it is not where it will lie. */ flight: Vector3 | null; tag: HTMLElement }

/** Packs on the ground. One that somebody means to take says so, and whoever has one how long it still takes over the rim. */
export class Piles implements PileLayer {
  readonly root = new Group();
  readonly #page = h('div', { class: 'piles', 'aria-hidden': 'true' });
  readonly #stage: Stage;
  readonly #spots: ReadonlyMap<string, Spot>;
  readonly #theme: Theme;
  readonly #all = new Map<string, Lying>();
  /** By the one who has a pack of others. */
  readonly #thieves = new Map<string, HTMLElement>();
  #gone = false;

  constructor(holder: HTMLElement, stage: Stage, spots: ReadonlyMap<string, Spot>, theme: Theme) { this.#stage = stage; this.#spots = spots; this.#theme = theme; holder.append(this.#page); }

  has(owner: string): boolean { return this.#all.has(owner); }
  where(owner: string): Vector3 { const p = this.#all.get(owner); return p ? new Vector3(p.x, 0.35, p.z) : new Vector3(); }

  show(all: readonly PileView[]): void {
    const piles = all.filter(v => !v.by);
    for (const tag of this.#thieves.values()) tag.remove();
    this.#thieves.clear();
    for (const { by, off } of all) if (by && !this.#thieves.has(by)) {
      const tag = h('div', { class: `pile-tag thief on${off === 1 ? ' soon' : ''}` }, svg(iconOf('mark.pack')), svg(iconOf('mark.leave')), h('span', null, off ?? '\u2013'));
      this.#thieves.set(by, tag); this.#page.append(tag);
    }
    for (const [owner, p] of this.#all) if (!piles.some(v => v.owner === owner)) { this.#all.delete(owner); p.tag.remove(); this.#clear(p.holder); }
    for (const v of piles) { const had = this.#all.get(v.owner); if (had) { had.view = v; had.nth = this.#nth(v); this.#draw(had); } else this.#lay(v); }
  }

  async fall(view: PileView, from: Vector3): Promise<void> {
    if (this.#all.has(view.owner)) return;
    const p = this.#lay(view), to = this.#rest(p), { clock } = this.#stage;
    p.flight = from.clone();
    await clock.tween(330, k => { p.flight = from.clone().lerp(new Vector3(to.x, FLOOR, to.z), k).add(new Vector3(0, Math.sin(k * Math.PI) * 0.55, 0)); p.holder.rotation.z = (1 - k) * 0.7; }, ease.in);
    p.flight = null; p.holder.rotation.z = 0; p.squash.speed = -7;
  }

  async lift(owner: string, to: Vector3): Promise<void> {
    const p = this.#all.get(owner), { clock } = this.#stage;
    if (!p) return;
    const from = new Vector3(p.x, FLOOR, p.z);
    p.tag.remove();
    await clock.tween(280, k => { p.flight = from.clone().lerp(to, k).add(new Vector3(0, Math.sin(k * Math.PI) * 0.4, 0)); p.holder.rotation.z = -k * 0.5; }, ease.out);
    this.#all.delete(owner); this.#clear(p.holder);
  }

  threaten(intents: readonly IntentView[]): void {
    for (const p of this.#all.values()) {
      const by = intents.filter(i => i.takes.some(t => t.owner === p.view.owner));
      p.tag.classList.toggle('on', by.length > 0); p.tag.classList.toggle('guess', by.length > 0 && !by.some(i => i.sure));
    }
  }

  #nth(v: PileView): number { let n = 0; for (const o of this.#all.values()) { if (o.view.owner === v.owner) break; if (hexKey(o.view.at) === hexKey(v.at)) n++; } return Math.min(n, AT_FEET.length - 1); }
  #rest(p: Lying): { x: number; z: number; size: number } {
    const at = place(p.view.at), taken = [...this.#spots.values()].some(s => Math.hypot(s.x - at.x, s.z - at.z) < 0.7), [dx, dz] = (taken ? AT_FEET : FREE)[p.nth]!;
    return { x: at.x + dx, z: at.z + dz, size: taken ? SIZE.feet : SIZE.free };
  }
  #lay(view: PileView): Lying {
    const p: Lying = { view, nth: 0, holder: new Group(), card: null, drawn: '', x: 0, z: 0, size: 1, squash: new Spring(1, 260, 13), flight: null, tag: h('div', { class: `pile-tag ${view.side}` }, svg(iconOf('mark.pack'))) };
    this.#all.set(view.owner, p); p.nth = this.#nth(view);
    Object.assign(p, this.#rest(p));
    p.holder.rotation.x = LEAN; this.root.add(p.holder); this.#page.append(p.tag);
    this.#draw(p);
    return p;
  }
  #draw(p: Lying): void {
    const { holds, side } = p.view, picture = pilePicture(thingsIn(holds).slice(0, 3).map(t => t.id), this.#theme[side]);
    if (picture === p.drawn) return;
    p.drawn = picture;
    void cut(picture, { thick: 9, margin: 7, detail: 1, band: { ink: side === 'enemy' ? '#ff3f5f' : '#2fe0b8', wide: 9 } }).then(c => {
      if (p.drawn !== picture || this.#gone) return;
      if (p.card) this.#clear(p.card);
      p.card = assemble(c).group; p.holder.add(p.card);
    });
  }
  #clear(g: Group): void { g.removeFromParent(); g.traverse(o => { if (o instanceof Mesh) (o.material as Material).dispose(); }); }

  update(dt: number): void {
    const follow = this.#stage.clock.calm ? 1 : 1 - Math.exp(-dt * 9), top = new Vector3();
    this.#follow();
    for (const p of this.#all.values()) {
      const to = this.#rest(p), s = this.#stage.clock.calm ? (p.squash.value = 1) : p.squash.step(dt);
      p.x += (to.x - p.x) * follow; p.z += (to.z - p.z) * follow; p.size += (to.size - p.size) * follow;
      if (p.flight) p.holder.position.copy(p.flight); else p.holder.position.set(p.x, FLOOR, p.z);
      p.holder.scale.set(p.size * (2 - s), p.size * Math.max(0.5, s), p.size);
      // Over the pack while somebody stands there, for then a plate lies before it; else where that plate would be.
      const free = to.size === SIZE.free, hex = place(p.view.at), at = this.#stage.project(free ? top.set(p.x, 0.12, hex.z + 0.94) : top.set(p.x, FLOOR + p.size * 0.95, p.z - p.size * 0.75)), wide = this.#stage.project(top.set(p.x + 0.866, FLOOR, p.z)).x - this.#stage.project(top.set(p.x - 0.866, FLOOR, p.z)).x;
      p.tag.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`; p.tag.style.fontSize = `${Math.min(24, Math.max(10.5, wide * 0.142)).toFixed(1)}px`;
    }
  }
  /** Beside the pack on its back. */
  #follow(): void {
    for (const [by, tag] of this.#thieves) {
      const s = this.#spots.get(by);
      tag.classList.toggle('on', !!s);
      if (!s) continue;
      const at = this.#stage.project(new Vector3(s.x - s.facing * 0.62, s.y + s.tall * 0.95, s.z));
      tag.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -50%)`;
    }
  }
  dispose(): void { this.#gone = true; this.#page.remove(); for (const p of this.#all.values()) this.#clear(p.holder); }
}
