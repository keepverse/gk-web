import type { ContentId, Hex, HeroBrief, Place, Word } from './index.ts';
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
  sky: SkyView;
  /** What is foretold. Everybody knows it, wherever it will be. */
  omens: readonly OmenView[];
  /** What people told this morning of the days nobody was out there: a rule that came about (`name`), or a fortune (`name` is what it made of one of them, `who` the species, `thing` what they found). */
  heard: readonly { name: string; who: string | null; thing: string | null; place: string; ago: number }[];
  tracks: readonly TrackView[];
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
  /** How many hexes off wild creatures notice it, as it goes now: the more bodies the further, and less when it creeps. */
  noticedAt: number;
  stacks: readonly { kind: ContentId; name: string; bodies: number }[];
}

/** `since`: on which day of it we are. `changes`: in how many days it turns, null while nobody can tell. In wet weather fire hardly spreads. */
export interface SkyView { now: 'dry' | 'wet'; since: number; changes: number | null }

/** Something that will begin at that hex in so many days, unless somebody changes the ground there before; then it is turned away at once. `lays` is what it will make of it. */
export interface OmenView { rule: ContentId; name: string; text: string; at: Hex; in: number; lays: ContentId }

/** Somebody went from here to there; `age` 0 is last night, `bodies` how many they were. Who flies leaves none. */
export interface TrackView { at: Hex; to: Hex; age: number; what: ContentId; name: string; bodies: number }

/** Of a thing: what it would make of one of those who stay near it. They (`by`) come for it from `draws` hexes off, and after a day no more than `within` from it they take it with a chance of `chance` in 100.
 * Of a wild legion: one of them has it, people call that one `name`, and in a fight it stands apart as their leader. `leaves` is what it leaves when it falls. */
export interface FortuneView { name: string | null; trait: string; text: string; by: readonly string[]; draws: number; within: number; chance: number; leaves: readonly GoodView[] }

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
  /** How a wild legion would meet this one, by who is stronger and what it has been through: from those who may come along to those who go for the throat. */
  mood: 'eager' | 'open' | 'wary' | 'hostile' | null;
  /** They would come along today, each for so many souls; null when they would not. They have to be walked up to. */
  asks: number | null;
  /** Where they live, once their kind has been watched long enough. */
  home: Hex | null;
  /** What keeps them today, `pit` or `prey` (one lies beside what it eats): they neither run nor come at anybody, and are found resting. */
  bound: 'pit' | 'prey' | null;
  fortune: FortuneView | null;
  /** Of a thing: how it is. */
  state: string | null;
  /** What can be done with it by a legion beside it. */
  uses: readonly { with: string; /** The name of the deed it takes, when it takes one: then its price is the deed's. */ deed: string | null; effort: number; gives: readonly GoodView[]; /** How many hexes far one sees from it, over everything that hides; 0 for what shows nothing. */ sees: number }[];
}

/** Something a legion does to the ground beside it. `can`: this legion can; if not, `from` names skills that would let it. `makes`: what becomes of each ground it does anything to, by id. `effort` is the price for this legion today. */
export interface DeedView { id: ContentId; name: string; text: string; effort: number; can: boolean; makes: Readonly<Record<ContentId, ContentId>>; from: readonly string[] }
/** `threatened`: what may burn tonight, then. */
export interface DeedPreview { effort: number; makes: ContentId; threatened: readonly Hex[]; /** What can be carried away from it; `have` is how many. */ gives: readonly GoodView[] }

/** `changes`: what becomes of the ground around it. `unseen`: how many hexes it would show that nobody has ever seen, 0 when climbing again shows nothing new. */
export interface UsePreview { effort: number; changes: readonly { at: Hex; ground: ContentId }[]; threatened: readonly Hex[]; unseen: number }

/** What happened after an order, in order: `moved` (numbers.effort), `sighted` (whom), `changed` (the ground there is another now: by who, with the deed `whom`; or overnight by itself, when fire went on, ice melted or something grew back), `used` (whom; numbers are goods by id), `stopped` (who was on the way to `at` and stopped because of `whom`, which has just been sighted: the same order goes on), `barred` (no way is left), `longer` (the way is barred and the way round costs numbers.effort: ordered again, it is walked), `roamed` (who: a wild legion in sight moved there overnight), `gone` (who: a wild legion that was believed to be at `at` is not there, seen overnight or on coming there; numbers.bodies is how many they were).
 * What creatures do when a legion comes near: `watched` (who let it be), `willing` (who would come along today), `fled` (who ran, to hex number numbers.to), `attacked` and `cornered` (who goes for it, or cannot get away: the report's `place` is then the battle).
 * What the land does: `foretold` (something will begin at `at` in numbers.days days), `came` and `averted` (it did, or was turned away; a star also comes, without being foretold), `found` (who came by a fortune, the thing `whom`), `held` (who has gone into a pit, and sits there that day), `shook` (who has come up through the rock, somewhere around `at`), `broke` (who has gone through stone at `at`), `eaten` (numbers.bodies of who, by `whom`), `heard` (somebody on the road tells of who, around `at`), `tracks` (fresh ones have been found at `at`: the page shows them). */
export interface Told { what: string; day: number; at: Hex; who: string; whom: string | null; numbers: Readonly<Record<string, number>> }
/** The lands one can go out to. `closed`: why nobody can go there yet. `seen`: how many of its `parts` somebody has been in. `ago`: days since anybody was there, null for never. `kinds`: creatures known to live there. */
export interface LandsView { hero: HeroBrief; day: number; lands: readonly LandBrief[] }
export interface LandBrief { id: ContentId; name: string; text: string; closed: string | null; seen: number; parts: number; ago: number | null; kinds: readonly ContentId[] }
/** `place`: where the player is now, the land still or a fight somebody forced on them. */
export interface MapReport { told: readonly Told[]; map: MapView; place: Place }
/** What a fight would begin like. `resting`: they are found so, because somebody crept up on them, and it begins closer. `field`: what lies on it besides open ground, most first. `beside`: the piece `id`, a herd of another kind that stands right beside them and is in it too. */
export interface MeetPreview { resting: boolean; field: readonly { ground: ContentId; name: string; count: number }[]; beside: readonly { id: string; what: ContentId; bodies: number }[] }
/** So many of them for so many souls, and what is left in the purse. */
export interface WelcomePreview { bodies: number; of: number; souls: number; left: number }
/** A way as far as anyone knows it. `nights`: where the legion would be at the end of each day before it arrives. `left`: the effort it has there when it can be ordered again, so that one sees whether a fight is still possible. */
export interface WayPreview { path: readonly Hex[]; nights: readonly Hex[]; effort: number; left: number }

/** `legion` may be left out while there is only one. `key` names one order: sent twice, it is carried out once. */
type Ordered<T = unknown> = T & { legion?: string; key?: string };

declare module './index.ts' {
  interface Views { map: MapView; lands: LandsView }
  interface Commands {
    /** From the camp onto the land. */
    'land.enter': { give: void | { land?: ContentId }; preview: null; result: Arrival };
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
    /** Takes in wild creatures who are willing today, as many as `bodies`, or as can be paid. The preview says what it costs, or why not. */
    'land.welcome': { give: Ordered<{ whom: string; bodies?: number }>; preview: WelcomePreview; result: MapReport };
    /** A fight with a wild legion beside ours. The preview says why not. */
    'land.meet': { give: Ordered<{ whom: string }>; preview: MeetPreview; result: Arrival };
  }
}
