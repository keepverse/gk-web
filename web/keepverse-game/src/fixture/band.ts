import { Refused, type Barter, type BackView, type BurdenView, type Commands, type LineView, type MarketView, type Why, type Ways, type ScaleView, type StoresView, type ThingView } from '#port';

type Move = Commands['band.move']['give'];
interface State { burden: BurdenView; market: MarketView }
type Open<T> = { -readonly [K in keyof T]: T[K] };
const round = (n: number, to = 1000) => Math.round(n * to) / to;

/** A stand-in for who carries what and for the peddler, so that both screens can be tried alone. It starts from the recorded
 *  pages and changes them by rough sums; like the toy fight it is no place to read or add a rule. */
export class ToyBand {
  readonly #levels: BurdenView['levels'];
  #state: State;
  constructor(burden: BurdenView, market: MarketView) { this.#levels = burden.levels; this.#state = { burden, market }; }

  get burden(): BurdenView { return this.#state.burden; }
  get market(): MarketView { return this.#state.market; }

  foresee(give: Move | null): BurdenView { return this.#after(give).burden; }
  send(give: Move | null): BurdenView { this.#state = this.#after(give); return this.burden; }
  #after(give: Move | null): State { const s = structuredClone(this.#state) as State; return { ...s, burden: give ? this.#moved(s.burden, 'good' in give ? give.good : give.item, 'good' in give ? give.n : 1, give.from, give.to) : this.#packed(s.burden) }; }

  /** How much fuller one more of it makes a back. */
  #room(v: BurdenView, what: string, b: BackView): number { const each = [...v.goods, ...v.gear].find(w => w.id === what)?.best.find(h => h.back === b.id)?.each ?? 1; return 100 / (Math.max(0.1, each) * b.bodies); }
  #level(b: Open<BackView>): void {
    const at = this.#levels.findIndex(l => b.share <= l.upTo), runs = b.kind === 'species.lancer' || b.kind === 'species.bramble-boar', flies = b.kind === 'species.gryphon' || b.kind === 'species.seraph', of = (i: number) => { const l = this.#levels[i]; return l ? { ...l, takes: l.takes.filter(t => (runs || !t.startsWith('no ')) && (flies || !t.startsWith('cannot'))) } : null; };
    b.level = of(at < 0 ? this.#levels.length - 1 : at)!; b.next = of(at < 0 ? this.#levels.length : at + 1);
  }
  #load(v: BurdenView, b: Open<BackView>, what: string, n: number): void {
    const ware = [...v.goods, ...v.gear].find(w => w.id === what), had = b.pack.find(p => p.id === what);
    b.share = Math.max(0, Math.round(b.share + n * this.#room(v, what, b)));
    b.load = { ...b.load, used: Math.max(0, round(b.load.used + n * (ware?.weight ?? 1), 10)) }; b.slots = { ...b.slots, used: Math.max(0, round(b.slots.used + n / (ware?.perSlot ?? 1), 10)) };
    b.pack = had ? b.pack.map(p => (p === had ? { ...p, n: p.n + n } : p)).filter(p => p.n > 0) : [...b.pack, { id: what, name: ware?.name ?? what, n, byHand: 0, gear: !!ware?.item }];
    if (!b.pack.length) b.share = 0;
    this.#level(b);
  }

  #moved(v: BurdenView, what: string, n: number, from: string, to: string): BurdenView {
    const back = (id: string) => v.line.find(b => b.id === id) as Open<BackView> | undefined, a = back(from), b = back(to), lying = v.ground.filter(g => g.id === what), there = a ? a.pack.find(p => p.id === what)?.n ?? 0 : lying.reduce((k, g) => k + g.n, 0);
    if (from === to) throw new Refused('It is there already.');
    if (n < 1 || n > there) throw new Refused(there ? `Move from 1 to ${there}.` : 'There is none of it there.');
    const name = a?.pack.find(p => p.id === what)?.name ?? lying[0]!.name, gear = a?.pack.find(p => p.id === what)?.gear ?? lying[0]!.gear;
    if (b) { const fits = Math.floor((100 - b.share) / this.#room(v, what, b) + 1e-9); if (fits < n) throw new Refused(fits < 1 ? 'No more of it fits there.' : `Only ${fits} more of it fit there.`); }
    let ground = [...v.ground];
    if (a) this.#load(v, a, what, -n); else { let left = n; ground = ground.map(g => { const k = g.id === what ? Math.min(left, g.n) : 0; left -= k; return { ...g, n: g.n - k }; }).filter(g => g.n > 0); }
    if (b) { this.#load(v, b, what, n); b.pack = b.pack.map(p => (p.id === what ? { ...p, byHand: p.n } : p)); }
    else { const had = ground.find(g => g.id === what); ground = had ? ground.map(g => (g === had ? { ...g, n: g.n + n } : g)) : [...ground, { id: what, name, n, from: 'yours', byHand: true, gear }]; }
    return this.#counted({ ...v, ground });
  }
  /** Everything back to whoever has room for it. */
  #packed(v: BurdenView): BurdenView {
    for (const b of v.line as Open<BackView>[]) b.pack = b.pack.map(p => ({ ...p, byHand: 0 }));
    const ground = v.ground.flatMap(g => { let left = g.n; for (const b of [...v.line].sort((x, y) => x.share - y.share) as Open<BackView>[]) { const k = Math.min(left, Math.floor((100 - b.share) / this.#room(v, g.id, b) + 1e-9)); if (k > 0) { this.#load(v, b, g.id, k); left -= k; } } return left ? [{ ...g, n: left }] : []; });
    return this.#counted({ ...v, ground });
  }
  #counted(v: BurdenView): BurdenView { const on = (id: string) => v.line.reduce((k, b) => k + (b.pack.find(p => p.id === id)?.n ?? 0), 0); return { ...v, goods: v.goods.map(g => ({ ...g, n: on(g.id) })), gear: v.gear.map(g => ({ ...g, n: on(g.id) })) }; }

  /** What a night makes of the stores, at the fire or out on the land: rough again. */
  night(atCamp: boolean): BurdenView {
    const s = this.burden.stores, less = (n: number, by: number) => round(Math.max(0, n - by), 10);
    return { ...this.burden, stores: { ...s, food: less(s.food, 1), water: atCamp ? s.water : less(s.water, 1), fresh: Math.min(100, s.fresh + (atCamp ? 40 : 15)), soon: s.soon.filter(x => x.nights > 1).map(x => ({ ...x, nights: x.nights - 1 })), spoilt: s.soon.filter(x => x.nights <= 1).map(x => ({ id: x.id, name: x.name, n: x.n })) } };
  }
  sleep(atCamp: boolean): void { this.#state = { ...this.#state, burden: this.night(atCamp) }; }

  // ---- the peddler
  /** What they give for the next `n` of a good, from now. The pages tell no amounts, so the toy counts in what they do tell: how a good stands to the best. */
  #worth(id: string, n: number): number { const y = this.market.yours.find(g => g.id === id)!, step = this.market.peddler.step; let sum = 0; for (let i = 0; i < n; i++) sum += round(y.share * 0.9 ** (i < y.until ? 0 : 1 + Math.floor((i - y.until) / step))); return round(sum); }
  /** What they ask, from the first way to pay it; what cannot be paid is dearer than anything. */
  #asks(ways: Ways): number { const way = ways[0]; return way ? round(way.reduce((k, t) => k + (this.market.yours.some(y => y.id === t.id) ? this.#worth(t.id, t.n) : this.market.spare.find(s => s.item.id === t.id)?.share ?? 0), 0)) : 1e6; }
  #scale({ give, take }: Barter): ScaleView {
    const m = this.market, goods = Object.entries(give.goods).filter(([, n]) => n > 0), bodies = Object.entries(take.bodies).filter(([, n]) => n > 0), food = Object.entries(take.food ?? {}).filter(([, n]) => n > 0);
    for (const [id, n] of goods) if ((m.yours.find(y => y.id === id)?.have ?? 0) < n) throw new Refused('You do not carry so much of it.');
    for (const [kind, n] of bodies) if ((m.people.find(p => p.kind === kind)?.bodies ?? 0) < n) throw new Refused('There are not so many of them.');
    for (const [id, n] of food) if ((m.food.find(f => f.id === id)?.n ?? 0) < n) throw new Refused('There is not so much of it.');
    const gave: LineView[] = [...goods.map(([id, n]): LineView => { const y = m.yours.find(g => g.id === id)!; return { id, name: y.name, n, why: [...new Set<Why>([...y.why, ...(n > y.until ? ['tiring' as const] : [])])] }; }), ...give.items.map((id): LineView => { const s = m.spare.find(x => x.item.id === id)!; return { id, name: s.item.name, n: 1, why: [] }; })];
    const took: LineView[] = [...take.items.map((id): LineView => { const g = m.gear.find(x => x.item.id === id)!; return { id, name: g.item.name, n: 1, why: [] }; }), ...food.map(([id, n]): LineView => ({ id, name: m.food.find(f => f.id === id)!.name, n, why: [] })), ...bodies.map(([kind, n]): LineView => { const p = m.people.find(x => x.kind === kind)!; return { id: kind, name: p.name, n, why: [] }; })];
    const gives = round(goods.reduce((k, [id, n]) => k + this.#worth(id, n), 0) + give.items.reduce((k, id) => k + m.spare.find(x => x.item.id === id)!.share, 0)), asks = round(take.items.reduce((k, id) => k + this.#asks(m.gear.find(x => x.item.id === id)!.ways), 0) + bodies.reduce((k, [kind, n]) => k + this.#asks(m.people.find(x => x.kind === kind)!.ways) * n, 0) + food.reduce((k, [id, n]) => k + this.#asks(m.food.find(f => f.id === id)!.ways) * n, 0));
    const even = this.#even(give.goods, gives, asks);
    const level = gives >= asks;
    return { give: gave, take: took, level, stand: level ? even?.back.length ? 'over' : 'level' : gives < asks * 0.75 ? 'far' : 'nearly', tips: Math.round((100 * (gives - asks)) / Math.max(gives, asks, 1)), even, ground: this.burden.ground };
  }
  #even(goods: Readonly<Record<string, number>>, gives: number, asks: number): ScaleView['even'] {
    const thing = (id: string, n: number): ThingView => ({ id, name: this.market.yours.find(y => y.id === id)!.name, n }), had = (id: string) => goods[id] ?? 0;
    let short = asks - gives;
    if (short <= 0) { const back = Object.entries(goods).sort().flatMap(([id, n]) => { let k = 0; while (k < n && this.#worth(id, n) - this.#worth(id, n - k - 1) <= -short) k++; if (k) short += this.#worth(id, n) - this.#worth(id, n - k); return k ? [thing(id, k)] : []; }); return back.length ? { add: [], back } : null; }
    const add: ThingView[] = [];
    for (const y of [...this.market.yours].sort((a, b) => b.share - a.share)) { let k = 0; while (short > 0 && had(y.id) + k < y.have) { short -= this.#worth(y.id, had(y.id) + k + 1) - this.#worth(y.id, had(y.id) + k); k++; } if (k) add.push(thing(y.id, k)); }
    return short > 0 ? null : { add, back: [] };
  }
  barter(give: Barter): { scale: ScaleView } & State { const scale = this.#scale(give); return { scale, ...this.#bartered(give) }; }
  trade(give: Barter): MarketView { if (!this.#scale(give).level) throw new Refused('They ask for more than that.'); this.#state = this.#bartered(give); return this.market; }
  #bartered({ give, take }: Barter): State {
    let { burden: v, market: m } = structuredClone(this.#state) as State;
    const off = (id: string, n: number) => { let left = n; for (const b of [...v.line].sort((x, y) => y.share - x.share) as Open<BackView>[]) { const k = Math.min(left, b.pack.find(p => p.id === id)?.n ?? 0); if (k) this.#load(v, b, id, -k); left -= k; } };
    for (const [id, n] of Object.entries(give.goods)) off(id, n);
    for (const id of give.items) off(id, 1);
    const step = m.peddler.step, bought = m.gear.filter(g => take.items.includes(g.item.id));
    m = { ...m, yours: m.yours.map(y => { const n = give.goods[y.id] ?? 0, given = y.given + n; return { ...y, have: y.have - n, given, until: step - (given % step), why: [...new Set<Why>([...y.why, ...(given >= step ? ['tiring' as const] : [])])], share: Math.max(1, Math.round(this.#worth(y.id, n + 1) - this.#worth(y.id, n))) }; }).filter(y => y.have > 0),
      spare: [...m.spare.filter(s => !give.items.includes(s.item.id)), ...bought.map(g => ({ item: g.item, share: 40 }))], gear: m.gear.filter(g => !bought.includes(g)), people: m.people.map(p => ({ ...p, bodies: p.bodies - (take.bodies[p.kind] ?? 0) })).filter(p => p.bodies > 0) };
    v = { ...v, line: v.line.map(b => { const more = take.bodies[b.kind] ?? 0; if (!more || b.id === 'hero') return b; const k = b.bodies / (b.bodies + more), fresh: Open<BackView> = { ...b, bodies: b.bodies + more, share: Math.round(b.share * k), load: { ...b.load, has: round(b.load.has / k, 10) }, slots: { ...b.slots, has: round(b.slots.has / k, 10) } }; this.#level(fresh); return fresh; }),
      gear: [...v.gear.filter(w => !give.items.includes(w.id)), ...bought.map(g => ({ id: g.item.id, name: g.item.name, text: '', n: 0, weight: 4, perSlot: 1, tags: [], best: v.line.map(b => ({ back: b.id, name: b.name, each: 3 })), item: g.item }))] };
    for (const g of bought) { const b = [...v.line].sort((x, y) => x.share - y.share)[0] as Open<BackView> | undefined; if (b) this.#load(v, b, g.item.id, 1); }
    // Food goes onto the first back, and the stores last so much longer.
    const stores: Open<StoresView> = { ...v.stores }, first = v.line[0] as Open<BackView> | undefined;
    for (const [id, n] of Object.entries(take.food ?? {})) {
      const f = m.food.find(x => x.id === id)!, more = (f.days / f.n) * n;
      if (id === 'good.grain' || id === 'good.meat') stores.food = round(stores.food + more, 10); else stores.water = round(stores.water + more, 10);
      if (first) this.#load(v, first, id, n);
    }
    m = { ...m, food: m.food.map(f => ({ ...f, n: f.n - (take.food?.[f.id] ?? 0), days: round((f.days / f.n) * (f.n - (take.food?.[f.id] ?? 0)), 10) })).filter(f => f.n > 0) };
    return { burden: { ...this.#counted(v), stores }, market: m };
  }
}
