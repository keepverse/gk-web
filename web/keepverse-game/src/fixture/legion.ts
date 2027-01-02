import { Refused, type ContentId, type Commands, type LegionView, type PersonView, type StackView } from '#port';

type Troop = Pick<StackView, 'id' | 'kind' | 'name' | 'text' | 'tier' | 'asks' | 'facts' | 'bodies' | 'lent' | 'level' | 'xp' | 'xpToNext'> & { leader: string };
type Order = { [C in Extract<keyof Commands, `legion.${string}`>]: { do: C; give: Commands[C]['give'] } }[Extract<keyof Commands, `legion.${string}`>];
interface State { mine: Troop[]; others: { id: string; name: string; stacks: Troop[] }[]; marching: string[]; next: number; yielded: boolean }
const HERO = 'hero', by = (id: string) => Number(/\d+$/.exec(id)?.[0] ?? 0);

/** A stand-in for the legion of a server, so that the screen can be tried alone. It starts from the recorded one and a test
 *  keeps it honest about that; like the toy fight it is no place to read or add a rule. */
export class ToyLegion {
  #from: LegionView;
  #state: State;
  constructor(from: LegionView) {
    this.#from = from;
    const leads = (id: string) => from.leaders.find(l => l.leads.includes(id))?.id ?? HERO;
    this.#state = { mine: from.stacks.map(s => ({ ...s, leader: leads(s.id) })), others: from.others.map(l => ({ ...l, stacks: l.stacks.map(s => ({ ...s, leader: HERO })) })), marching: from.leaders.filter(l => l.marches).map(l => l.id), next: 90, yielded: !!from.after?.yielded };
  }

  view(state = this.#state): LegionView {
    const leaders = [...this.#from.leaders].sort((a, b) => by(a.id) - by(b.id)).map(l => ({ ...l, marches: state.marching.includes(l.id), leads: state.mine.filter(s => s.leader === l.id).map(s => s.id) })), marching = leaders.filter(l => l.marches);
    const has = new Map(marching.map(l => [l.id, new Map(l.leadership.map(x => [x.id, x.has]))])), mine = this.#led(state.mine, has);
    return {
      ...this.#from, stacks: mine, free: { now: mine.reduce((n, s) => n + s.covered, 0), max: this.#from.free.max },
      leaders: [...marching, ...leaders.filter(l => !l.marches)].map(l => ({ ...l, leadership: l.leadership.map(x => ({ ...x, used: l.marches ? x.has - has.get(l.id)!.get(x.id)! : 0 })) })),
      others: state.others.map(l => ({ ...l, stacks: this.#led(l.stacks, new Map()) })), after: this.#from.after && { ...this.#from.after, yielded: state.yielded ? this.#from.after.yielded : null },
    };
  }

  /** Who is covered, who is led and who is neither, in their order. `has` is what every leader has, and it is spent. */
  #led(stacks: readonly Troop[], has: Map<string, Map<ContentId, number>>): StackView[] {
    let free = this.#from.free.max;
    const shares = stacks.map(s => { const covered = s.tier < this.#from.freeBelow ? Math.min(free, s.bodies) : 0; free -= covered; return { s, covered, led: 0 }; }), hero = has.get(HERO);
    const pay = (x: (typeof shares)[number], own: Map<ContentId, number>) => { const n = Math.max(0, Math.min(x.s.bodies - x.covered - x.led, ...x.s.asks.map(a => Math.floor((own.get(a.id) ?? 0) / a.amount)))); x.led += n; for (const a of x.s.asks) own.set(a.id, (own.get(a.id) ?? 0) - n * a.amount); };
    for (const [id, own] of [...has].sort(([a], [b]) => Number(a === HERO) - Number(b === HERO))) for (const x of shares) if (x.s.leader === id) pay(x, own);
    // The hero helps out with what is left.
    if (hero) for (const x of shares) pay(x, hero);
    // Whoever has nobody to lead them troubles all the others.
    const each = (s: Troop) => s.asks.reduce((n, a) => n + a.amount, 0), short = (x: (typeof shares)[number]) => x.s.bodies - x.covered - x.led;
    const all = shares.reduce((n, x) => n + x.s.bodies * each(x.s), 0), unrest = all ? Math.round((10 * 75 * shares.reduce((n, x) => n + short(x) * each(x.s), 0)) / all) / 10 : 0;
    return shares.map(x => {
      const { leader: _, ...s } = x.s, { covered, led } = x, control = Math.max(10, Math.round(Math.ceil((1000 * (covered + led)) / s.bodies) * 10 * (100 - unrest)) / 10000);
      return { ...s, covered, led, short: short(x), lacks: short(x) ? s.asks.filter(a => (hero?.get(a.id) ?? 0) < a.amount).map(a => ({ id: a.id, name: a.name, left: hero?.get(a.id) ?? 0, asks: a.amount })) : [],
        control, astray: control < 100 ? Math.round(1000 / (100 - control)) / 10 : null, wild: control < 50, late: control < 75, leaves: Math.ceil(Math.max(0, 50 - control) * 2) };
    });
  }

  /** Someone new has a name now. They rest, and could lead. */
  born(p: PersonView): void {
    const like = this.#from.leaders.find(l => l.kind === p.kind && l.id !== HERO) ?? this.#from.leaders.at(-1)!;
    this.#from = { ...this.#from, leaders: [...this.#from.leaders, { ...like, id: p.id, kind: p.kind, name: p.name, level: p.level, marches: false, rests: 0, leads: [], leadership: like.leadership.map(x => ({ ...x, used: 0 })) }] };
  }
  take(kind: ContentId, name: string, bodies: number): void { this.#take(this.#state, kind, name, bodies, 1); this.#state.mine = this.#state.mine.filter(t => t.bodies > 0); }
  /** The legion with them in it. */
  with(kind: ContentId, name: string, bodies: number): LegionView { const s = structuredClone(this.#state); this.#take(s, kind, name, bodies, 1); return this.view(s); }

  /** Bodies from elsewhere: to their own kind, or to a place of their own. */
  #take(s: State, kind: ContentId, name: string, bodies: number, level: number): void {
    const kin = s.mine.find(t => t.kind === kind);
    // Who is new waters down what they know.
    if (kin) { if (bodies > 0) kin.level = Math.max(1, Math.floor((kin.level * kin.bodies + level * bodies) / (kin.bodies + bodies))); kin.bodies += bodies; return; }
    if (s.mine.length >= this.#from.places) throw new Refused(`A legion has ${this.#from.places} places for stacks, and all are taken.`);
    s.mine.push({ id: `stack-${s.next++}`, kind, name, text: '', level, xp: 0, xpToNext: 100, bodies, lent: 0, tier: 3, asks: [{ id: 'finesse', name: 'Finesse', amount: 24 }, { id: 'command', name: 'Command', amount: 16 }], facts: [], leader: HERO });
  }

  preview(order: Order): LegionView { return this.view(this.#after(order)); }
  send(order: Order): LegionView { this.#state = this.#after(order); return this.view(); }

  #after(order: Order): State {
    const s: State = structuredClone(this.#state), all = [s.mine, ...s.others.map(l => l.stacks)], home = (id: string) => all.find(list => list.some(t => t.id === id)), find = (id: string): Troop => { const t = home(id)?.find(t => t.id === id); if (!t) throw new Refused('There is no such stack.'); return t; };
    const full = (list: readonly Troop[]) => { if (list.length >= this.#from.places) throw new Refused(`A legion has ${this.#from.places} places for stacks, and all are taken.`); };
    const take = (t: Troop, n: number): Troop => { if (n < t.bodies) { t.bodies -= n; return { ...t, id: `stack-${s.next++}`, bodies: n, lent: 0 }; } const list = home(t.id)!; list.splice(list.indexOf(t), 1); t.leader = HERO; return t; };
    if (order.do === 'legion.order') s.mine = order.give.stacks.map(find);
    if (order.do === 'legion.split') { const t = find(order.give.stack), list = home(t.id)!; full(list); if (order.give.bodies < 1 || order.give.bodies >= t.bodies) throw new Refused(`Take from 1 to ${t.bodies - 1}.`); list.push(take(t, order.give.bodies)); }
    if (order.do === 'legion.join') { const t = find(order.give.stack), to = find(order.give.into); if (t.kind !== to.kind) throw new Refused(`${t.name} do not fight as ${to.name}.`); to.bodies += take(t, t.bodies).bodies; }
    if (order.do === 'legion.send') {
      const t = find(order.give.stack);
      let to = order.give.legion === null ? s.mine : s.others.find(l => l.id === order.give.legion)?.stacks;
      if (!to) { const n = s.next++; s.others.push({ id: `legion-${n}`, name: `${t.name} ${s.others.length + 1}`, stacks: (to = []) }); }
      const kin = to.find(k => k.kind === t.kind);
      if (!kin) full(to);
      const part = take(t, order.give.bodies);
      if (kin) kin.bodies += part.bodies; else to.push(part);
      s.others = s.others.filter(l => l.stacks.length);
    }
    if (order.do === 'legion.lead') {
      const { stack, who } = order.give, t = s.mine.find(x => x.id === stack), l = this.#from.leaders.find(x => x.id === who);
      if (!t) throw new Refused('There is no such stack beside the hero.');
      if (!l || !s.marching.includes(who)) throw new Refused('There is nobody of that name who marches.');
      if (t.leader === who) throw new Refused(`${l.name} leads them already.`);
      if (l.most !== null && s.mine.filter(x => x.leader === who).length >= l.most) throw new Refused(`${l.name} leads ${l.most} stacks, and nobody but the hero can lead more.`);
      t.leader = who;
    }
    if (order.do === 'legion.station') {
      const { who, marches } = order.give, l = this.#from.leaders.find(x => x.id === who);
      if (!l || who === HERO) throw new Refused('The hero always marches.');
      if (marches === s.marching.includes(who)) throw new Refused(marches ? `${l.name} marches already.` : `${l.name} rests already.`);
      if (marches && l.rests) throw new Refused(`${l.name} fell, and rests for ${l.rests} more ${l.rests === 1 ? 'fight' : 'fights'}.`);
      if (marches && s.marching.length > this.#from.commanders) throw new Refused(`A legion has ${this.#from.commanders} places for commanders, and all are taken.`);
      s.marching = marches ? [...s.marching, who] : s.marching.filter(x => x !== who);
      if (!marches) for (const t of s.mine) if (t.leader === who) t.leader = HERO;
    }
    if (order.do === 'legion.name') { const l = s.others.find(l => l.id === order.give.legion), name = order.give.name.trim(); if (!l || !name || name.length > 24) throw new Refused('A name has 1 to 24 letters.'); l.name = name; }
    if (order.do === 'legion.accept') { const y = this.#from.after!.yielded!; this.#take(s, y.kind, y.name, order.give.bodies, y.level); s.yielded = false; }
    return s;
  }
}
