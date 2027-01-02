import { Refused, type CompaniesView, type FitView, type OutfitPlaceView, type OutfitsView, type OutfitStackView, type StandardView } from '#port';

type Pages = { companies: CompaniesView; outfits: OutfitsView };
type Flags = { page: StandardView; raised: StandardView; taken: StandardView };

/** A stand-in for what stacks and the legion's standard keep. It starts from the recorded pages; no place to read or add a rule. */
export class ToyCompany {
  #companies: CompaniesView;
  #outfits: OutfitsView;
  #standard: StandardView;
  readonly #raised: StandardView;
  constructor(from: Pages, flags: Flags) { this.#companies = from.companies; this.#outfits = from.outfits; this.#standard = flags.page; this.#raised = flags.raised; }

  companies(): CompaniesView { return this.#companies; }
  outfits(): OutfitsView { return this.#outfits; }
  standard(): StandardView { return this.#standard; }

  name(stack: string, name: string): CompaniesView {
    const text = name.trim();
    if (text.length > 24) throw new Refused('A name has 1 to 24 letters.');
    const kind = this.#stack(stack).name;
    return (this.#companies = { ...this.#companies, companies: this.#companies.companies.map(c => (c.stack === stack ? { ...c, called: text || kind, own: !!text } : c)) });
  }

  give(stack: string, id: string): OutfitsView {
    return this.#change(stack, p => {
      const offer = p.offers.find(o => o.id === id);
      if (!offer) return p;
      if (offer.why) throw new Refused(offer.why);
      const leaves = p.id === 'path' && p.on && p.on !== id ? 600 : 0;
      return { ...p, on: id, offers: p.offers.map(o => (o.id === id ? full(o) : { ...o, bodies: 0, works: false, souls: leaves && o.id === p.on ? leaves : o.souls })) };
    });
  }
  take(stack: string, place: string): OutfitsView { return this.#change(stack, p => (p.id === place ? { ...p, on: null, offers: p.offers.map(o => ({ ...o, bodies: 0, works: false, inStore: o.id === p.on ? o.bodies : o.inStore })) } : p)); }
  fill(stack: string): OutfitsView { return this.#change(stack, p => ({ ...p, offers: p.offers.map(o => (o.id === p.on ? full(o) : o)) })); }

  /** A new standard here has marched already: one ribbon is ready to be sewn. */
  raise(pattern: string, who: string, name: string): StandardView {
    const had = this.#standard, from = had.name ? had : this.#raised, cut = from.patterns.find(p => p.id === pattern);
    if (!cut) throw new Refused('Nobody knows that pattern.');
    return (this.#standard = { ...from, name: name.trim() || had.name || cut.name, bearer: who, flies: true, taken: null, patterns: from.patterns.map(p => ({ ...p, on: p.id === pattern })) });
  }
  bear(who: string): StandardView { return (this.#standard = { ...this.#standard, bearer: who, flies: true }); }
  sew(ribbon: string): StandardView {
    if (!this.#standard.ribbons.some(r => r.id === ribbon && r.ready)) throw new Refused('There are not yet enough such deeds.');
    return (this.#standard = { ...this.#standard, ribbons: this.#standard.ribbons.map(r => (r.id !== ribbon ? r : { ...r, rank: r.rank + 1, ready: false, for: r.rank + 1 < r.ranks ? (r.for ?? 0) * 3 : null, gifts: r.next })) });
  }

  #stack(id: string): OutfitStackView { const s = this.#outfits.stacks.find(x => x.stack === id); if (!s) throw new Refused('There is no such stack.'); return s; }
  #change(stack: string, how: (p: OutfitPlaceView) => OutfitPlaceView): OutfitsView {
    const s = this.#stack(stack), next = { ...s, places: s.places.map(how) };
    return (this.#outfits = { ...this.#outfits, stacks: this.#outfits.stacks.map(x => (x === s ? next : x)) });
  }
}
const full = (o: FitView): FitView => ({ ...o, bodies: o.of, works: true, needs: [], souls: 0 });
