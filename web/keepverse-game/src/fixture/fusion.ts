import { Refused, type FusionOffer, type FusionView, type PersonView, type PairView } from '#port';
import type { ToyAltar } from './altar.ts';

/** A stand-in for the press. It starts from the recorded page; no place to read or add a rule. */
export class ToyFusion {
  #view: FusionView;
  readonly #altar: ToyAltar;
  constructor(from: FusionView, altar: ToyAltar) { this.#view = from; this.#altar = altar; }
  view(): FusionView { return this.#view; }

  star(who: string, given: readonly string[]): FusionView {
    const p = this.#of(who), gone = new Set(given);
    if (p.takes === null) throw new Refused(`${p.name} has every star of their rung.`);
    if (gone.size !== p.takes) throw new Refused(`The next star takes ${p.takes} people.`);
    for (const g of given) { this.#free(g); if (this.#of(g).rung !== p.rung) throw new Refused(`${this.#of(g).name} is not of the same rung.`); }
    const stars = p.stars + 1, full = stars >= p.mostStars, strength = p.next ?? p.strength;
    return this.#without({ ...this.#view, people: this.#view.people.map(x => (x.who === who ? { ...x, stars, takes: full ? null : stars + 2, strength, next: full ? null : strength + (strength - p.strength) * 1.5, given: [...x.given, ...given.map(g => this.#of(g).name)] } : x)) }, gone);
  }
  give(who: string, given: readonly string[]): FusionView { this.#view = this.star(who, given); this.#altar.part(given); return this.#view; }

  offer(first: string, second: string, keep: readonly string[]): FusionOffer {
    const r = this.#recipe(first, second), picks = [...new Map([first, second].flatMap(id => this.#person(id).traits).map(t => [t.name, t])).values()];
    return { kind: r.makes, name: r.name, rung: r.rung, level: 1, needs: [], traits: 2, picks: picks.map(word => ({ trait: `trait.${word.name}`, word, needs: [], picked: keep.includes(`trait.${word.name}`) })) };
  }
  make(first: string, second: string, keep: readonly string[]): string {
    const r = this.#recipe(first, second), offer = this.offer(first, second, keep), a = this.#person(first), b = this.#person(second);
    const kind = r.makes ?? this.#view.book.find(x => x.makes)?.makes ?? a.kind, born = this.#altar.born({ ...a, kind, level: 1, rarity: r.rung, shining: a.shining || b.shining, from: `${a.name} and ${b.name}`, traits: [...offer.picks].sort((x, y) => Number(y.picked) - Number(x.picked)).slice(0, offer.traits).map(p => p.word), points: 0, nodes: 0, worn: null });
    this.#altar.part([first, second]);
    this.#view = this.#without({ people: [...this.#view.people, { who: born.id, name: born.name, rung: r.rung, stars: 0, mostStars: 8, takes: 2, strength: 0, next: 4, rises: null, given: [a.name, b.name] }], book: this.#view.book.map(x => (x === r ? { ...x, makes: kind, name: r.name ?? 'Somebody new' } : x)) }, new Set([first, second]));
    return born.id;
  }

  #of(who: string) { const p = this.#view.people.find(x => x.who === who); if (!p) throw new Refused('There is nobody of that name who could.'); return p; }
  #person(who: string): PersonView { const p = this.#altar.people().find(x => x.id === who); if (!p) throw new Refused('Two people are needed.'); return p; }
  #free(who: string): PersonView { const p = this.#person(who); if (p.marches) throw new Refused(`${p.name} marches. Send them to camp first.`); if (p.locked) throw new Refused(`${p.name} is held fast.`); return p; }
  #recipe(first: string, second: string): PairView {
    const a = this.#free(first), b = this.#free(second), r = a === b ? undefined : this.#view.book.find(x => { const of = x.of.map(k => k?.kind); return (of[0] === a.kind && of[1] === b.kind) || (of[1] === a.kind && of[0] === b.kind); });
    if (!r) throw new Refused(`Nothing comes of ${a.name} and ${b.name}.`);
    return r;
  }
  #without(v: FusionView, gone: ReadonlySet<string>): FusionView { return { people: v.people.filter(p => !gone.has(p.who)), book: v.book.map(r => ({ ...r, ready: r.ready.filter(id => !gone.has(id)) })) }; }
}
