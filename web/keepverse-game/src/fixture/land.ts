import type { Hex, LandLegion, MapReport, MapView, Told, WayPreview } from '#port';
import climb from './climb.json';
import recorded from './map.json';

const sides: readonly Hex[] = [{ q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 }, { q: -1, r: 0 }, { q: 0, r: -1 }, { q: 1, r: -1 }];
const prices: Record<string, number | undefined> = { 'ground.open': 2, 'ground.brush': 3, 'ground.water': 6 };

/** A recorded land one can walk on. Nothing new is found on it, but for what one climb showed when it was recorded. */
export class ToyLand {
  #map = structuredClone(recorded) as unknown as MapView;
  #climbed = false;

  view(): MapView { return this.#map; }

  way(to: Hex): WayPreview {
    const path = this.#path(to), { effort, creeps } = this.#us;
    let left = effort.now, spent = 0;
    const nights: Hex[] = [];
    path.forEach((h, n) => { const cost = this.#price(h)! * (creeps ? 2 : 1); if (cost > left) { nights.push(path[n - 1] ?? this.#us.at); left = effort.max; } left -= cost; spent += cost; });
    // Who arrives in the evening can be ordered again in the morning.
    return { path, nights, effort: spent, left: nights.length ? effort.max : left };
  }

  go(to: Hex): MapReport { this.#path(to); return this.#walk({ goal: to }); }
  end(): MapReport { const report = this.#us.goal ? this.#walk({}) : { told: [], map: this.#map }; this.#map = { ...this.#map, day: this.#map.day + 1 }; this.#change({ effort: { now: this.#us.effort.max, max: this.#us.effort.max } }); return { ...report, map: this.#map }; }
  creep(creeps: boolean): MapReport { this.#change({ creeps, effort: { ...this.#us.effort, now: this.#us.effort.now - (creeps ? this.#map.costs.crouch : 0) } }); return { told: [], map: this.#map }; }
  halt(): MapReport { this.#change({ goal: null }); return { told: [], map: this.#map }; }

  use(thing: string): MapReport {
    const t = this.#map.pieces.find(p => p.id === thing)!, use = t.uses[0]!, used: Told = { what: 'used', day: this.#map.day, at: t.at, who: this.#us.id, whom: thing, numbers: Object.fromEntries(use.gives.map(g => [g.id, g.have])) };
    this.#change({ effort: { ...this.#us.effort, now: this.#us.effort.now - use.effort } });
    if (!use.sees) { this.#map = { ...this.#map, pieces: this.#map.pieces.map(p => (p === t ? { ...p, state: 'Bare', uses: [] } : p)) }; return { told: [used], map: this.#map }; }
    const { thing: top, sighted, ...seen } = structuredClone(climb) as unknown as { thing: string; sighted: Told[] } & Pick<MapView, 'rows' | 'ages' | 'names' | 'pieces'>;
    if (thing !== top || this.#climbed) return { told: [used], map: this.#map };
    this.#climbed = true;
    this.#map = { ...this.#map, ...seen };
    return { told: [used, ...sighted], map: this.#map };
  }

  get #us(): LandLegion { return this.#map.legions[0]!; }
  #change(now: Partial<LandLegion>): void { this.#map = { ...this.#map, legions: [{ ...this.#us, ...now }] }; }

  #walk(now: Partial<LandLegion>): MapReport {
    this.#change(now);
    const told: Told[] = [], path = this.#path(this.#us.goal!);
    for (const at of path) {
      const cost = this.#price(at)! * (this.#us.creeps ? 2 : 1), { now: left, max } = this.#us.effort;
      if (cost > left) break;
      told.push({ what: 'moved', day: this.#map.day, at, who: this.#us.id, whom: null, numbers: { effort: cost } });
      this.#change({ at, effort: { now: left - cost, max }, atCamp: at.q === this.#map.camp.q && at.r === this.#map.camp.r, goal: at === path.at(-1) ? null : this.#us.goal });
    }
    return { told, map: this.#map };
  }

  #index(h: Hex): number { const c = h.q + (h.r >> 1); return c < 0 || c >= this.#map.wide || h.r < 0 || h.r >= this.#map.rows.length ? -1 : h.r * this.#map.wide + c; }
  #price(h: Hex): number | undefined {
    const i = this.#index(h);
    if (i < 0 || this.#map.pieces.some(p => p.kind === 'wild' && p.at.q === h.q && p.at.r === h.r)) return undefined;
    const sign = this.#map.rows[h.r]![i % this.#map.wide]!;
    return sign === ' ' ? 2 : prices[this.#map.legend[sign]!];
  }

  /** The cheapest way, or the refusal a real land gives. */
  #path(to: Hex): Hex[] {
    const start = this.#us.at, near = this.#map.pieces.some(p => p.kind === 'wild' && p.at.q === to.q && p.at.r === to.r), done = (h: Hex) => near ? sides.some(s => h.q + s.q === to.q && h.r + s.r === to.r) : h.q === to.q && h.r === to.r;
    if (done(start)) throw new Error(near ? 'They stand beside them already.' : 'They are there already.');
    if (!near && this.#price(to) === undefined) throw new Error('Nobody can stand there.');
    const cost = new Map([[this.#index(start), 0]]), from = new Map<number, Hex>(), open = [start];
    while (open.length) {
      open.sort((a, b) => cost.get(this.#index(a))! - cost.get(this.#index(b))!);
      const h = open.shift()!;
      if (done(h)) { const way = [h]; for (let p = from.get(this.#index(h)); p && p !== start; p = from.get(this.#index(p))) way.unshift(p); return way; }
      for (const s of sides) {
        const n = { q: h.q + s.q, r: h.r + s.r }, price = this.#price(n), all = cost.get(this.#index(h))! + (price ?? 0);
        if (price === undefined || all >= (cost.get(this.#index(n)) ?? Infinity)) continue;
        cost.set(this.#index(n), all); from.set(this.#index(n), h); open.push(n);
      }
    }
    throw new Error('No way leads there that anyone knows of.');
  }
}
