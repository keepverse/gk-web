import { Refused, type AltarView, type CalledView, type PersonView } from '#port';
import type { ToyLegion } from './legion.ts';

/** Repeatable, like everything drawn from a seed. */
const dice = (seed: number) => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

/** A stand-in for the altar of a server. It starts from the recorded one; who answers is drawn by the recorded chances. No place to
 *  read or add a rule. */
export class ToyAltar {
  #view: AltarView;
  #people: PersonView[];
  readonly #names: readonly string[];
  readonly #sure: ReadonlyMap<string, number>;
  readonly #legion: ToyLegion;
  readonly #roll = dice(20270102);
  constructor(from: AltarView, people: readonly PersonView[], legion: ToyLegion) { this.#view = from; this.#people = [...people]; this.#legion = legion; this.#names = people.filter(p => p.traits.length).map(p => p.name.split(' ')[0]!); this.#sure = new Map(from.rungs.flatMap(r => (r.sureIn === null ? [] : [[r.id, r.sureIn]]))); }

  view(): AltarView { return this.#view; }
  people(): PersonView[] { const marching = new Set(this.#legion.view().leaders.filter(l => l.marches).map(l => l.id)); return this.#people.map(p => ({ ...p, marches: marching.has(p.id) })); }

  call(rite: string, count: 1 | 10): CalledView {
    const r = this.#view.rites.find(x => x.id === rite);
    if (!r) throw new Refused('There is no such rite.');
    this.#pay(count === 10 ? r.ten : r.one);
    const least = this.#view.rungs.findIndex(x => x.name === this.#view.first);
    this.#view = { ...this.#view, first: null };
    const came = Array.from({ length: count }, (_, i) => this.#one(r.name, i === 0 && least >= 0 ? least : count === 10 && i === 9 ? 2 : Infinity));
    return { came, altar: this.#view };
  }

  #pay(price: number): void {
    if (this.#view.souls < price) throw new Refused(`That takes ${price} souls, and you have ${this.#view.souls}.`);
    this.#view = { ...this.#view, souls: this.#view.souls - price };
  }

  /** `least` is the place of the lowest rung it may be, counted from the rarest. */
  #one(from: string, least: number): PersonView {
    const { rungs } = this.#view, due = rungs.find(r => r.sureIn !== null && r.sureIn <= 1);
    let at = this.#roll() * 100;
    const drawn = due ?? rungs.find(r => (at -= r.each) < 0) ?? rungs.at(-1)!, rung = rungs.indexOf(drawn) > least ? rungs[least]! : drawn, rank = rungs.indexOf(rung);
    this.#view = { ...this.#view, rungs: rungs.map((r, i) => ({ ...r, sureIn: r.sureIn === null ? null : i >= rank ? this.#sure.get(r.id)! : r.sureIn - 1 })) };
    const kind = rung.kinds[Math.floor(this.#roll() * rung.kinds.length)]!, like = this.#people.filter(p => p.traits.length), n = this.#people.length;
    return this.#born({ id: `person-${n}`, kind: kind.kind, name: `${this.#names[(n * 7) % this.#names.length]}${['', ' of the Ford', '', '', ' Nightjar', ''][n % 6]}`, level: 1, marches: false, rarity: rung.id, shining: n % 9 === 4, locked: false, from, traits: [...new Map(Array.from({ length: rank < 2 ? 3 : 1 }, (_, i) => like[(n * 5 + i * 3) % like.length]!.traits[0]!).map(t => [t.name, t])).values()], points: 0, nodes: 0, worn: null });
  }

  /** Somebody comes who was not called. */
  born(p: PersonView): PersonView { return this.#born({ ...p, id: `person-${this.#people.length + 1}` }); }
  part(who: readonly string[]): void { this.#people = this.#people.filter(p => !who.includes(p.id)); }
  #born(p: PersonView): PersonView { this.#people.push(p); this.#legion.born(p); return p; }

  bodies(kind: string, bodies: number): AltarView {
    const offer = this.#view.bodies.find(b => b.kind === kind);
    if (!offer) throw new Refused('You have taken no soul of that kind yet.');
    this.#pay(offer.price * bodies);
    this.#legion.take(kind, offer.name, bodies);
    return (this.#view = { ...this.#view, bodies: this.#view.bodies.map(b => (b === offer ? { ...b, have: b.have + bodies } : b)) });
  }

  promote(stack: string): PersonView {
    const s = this.#legion.view().stacks.find(x => x.id === stack), offer = this.#view.promotions.find(b => b.kind === s?.kind);
    if (!s || !offer) throw new Refused('There is no such stack.');
    this.#pay(offer.price);
    this.#legion.take(s.kind, s.name, -1);
    const rung = this.#view.rungs.find(r => r.kinds.some(k => k.kind === s.kind))!, n = this.#people.length;
    return this.#born({ id: `person-${n}`, kind: s.kind, name: 'Ottilie', level: 1, marches: false, rarity: rung.id, shining: false, locked: false, from: `one of your ${s.name}`, traits: this.#people.find(p => p.traits.length)!.traits.slice(0, 1), points: 0, nodes: 0, worn: null });
  }

  rename(who: string, name: string): PersonView[] {
    if (!name.trim() || name.trim().length > 24) throw new Refused('A name has 1 to 24 letters.');
    this.#people = this.#people.map(p => (p.id === who ? { ...p, name: name.trim() } : p));
    return this.people();
  }
  lock(who: string): PersonView[] { this.#people = this.#people.map(p => (p.id === who ? { ...p, locked: !p.locked } : p)); return this.people(); }
}
