import type { ContentId, DeedPreview, Hex, LandLegion, LandPiece, MapReport, MapView, OmenView, TileView, Told, TrackView, UsePreview, WayPreview, WelcomePreview } from '#port';
import later from './later.json';
import livingLater from './living-later.json';
import living from './living.json';
import recorded from './map.json';

const sides: readonly Hex[] = [{ q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 }, { q: -1, r: 0 }, { q: 0, r: -1 }, { q: 1, r: -1 }];
const prices: Record<string, number | undefined> = { 'ground.open': 2, 'ground.brush': 3, 'ground.water': 6, 'ground.ash': 2, 'ground.ice': 2 };
/** What a night makes of a ground by itself, and what fire takes. */
const overnight: Record<string, string | undefined> = { 'ground.ember': 'ground.ash', 'ground.ice': 'ground.water' }, burns = new Set(['ground.brush', 'ground.bramble']), EMBER = 'ground.ember';
const SIGHT = 5;
/** Whether somebody has left the legion no choice. */
const forced = (told: readonly Told[]): boolean => told.some(t => t.what === 'attacked' || t.what === 'cornered');
/** What a thing is once its use is used up. */
const spent: Record<string, string> = { 'thing.rubbing-stone': 'Bare', 'thing.pitch-pool': 'Burnt out', 'thing.moon-cap': 'Cut', 'thing.fallen-star': 'A hole in the ground' }, taken: Record<string, string> = { 'thing.moon-cap': 'Eaten', 'thing.fallen-star': 'Cold' };
/** What was found on later days; `nights`: what a night brings, by how many there have been. */
interface Later { rows: readonly string[]; pieces: readonly LandPiece[]; nights?: Readonly<Record<string, { piece?: LandPiece; omen?: OmenView; /** Of whom somebody tells. */ heard?: string }>>; /** What people call whoever comes by a fortune. */ leader?: string; /** What they told on the first morning. */ heard?: MapView['heard'] }
const apart = (a: Hex, b: Hex): number => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
const same = (a: Hex, b: Hex): boolean => a.q === b.q && a.r === b.r;

/** A recorded land one can walk on and change. What is found on it is what was found when it was recorded, on later days. */
export class ToyLand {
  #map: MapView;
  readonly #later: Later;
  #nights = 0;
  #souls = 30;
  /** Who came along, all of them. */
  readonly #joined = new Set<string>();
  /** Herds that have answered today already. */
  readonly #answered = new Set<string>();

  /** `alive`: the page of a day with tracks on it, harm foretold, and a herd that has come by a fortune. */
  constructor(alive = false) { this.#later = (alive ? livingLater : later) as unknown as Later; this.#map = { ...structuredClone(alive ? living : recorded) as unknown as MapView, heard: this.#later.heard ?? [] }; }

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
  creep(creeps: boolean): MapReport { this.#change({ creeps }); this.#change({ noticedAt: Math.max(0, this.#us.noticedAt + (creeps ? -2 : 2)) }); if (creeps) this.#pay(this.#map.costs.crouch); return this.#report([]); }
  halt(): MapReport { this.#change({ goal: null }); return this.#report([]); }
  #report(told: Told[]): MapReport { return { told, map: this.#map, place: forced(told) ? 'battle' : 'map' }; }

  /** Who is on the way walks on; then fire takes what is beside it, and burns down where it was. */
  end(): MapReport {
    const told = this.#us.goal ? [...this.#walk({}).told] : [], { day } = this.#map, next = new Map<string, TileView>();
    for (const at of this.#map.threatened) if ((at.q * 7 + at.r * 13 + day * 5) % 10 < 6) next.set(`${at.q} ${at.r}`, { at, ground: EMBER });
    this.#each((at, ground) => { const to = overnight[ground]; if (to) next.set(`${at.q} ${at.r}`, { at, ground: to }); });
    for (const { at, ground } of next.values()) { this.#lay(at, ground); told.push({ what: 'changed', day, at, who: ground, whom: null, numbers: {} }); }
    if (forced(told)) return this.#report(told);
    this.#map = { ...this.#map, tracks: this.#map.tracks.flatMap(t => (t.age < 3 ? [{ ...t, age: t.age + 1 }] : [])) };
    for (const p of this.#map.pieces) if (p.kind === 'wild' && !p.hearsay) told.push(...this.#roam(p, day));
    told.push(...this.#befall(day));
    this.#answered.clear();
    this.#map = { ...this.#map, day: day + 1, ages: this.#map.ages.map(a => (a >= 0 ? a + 1 : a)), pieces: this.#map.pieces.map(p => ({ ...p, ago: p.ago + 1, asks: null })), threatened: this.#tinder() };
    this.#look(this.#us.at, SIGHT);
    this.#change({ effort: { now: this.#us.effort.max, max: this.#us.effort.max } });
    return this.#report(told);
  }

  /** A night of theirs: to what they smell, or else home, and the tracks of it. Whoever stays by such a thing has it in the morning. */
  #roam(p: LandPiece, day: number): Told[] {
    const bait = p.fortune ? null : this.#map.pieces.filter(t => t.kind === 'thing' && t.fortune?.by.includes(p.name) && apart(t.at, p.at) <= t.fortune.draws).sort((a, b) => apart(a.at, p.at) - apart(b.at, p.at))[0], f = bait?.fortune;
    if (bait && f && apart(bait.at, p.at) <= f.within) {
      this.#piece(p.id, { fortune: { ...f, name: this.#later.leader ?? null } }); this.#piece(bait.id, { state: taken[bait.what]!, fortune: null, uses: [] });
      return [{ what: 'found', day, at: bait.at, who: p.id, whom: bait.id, numbers: {} }];
    }
    const to = bait?.at ?? p.home, way = to && !same(to, p.at) ? this.#walked(p, to, 4) : [];
    return way.length && apart(way.at(-1)!, this.#us.at) <= SIGHT ? [{ what: 'roamed', day, at: way.at(-1)!, who: p.id, whom: null, numbers: {} }] : [];
  }
  /** They go there, as far as they get, and leave their tracks. */
  #walked(p: LandPiece, to: Hex, most: number): Hex[] {
    let way: Hex[];
    try { way = this.#path(to, p.at).slice(0, most).filter(h => !same(h, this.#us.at)); } catch { return []; }
    const made = way.map((h, i): TrackView => ({ at: way[i - 1] ?? p.at, to: h, age: 0, what: p.what, name: p.name, bodies: p.bodies }));
    this.#map = { ...this.#map, tracks: [...this.#map.tracks.filter(t => !made.some(m => same(m.at, t.at))), ...made] };
    if (way.length) this.#piece(p.id, { at: way.at(-1)! });
    return way;
  }
  /** What the land does in a night: the weather goes on, what was foretold comes, and something new may be in the air. */
  #befall(day: number): Told[] {
    const told: Told[] = [], { now, since } = this.#map.sky, turned = since >= 4, { piece, omen, heard } = this.#later.nights?.[String(++this.#nights)] ?? {}, of = this.#map.pieces.find(p => p.id === heard), days = turned ? 1 : since + 1;
    for (const o of this.#map.omens) if (o.in < 2) { if (this.#ground(o.at)) this.#lay(o.at, o.lays); told.push({ what: 'came', day, at: o.at, who: o.rule, whom: o.rule, numbers: {} }); }
    if (piece) told.push({ what: 'came', day, at: piece.at, who: piece.id, whom: piece.what, numbers: {} });
    if (omen) told.push({ what: 'foretold', day, at: omen.at, who: omen.rule, whom: omen.rule, numbers: { days: omen.in } });
    if (of) told.push({ what: 'heard', day: day + 1, at: of.at, who: of.id, whom: null, numbers: {} });
    this.#map = {
      ...this.#map, heard: [], sky: { now: turned ? (now === 'dry' ? 'wet' : 'dry') : now, since: days, changes: days > 2 ? 5 - days : null }, pieces: [...this.#map.pieces, ...(piece ? [{ ...piece, ago: -1 }] : [])],
      omens: [...this.#map.omens.flatMap(o => (o.in < 2 ? [] : [{ ...o, in: o.in - 1 }])), ...(omen ? [omen] : [])],
    };
    return told;
  }

  /** What those do who notice the legion where it stands now. */
  #stir(): Told[] {
    const told: Told[] = [], us = this.#us;
    for (const p of this.#map.pieces) {
      if (p.kind !== 'wild' || p.ago || p.hearsay || this.#answered.has(p.id) || apart(p.at, us.at) > us.noticedAt) continue;
      this.#answered.add(p.id);
      const tell = (what: string, numbers = {}) => { told.push({ what, day: this.#map.day, at: p.at, who: p.id, whom: us.id, numbers }); };
      if (p.mood === 'hostile') { this.#change({ goal: null }); tell('attacked'); break; }
      if (p.mood === 'wary' && !p.fortune) { const way = this.#walked(p, this.#away(p), 5); if (!way.length) { this.#change({ goal: null }); tell('cornered'); break; } tell('fled', { to: this.#index(way.at(-1)!) }); } else if (p.fortune) tell('watched'); else { this.#piece(p.id, { asks: 4 }); tell('willing'); }
    }
    return told;
  }
  /** Where in reach it is farthest from us. */
  #away(p: LandPiece): Hex { let to = p.at; this.#each(h => { if (this.#price(h) !== undefined && apart(h, p.at) <= 5 && apart(h, this.#us.at) > apart(to, this.#us.at)) to = h; }); return to; }

  foreseeWelcome(whom: string, asked?: number): WelcomePreview {
    const p = this.#map.pieces.find(p => p.id === whom)!, bodies = asked ?? Math.min(p.bodies, Math.max(1, Math.floor(this.#souls / (p.asks ?? 1)))), souls = bodies * (p.asks ?? 0);
    if (p.asks === null) throw new Error(p.fortune ? `They follow ${p.fortune.name}, and nobody else.` : this.#answered.has(whom) ? 'They let you be today, and no more. Tomorrow they may think otherwise.' : 'They have not noticed you yet. Let them see you first.');
    if (apart(this.#us.at, p.at) > 1) throw new Error('They would come along. Walk up to them first.');
    if (souls > this.#souls) throw new Error(`That takes ${souls} souls, and you have ${this.#souls}.`);
    return { bodies, of: p.bodies, souls, left: this.#souls - souls };
  }
  welcome(whom: string, asked?: number): MapReport {
    const { bodies, souls } = this.foreseeWelcome(whom, asked), p = this.#map.pieces.find(p => p.id === whom)!, ours = this.#us.stacks.find(s => s.kind === p.what);
    this.#souls -= souls;
    if (bodies < p.bodies) this.#piece(whom, { bodies: p.bodies - bodies, asks: null }); else { this.#joined.add(whom); this.#map = { ...this.#map, pieces: this.#map.pieces.filter(o => o.id !== whom) }; }
    this.#change({ stacks: ours ? this.#us.stacks.map(s => (s === ours ? { ...s, bodies: s.bodies + bodies } : s)) : [...this.#us.stacks, { kind: p.what, name: p.name, bodies }] });
    return this.#report([]);
  }

  foresee(deed: ContentId, to: Hex): DeedPreview {
    const d = this.#map.deeds.find(d => d.id === deed)!, makes = d.makes[this.#ground(to) ?? ''];
    if (apart(this.#us.at, to) > 1) throw new Error('It is too far away. Walk up to it first.');
    if (!d.can) throw new Error('Nobody in this legion can do that.');
    if (!makes) throw new Error('Nothing would come of it there.');
    if (this.#us.effort.now < d.effort) throw new Error('They are too tired for that today. End the day first.');
    return { effort: d.effort, makes, threatened: this.#after(() => this.#lay(to, makes)), gives: [] };
  }
  act(deed: ContentId, to: Hex): MapReport {
    const { makes, effort } = this.foresee(deed, to);
    this.#pay(effort); this.#lay(to, makes); this.#look(this.#us.at, SIGHT);
    const turned = this.#map.omens.filter(o => same(o.at, to)).map((o): Told => ({ what: 'averted', day: this.#map.day, at: to, who: o.rule, whom: o.rule, numbers: {} }));
    this.#map = { ...this.#map, threatened: this.#tinder(), omens: this.#map.omens.filter(o => !same(o.at, to)) };
    return this.#report([{ what: 'changed', day: this.#map.day, at: to, who: this.#us.id, whom: deed, numbers: { effort } }, ...turned]);
  }

  foreseeUse(thing: string, use: string): UsePreview {
    const t = this.#map.pieces.find(p => p.id === thing)!, u = t.uses.find(u => u.with === use)!, deed = this.#map.deeds.find(d => d.id === use), effort = deed?.effort ?? u.effort, changes = use === 'deed.burn' ? this.#sets(t) : [];
    if (apart(this.#us.at, t.at) > 1) throw new Error('It is too far away. Walk up to it first.');
    if (this.#us.effort.now < effort) throw new Error('They are too tired for that today. End the day first.');
    let unseen = 0;
    if (u.sees) this.#map.ages.forEach((a, i) => { const r = Math.floor(i / this.#map.wide); if (a < 0 && apart({ q: (i % this.#map.wide) - (r >> 1), r }, t.at) <= u.sees) unseen++; });
    return { effort, unseen, changes, threatened: changes.length ? this.#after(() => { for (const c of changes) this.#lay(c.at, c.ground); }) : this.#map.threatened };
  }
  use(thing: string, use: string): MapReport {
    const { effort, changes } = this.foreseeUse(thing, use), t = this.#map.pieces.find(p => p.id === thing)!, u = t.uses.find(u => u.with === use)!, { day } = this.#map, who = this.#us.id;
    this.#pay(effort);
    for (const c of changes) this.#lay(c.at, c.ground);
    if (!u.sees) this.#piece(thing, { state: spent[t.what]!, uses: [], fortune: null });
    this.#map = { ...this.#map, threatened: this.#tinder() };
    const sighted = u.sees ? this.#look(t.at, u.sees) : [];
    if (u.sees) this.#look(this.#us.at, SIGHT);
    return this.#report([...changes.map((c): Told => ({ what: 'changed', day, at: c.at, who, whom: thing, numbers: { effort: 0 } })), { what: 'used', day, at: t.at, who, whom: thing, numbers: Object.fromEntries(u.gives.map(g => [g.id, g.have])) }, ...sighted]);
  }

  get #us(): LandLegion { return this.#map.legions[0]!; }
  #change(now: Partial<LandLegion>): void { this.#map = { ...this.#map, legions: [{ ...this.#us, ...now }] }; }
  #piece(id: string, now: Partial<LandPiece>): void { this.#map = { ...this.#map, pieces: this.#map.pieces.map(p => (p.id === id ? { ...p, ...now } : p)) }; }
  #pay(effort: number): void { this.#change({ effort: { ...this.#us.effort, now: this.#us.effort.now - effort } }); }

  #ground(h: Hex): string | undefined { const i = this.#index(h); return i < 0 ? undefined : this.#map.legend[this.#map.rows[h.r]![i % this.#map.wide]!]; }
  #lay(h: Hex, ground: string): void {
    const sign = Object.entries(this.#map.legend).find(([, g]) => g === ground)![0], c = this.#index(h) % this.#map.wide;
    this.#map = { ...this.#map, rows: this.#map.rows.map((r, i) => (i === h.r ? r.slice(0, c) + sign + r.slice(c + 1) : r)) };
  }
  #each(run: (at: Hex, ground: string, i: number) => void): void { this.#map.ages.forEach((_, i) => { const r = Math.floor(i / this.#map.wide), at = { q: (i % this.#map.wide) - (r >> 1), r }, ground = this.#ground(at); if (ground) run(at, ground, i); }); }
  /** What may burn tonight, and what might if something were done that is then taken back. */
  #tinder(): Hex[] { const out: Hex[] = []; this.#each((at, ground) => { if (burns.has(ground) && sides.some(s => this.#ground({ q: at.q + s.q, r: at.r + s.r }) === EMBER)) out.push(at); }); return out; }
  #after(change: () => void): Hex[] { const was = this.#map; change(); const out = this.#tinder(); this.#map = was; return out; }
  /** What one spark at a pool of pitch sets alight. */
  #sets(t: LandPiece): TileView[] { const out: TileView[] = []; this.#each((at, ground) => { if (burns.has(ground) && apart(at, t.at) <= 3) out.push({ at, ground: EMBER }); }); return out; }

  /** Sees so far around a place, over everything: the sample has no hills.*/
  #look(from: Hex, far: number): Told[] {
    const { wide } = this.#map, ages = [...this.#map.ages], rows = this.#map.rows.map(r => [...r]), fresh = this.#later.pieces.filter(p => apart(p.at, from) <= far && !this.#joined.has(p.id) && !this.#map.pieces.some(o => o.id === p.id));
    for (let i = 0; i < ages.length; i++) { const r = Math.floor(i / wide), c = i % wide; if (apart({ q: c - (r >> 1), r }, from) > far) continue; if (rows[r]![c] === ' ') rows[r]![c] = this.#later.rows[r]![c]!; if (rows[r]![c] !== ' ') ages[i] = 0; }
    this.#map = { ...this.#map, ages, rows: rows.map(r => r.join('')), pieces: [...this.#map.pieces.map(p => (apart(p.at, from) <= far && !p.hearsay ? { ...p, ago: 0 } : p)), ...fresh.map(p => ({ ...p, ago: 0 }))] };
    return fresh.map(p => ({ what: 'sighted', day: this.#map.day, at: p.at, who: this.#us.id, whom: p.id, numbers: {} }));
  }

  #walk(now: Partial<LandLegion>): MapReport {
    this.#change(now);
    const told: Told[] = [], goal = this.#us.goal!, path = this.#path(goal);
    for (const at of path) {
      const cost = this.#price(at)! * (this.#us.creeps ? 2 : 1), { now: left, max } = this.#us.effort;
      if (cost > left) break;
      told.push({ what: 'moved', day: this.#map.day, at, who: this.#us.id, whom: null, numbers: { effort: cost } });
      this.#change({ at, effort: { now: left - cost, max }, atCamp: same(at, this.#map.camp), goal: at === path.at(-1) ? null : goal });
      const seen = this.#look(at, SIGHT);
      told.push(...seen, ...this.#stir());
      if (forced(told)) break;
      // Something new: they stop and ask.
      if (seen.length && this.#us.goal) { told.push({ what: 'stopped', day: this.#map.day, at: goal, who: this.#us.id, whom: seen[0]!.whom, numbers: {} }); this.#change({ goal: null }); break; }
    }
    return this.#report(told);
  }

  #index(h: Hex): number { const c = h.q + (h.r >> 1); return c < 0 || c >= this.#map.wide || h.r < 0 || h.r >= this.#map.rows.length ? -1 : h.r * this.#map.wide + c; }
  #price(h: Hex): number | undefined {
    if (this.#index(h) < 0 || this.#map.pieces.some(p => p.kind === 'wild' && same(p.at, h))) return undefined;
    const ground = this.#ground(h);
    return ground ? prices[ground] : 2;
  }

  /** The cheapest way, or the refusal a real land gives. */
  #path(to: Hex, start = this.#us.at): Hex[] {
    const near = this.#map.pieces.some(p => p.kind === 'wild' && same(p.at, to)), done = (h: Hex) => near ? apart(h, to) === 1 : same(h, to);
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
