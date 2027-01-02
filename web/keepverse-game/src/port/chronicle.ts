import type { ContentId } from './index.ts';

/** What has happened, as far as the player could know it, in the order it happened. It holds no sentences: the page finds the words. */
export interface ChronicleView {
  facts: readonly Happened[];
  /** What the ids in `who` and `words` are called; an id without a name is one of the player's legions or one wild legion. */
  names: Readonly<Record<string, string>>;
}

/** `kind` and what it has:
 * `went` words land, way (out, home). `saw` who (legion, wild legion), words what (species), trait (of one among them, or empty), numbers bodies. `met` who (wild legion, legion), words what (species), did (fled, attacked, cornered, held, shook: came up through the rock), numbers bodies. `eaten` who (wild legion, who ate from it), words what (species), by (species), numbers bodies. `did` words deed, ground (what it became), numbers effort. `took` words good, thing, numbers count.
 * `joined` words what (species), numbers bodies. `fight` who (hero, species), words result (won, lost), from (contract, map), title, foe, opening (how it began), captain (the name of who led them, or empty), numbers rounds, spared (health left, in percent), fell, lost (bodies), escaped, dodged and walled (charges that hit nobody, and that ended at stone).
 * `omen` who (rule), words what (foretold, came, averted), numbers days. `fortune` who (wild legion, thing), words what (species), thing, trait. `heard` who of the fact it tells of, words what (that fact's kind), numbers ago, because (that fact's key).
 * `made` who (hero), words made (the item), numbers level. `quest` who (hero, quest), words quest, of (a species, a good, or the rule that foretold), result (given, kept, broken), numbers count. `spoils` who (hero), words good, what (the species that left it), numbers count. */
export interface Happened {
  number: number;
  key: string;
  day: number;
  place: string;
  kind: string;
  who: readonly string[];
  numbers: Readonly<Record<string, number>>;
  words: Readonly<Record<string, ContentId>>;
  /** What it came from: an order, a rule, the key of another fact. */
  because: string | null;
  knownTo: readonly string[];
  /** Why it is worth telling: `first`, `longest`, `narrowest`, `largest`, `won-3`, `lost-4`. */
  notable: readonly string[];
}

declare module './index.ts' {
  interface Views { chronicle: ChronicleView }
}
