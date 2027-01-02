import type { ContentId, Hex, HeroBrief, Word } from './index.ts';
import type { GoodView } from './compendium.ts';

/** The land as the player knows it, and nothing behind that. Hexes are axial, as in a battle: in row `r` the first is `q = -floor(r / 2)`, and every second row stands half a hex to the right. */
export interface MapView {
  hero: HeroBrief;
  name: string;
  text: string;
  day: number;
  /** Hexes in a row. Row by row they make `rows` and `ages`. */
  wide: number;
  /** Which ground each letter of `rows` stands for. A space is a hex nobody has seen. */
  legend: Readonly<Record<string, ContentId>>;
  rows: readonly string[];
  /** How many days ago each hex was last seen: 0 for today (also what was only seen from a treetop, or passed by), -1 for never. */
  ages: readonly number[];
  camp: Hex;
  /** Parts of the land whose name is known; `seen` is false where it is only told of. */
  names: readonly { name: string; at: Hex; seen: boolean }[];
  legions: readonly LandLegion[];
  /** Hexes that may burn tonight, as far as anyone can see. */
  threatened: readonly Hex[];
  /** All that a legion could do to a hex beside it, also what this one cannot. */
  deeds: readonly DeedView[];
  pieces: readonly LandPiece[];
  /** `fight` is what a fight costs of a day's effort, `creep` how many times dearer every step is for who creeps, `crouch` what getting down costs. */
  costs: Readonly<Record<'fight' | 'creep' | 'crouch', number>>;
  /** For every ground of the land. */
  words: Readonly<Record<ContentId, Word>>;
  goods: readonly GoodView[];
  /** How the last fight out there went, until something else is ordered. */
  news: { won: boolean; xp: number; levelled: boolean; parts: readonly GoodView[] } | null;
}

/** One of the player's legions. `effort` is what is left of today's, and what it has every morning; `goal` is where it is on its way to. */
export interface LandLegion {
  id: string;
  name: string;
  species: ContentId;
  at: Hex;
  effort: { now: number; max: number };
  creeps: boolean;
  goal: Hex | null;
  atCamp: boolean;
  stacks: readonly { kind: ContentId; name: string; bodies: number }[];
}

/** Something that stands out there, as it was when it was seen: `ago` days ago, 0 for in sight now. `hearsay`: nobody has seen it, somebody told. */
export interface LandPiece {
  id: string;
  kind: 'wild' | 'thing';
  /** Its record: a species, or a thing. */
  what: ContentId;
  name: string;
  text: string;
  at: Hex;
  ago: number;
  hearsay: boolean;
  /** Of a wild legion. */
  bodies: number;
  level: number;
  /** Of a thing: how it is. */
  state: string | null;
  /** What can be done with it by a legion beside it. */
  uses: readonly { with: string; /** The name of the deed it takes, when it takes one: then its price is the deed's. */ deed: string | null; effort: number; gives: readonly GoodView[]; /** How many hexes far one sees from it, over everything that hides; 0 for what shows nothing. */ sees: number }[];
}

/** Something a legion does to the ground beside it. `can`: this legion can; if not, `from` names skills that would let it. `makes`: what becomes of each ground it does anything to, by id. `effort` is the price for this legion today. */
export interface DeedView { id: ContentId; name: string; text: string; effort: number; can: boolean; makes: Readonly<Record<ContentId, ContentId>>; from: readonly string[] }
/** `threatened`: what may burn tonight, then. */
export interface DeedPreview { effort: number; makes: ContentId; threatened: readonly Hex[] }

/** `changes`: what becomes of the ground around it. `unseen`: how many hexes it would show that nobody has ever seen, 0 when climbing again shows nothing new. */
export interface UsePreview { effort: number; changes: readonly { at: Hex; ground: ContentId }[]; threatened: readonly Hex[]; unseen: number }

/** What happened after an order, in order: `moved` (numbers.effort), `sighted` (whom), `changed` (the ground there is another now: by who, with the deed `whom`; or overnight by itself, when fire went on, ice melted or something grew back), `used` (whom; numbers are goods by id), `stopped` (who was on the way to `at` and stopped because of `whom`, which has just been sighted: the same order goes on), `barred` (no way is left), `longer` (the way is barred and the way round costs numbers.effort: ordered again, it is walked), `roamed` (who: a wild legion in sight moved there overnight), `gone` (who: a wild legion that was believed to be at `at` is not there, seen overnight or on coming there; numbers.bodies is how many they were). */
export interface Told { what: string; day: number; at: Hex; who: string; whom: string | null; numbers: Readonly<Record<string, number>> }
export interface MapReport { told: readonly Told[]; map: MapView }
/** A way as far as anyone knows it. `nights`: where the legion would be at the end of each day before it arrives. `left`: the effort it has there when it can be ordered again, so that one sees whether a fight is still possible. */
export interface WayPreview { path: readonly Hex[]; nights: readonly Hex[]; effort: number; left: number }

/** `legion` may be left out while there is only one. `key` names one order: sent twice, it is carried out once. */
type Ordered<T = unknown> = T & { legion?: string; key?: string };

declare module './index.ts' {
  interface Views { map: MapView }
  interface Commands {
    /** From the camp onto the land. */
    'land.enter': { give: void; preview: null; result: Arrival };
    /** Only at the camp. */
    'land.leave': { give: void; preview: null; result: Arrival };
    /** Walks as far as today's effort goes; what is left of the way is walked at the end of each day. Going to a wild legion is going up to it. A refusal says why. */
    'land.go': { give: Ordered<{ to: Hex }>; preview: WayPreview; result: MapReport };
    'land.creep': { give: Ordered<{ creeps: boolean }>; preview: null; result: MapReport };
    'land.halt': { give: Ordered; preview: null; result: MapReport };
    /** `thing` is a piece beside the legion, `with` one of its uses. */
    'land.use': { give: Ordered<{ thing: string; with: string }>; preview: UsePreview; result: MapReport };
    /** Does something to the hex the legion stands on or one beside it. The preview tells what it makes, what it costs and what may burn after it, or says why not. */
    'land.do': { give: Ordered<{ deed: ContentId; to: Hex }>; preview: DeedPreview; result: MapReport };
    /** The day is over: who is on the way walks on, then it is the next morning. */
    'land.end': { give: Ordered; preview: null; result: MapReport };
    /** A fight with a wild legion beside ours. The preview says why not. */
    'land.meet': { give: Ordered<{ whom: string }>; preview: Arrival; result: Arrival };
  }
}
