import { Refused, type ContentId, type Commands, type LegionView, type StackView } from '#port';

type Troop = Pick<StackView, 'id' | 'kind' | 'name' | 'text' | 'tier' | 'asks' | 'facts' | 'bodies'>;
type Order = { [C in Extract<keyof Commands, `legion.${string}`>]: { do: C; give: Commands[C]['give'] } }[Extract<keyof Commands, `legion.${string}`>];
interface State { mine: Troop[]; others: { id: string; name: string; stacks: Troop[] }[]; next: number; yielded: boolean }

/** A stand-in for the legion of a server, so that the screen can be tried alone. It starts from the recorded one and a test
 *  keeps it honest about that; like the toy fight it is no place to read or add a rule. */
export class ToyLegion {
  readonly #from: LegionView;
  #state: State;
  constructor(from: LegionView) {
    this.#from = from;
    this.#state = { mine: from.stacks.map(s => ({ ...s })), others: from.others.map(l => ({ ...l, stacks: l.stacks.map(s => ({ ...s })) })), next: 90, yielded: !!from.after?.yielded };
  }

  view(state = this.#state): LegionView {
    const has = new Map(this.#from.leadership.map(l => [l.id, l.has])), mine = this.#led(state.mine, has);
    return {
      ...this.#from, stacks: mine, free: { now: mine.reduce((n, s) => n + s.covered, 0), max: this.#from.free.max },
      leadership: this.#from.leadership.map(l => ({ ...l, used: l.has - has.get(l.id)! })),
      others: state.others.map(l => ({ ...l, stacks: this.#led(l.stacks, new Map()) })), after: this.#from.after && { ...this.#from.after, yielded: state.yielded ? this.#from.after.yielded : null },
    };
  }

  /** Who is covered, who is led and who is neither, in their order. `has` is spent. */
  #led(stacks: readonly Troop[], has: Map<ContentId, number>): StackView[] {
    let free = this.#from.free.max;
    const shares = stacks.map(s => { const covered = s.tier < this.#from.freeBelow ? Math.min(free, s.bodies) : 0; free -= covered; return { s, covered }; }).map(({ s, covered }) => {
      const led = Math.max(0, Math.min(s.bodies - covered, ...s.asks.map(a => Math.floor((has.get(a.id) ?? 0) / a.amount))));
      for (const a of s.asks) has.set(a.id, (has.get(a.id) ?? 0) - led * a.amount);
      return { s, covered, led, short: s.bodies - covered - led, each: s.asks.reduce((n, a) => n + a.amount, 0) };
    });
    // Whoever has nobody to lead them troubles all the others.
    const all = shares.reduce((n, x) => n + x.s.bodies * x.each, 0), unrest = all ? Math.round((10 * 75 * shares.reduce((n, x) => n + x.short * x.each, 0)) / all) / 10 : 0;
    return shares.map(({ s, covered, led, short }) => {
      const control = Math.max(10, Math.round(Math.ceil((1000 * (covered + led)) / s.bodies) * 10 * (100 - unrest)) / 10000);
      return { ...s, covered, led, short, control, astray: control < 100 ? Math.round(1000 / (100 - control)) / 10 : null, wild: control < 50, late: control < 75, leaves: Math.ceil(Math.max(0, 50 - control) * 2) };
    });
  }

  preview(order: Order): LegionView { return this.view(this.#after(order)); }
  send(order: Order): LegionView { this.#state = this.#after(order); return this.view(); }

  #after(order: Order): State {
    const s: State = structuredClone(this.#state), all = [s.mine, ...s.others.map(l => l.stacks)], home = (id: string) => all.find(list => list.some(t => t.id === id)), find = (id: string): Troop => { const t = home(id)?.find(t => t.id === id); if (!t) throw new Refused('There is no such stack.'); return t; };
    const full = (list: readonly Troop[]) => { if (list.length >= this.#from.places) throw new Refused(`A legion has ${this.#from.places} places for stacks, and all are taken.`); };
    const take = (t: Troop, n: number): Troop => { if (n < t.bodies) { t.bodies -= n; return { ...t, id: `stack-${s.next++}`, bodies: n }; } const list = home(t.id)!; list.splice(list.indexOf(t), 1); return t; };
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
    if (order.do === 'legion.name') { const l = s.others.find(l => l.id === order.give.legion), name = order.give.name.trim(); if (!l || !name || name.length > 24) throw new Refused('A name has 1 to 24 letters.'); l.name = name; }
    if (order.do === 'legion.accept') {
      const y = this.#from.after!.yielded!, kin = s.mine.find(t => t.kind === y.kind);
      if (kin) kin.bodies += order.give.bodies;
      else { full(s.mine); s.mine.push({ id: `stack-${s.next++}`, kind: y.kind, name: y.name, text: 'Marsh-born. They wade Water freely.', bodies: order.give.bodies, tier: 3, asks: [{ id: 'finesse', name: 'Finesse', amount: 24 }, { id: 'command', name: 'Command', amount: 16 }], facts: [] }); }
      s.yielded = false;
    }
    return s;
  }
}
