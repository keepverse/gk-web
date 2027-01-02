import type { ContentId, ItemSlot, Word, WornBrief } from './index.ts';

/** Souls of one kind, and how many fell for them. */
export interface TakenView { kind: ContentId; name: string; bodies: number; souls: number; /** Those of them who had a name. */ called: readonly string[] }

/** One way to call. A rite may lean to one element, and turns to the next after so many contracts. */
export interface RiteView { id: ContentId; name: string; text: string; one: number; ten: number; element: string | null; turns: number | null; /** So many times likelier is a kind of that element among its rung. */ leans: number; /** The kinds of that element. */ toward: readonly ContentId[] }

export interface RungView {
  id: string;
  name: string;
  /** Percent of a call in a long row, with the sure ones counted in. */
  each: number;
  /** So many calls from now somebody this rare or rarer has come for sure; null where nothing is promised. */
  sureIn: number | null;
  kinds: readonly { kind: ContentId; name: string; text: string }[];
}

/** Bodies of a kind, for souls. */
export interface BodyOffer { kind: ContentId; name: string; tier: number; price: number; have: number }

/** Someone of the player's people who has a name. */
export interface PersonView {
  id: string;
  kind: ContentId;
  name: string;
  level: number;
  /** With the hero now; the others rest in camp. */
  marches: boolean;
  /** Id of their rung; null for the hero, whom nobody called. */
  rarity: string | null;
  shining: boolean;
  /** Held fast: nothing that takes people takes them. */
  locked: boolean;
  from: string | null;
  traits: readonly Word[];
  /** Left to spend. */
  points: number;
  nodes: number;
  /** All they wear; null for one who wears nothing. */
  worn: Readonly<Record<ItemSlot, WornBrief | null>> | null;
}

export interface AltarView {
  souls: number;
  /** Name of a rung, until anybody was ever called: the very first who answers is of that rung at least. Null once it is used. */
  first: string | null;
  /** Whose souls the last fight gave. */
  last: readonly TakenView[];
  rites: readonly RiteView[];
  /** The rarest first. */
  rungs: readonly RungView[];
  /** Kinds whose souls were taken: their bodies can be called. */
  bodies: readonly BodyOffer[];
  /** What it costs to make somebody of one body of a stack. */
  promotions: readonly BodyOffer[];
  /** The souls of everybody who waits in a contract, by its id. */
  board: Readonly<Record<string, number>>;
}

/** Who came, in the order they came. */
export interface CalledView { came: readonly PersonView[]; altar: AltarView }

declare module './index.ts' {
  interface Views { altar: AltarView; people: readonly PersonView[] }
  interface Commands {
    'altar.call': { give: { rite: ContentId; count: 1 | 10 }; preview: null; result: CalledView };
    'altar.bodies': { give: { species: ContentId; bodies: number }; preview: AltarView; result: AltarView };
    /** One body leaves its stack and gets a name. */
    'altar.promote': { give: { stack: string }; preview: null; result: PersonView };
    'person.name': { give: { who: string; name: string }; preview: null; result: readonly PersonView[] };
    /** Holds somebody fast, or lets go. */
    'person.lock': { give: { who: string }; preview: null; result: readonly PersonView[] };
  }
}
