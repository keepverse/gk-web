import { Refused, type CapturesView, type PactView, type PactsView, type PatronView, type RenownView, type WoundsView } from '#port';

/** A stand-in for what ties people to the hero. It starts from the recorded pages; no place to read or add a rule. */
export class ToyBond {
  #wounds: WoundsView;
  #pacts: PactsView;
  #patron: PatronView;
  readonly renown: readonly RenownView[];
  readonly captures: CapturesView;
  constructor(from: { wounds: WoundsView; pacts: PactsView; patron: PatronView; renown: readonly RenownView[]; captures: CapturesView }) { this.#wounds = from.wounds; this.#pacts = from.pacts; this.#patron = from.patron; this.renown = from.renown; this.captures = from.captures; }

  wounds(): WoundsView { return this.#wounds; }
  pacts(): PactsView { return this.#pacts; }
  patron(): PatronView { return this.#patron; }

  tended(who: string): WoundsView {
    const w = this.#wounds.hurt.find(x => x.who === who);
    if (!w) throw new Refused('They are well.');
    const better = this.#wounds.hurt.find(x => x.tier === w.tier - 1), next = { ...w, tier: w.tier - 1, deadly: false, word: better?.word ?? w.word, health: better?.health ?? w.health, until: better?.until ?? 1, price: better?.price ?? w.price };
    return { ...this.#wounds, hurt: this.#wounds.hurt.flatMap(x => (x !== w ? [x] : w.tier > 1 ? [next] : [])) };
  }
  farewell(): WoundsView { return (this.#wounds = { ...this.#wounds, new: [] }); }
  tend(who: string): WoundsView { return (this.#wounds = this.tended(who)); }
  rest(): void { this.#wounds = { ...this.#wounds, hurt: this.#wounds.hurt.flatMap(w => (w.until > 1 ? [{ ...w, until: w.until - 1 }] : [])) }; }

  #with(who: string, change: (p: PactView) => PactView): PactsView {
    const people = this.#pacts.people.map(p => (p.who === who ? change(p) : p));
    return { ...this.#pacts, people, places: { ...this.#pacts.places, now: people.filter(p => p.bound).length } };
  }
  pact(what: 'bind' | 'release' | 'ritual', who: string): PactsView {
    return this.#with(who, p => {
      if (what !== 'ritual') return { ...p, bound: what === 'bind' };
      const loyalty = Math.min(p.most, p.loyalty + p.brings), above = this.#pacts.people.find(o => o.rank === p.next && o.rank !== null), up = p.nextAt !== null && loyalty >= p.nextAt;
      return { ...p, loyalty, refuses: false, ...(up ? { rank: p.next, gifts: above?.gifts ?? p.gifts, next: above?.next ?? null, nextAt: above?.nextAt ?? null } : {}) };
    });
  }
  place(): PactsView { return { ...this.#pacts, places: { ...this.#pacts.places, max: this.#pacts.places.max + 1 } }; }
  keep(pacts: PactsView): PactsView { return (this.#pacts = pacts); }

  named(who: string): PatronView { return { ...this.#patron, who, price: Math.max(1, this.#patron.price) }; }
  free(): PatronView { return (this.#patron = { ...this.#patron, who: null }); }
  name(who: string): PatronView { return (this.#patron = this.named(who)); }
}
