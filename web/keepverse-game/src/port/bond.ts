import type { Arrival as Arrives, ContentId, GiftView, ItemSlot, ItemView, Meter, Word, WornBrief } from './index.ts';

/** What ails somebody. */
export interface WoundView {
  who: string;
  name: string;
  /** How bad it is, from 1 to `tiers`. */
  tier: number;
  tiers: number;
  word: Word;
  /** Percent of their health it takes. */
  health: number;
  /** Nights in camp until they are well. */
  until: number;
  /** Nights on the march until it is a step worse. */
  left: number;
  /** One more fall kills them. */
  deadly: boolean;
  /** Souls for one step better at once. */
  price: number;
  /** What one more fall makes of it; null when they die of it. */
  falls: string | null;
  /** The nights of one more contract kill them, whether they fall in it or not. */
  doomed: boolean;
}

/** Somebody who is dead, and what is remembered of them. */
export interface GraveView {
  id: string;
  kind: ContentId;
  name: string;
  level: number;
  contract: number;
  /** The fight that was too much for them; empty when they died on the way. */
  where: string;
  /** Who struck the last blow; null when the wound did it. */
  by: string | null;
  traits: readonly Word[];
  /** What they had on when they died; null for one who wore nothing. */
  worn: Readonly<Record<ItemSlot, WornBrief | null>> | null;
  /** The same, thing by thing, and where it is now: with the legion, on a field that others hold, or on a captain. */
  left: readonly LeftView[];
}
/** `by` is who wears it now: one of the player's own, or that captain, who waits in the contract `offer`. `gone`: given away since, or left behind. */
export interface LeftView { item: ItemView; where: 'home' | 'field' | 'captain' | 'gone'; by: string | null; offer: string | null }

export interface WoundsView { hurt: readonly WoundView[]; graves: readonly GraveView[]; /** Ids of the dead nobody has parted from yet. */ new: readonly string[]; /** Set when the one the player is has died: the tale waits, and only its pages open. */ over: string | null; /** What a fall leaves on somebody who is well. */ falls: string; /** Whoever ends a fight under so many percent of their health is hurt without a fall, */ below: number; /** and this is what that leaves. */ low: string }

/** What somebody feels for whom they serve. */
export interface PactView {
  who: string;
  name: string;
  /** They serve, and take a place. */
  bound: boolean;
  /** Out of `most`. */
  loyalty: number;
  most: number;
  rank: string | null;
  /** What the rank gives them. */
  gifts: readonly GiftView[];
  /** The rank after this one, and the loyalty it begins at. */
  next: string | null;
  nextAt: number | null;
  temper: Word;
  /** They will not march. */
  refuses: boolean;
  /** Souls for a ritual in their honour, and what it brings: nothing once it has mended what defeats took. */
  price: number;
  brings: number;
}
export interface PactsView { places: Meter; /** Souls for one place more. */ price: number; /** What a won and a lost fight do to everyone's loyalty. */ won: number; lost: number; /** Every rank there is, the lowest first, and the loyalty it begins at. */ ranks: readonly { name: string; from: number }[]; people: readonly PactView[]; /** How it was with those who died. */ dead: readonly PactView[] }

/** Something they did, or that was done to them. `captain`: felled somebody with a name. `greatest`: the dearest body they ever felled.
 *  `last`: stood alone at the end of a won fight. `fell`: and to whom. `alive`: brought somebody down who serves now. */
export interface MemoryView { kind: 'captain' | 'greatest' | 'last' | 'fell' | 'alive'; name: string | null; /** Their kind; null where it was about nobody. */ of: ContentId | null; where: string; contract: number }
/** Of the living and of the dead alike. */
export interface RenownView { who: string; name: string; fights: number; won: number; felled: number; fell: number; memories: readonly MemoryView[] }

/** Who stands behind the hero from camp, and what each of those who rest would lend. */
export interface PatronView { who: string | null; /** Souls for naming somebody now. */ price: number; lends: readonly { who: string; name: string; /** The element as its id. */ tag: string; element: Word; power: number; guard: number }[] }

/** Enemies with a name who could be taken alive. */
export interface CapturesView {
  /** In a fight: the chance as things stand, and whether the seal is on them. */
  here: readonly { actor: string; name: string; chance: number; bound: boolean }[];
  /** Percent more in every chance, for those who got away since the last was taken, and for each thing that ails them. */
  likelier: number;
  perStatus: number;
  /** After it: who serves now, by id, and who got away. */
  last: readonly { name: string; kind: ContentId; chance: number; who: string | null }[];
}

declare module './index.ts' {
  /** Somebody at the fire, by id; without one it is the hero. */
  interface Composed { person: true; [place: `person/${string}`]: true; /** The farewell to whoever has just died. */ parting: true; /** Where the dead with a name lie. */ graves: true; /** Whoever fell under the seal stands before the hero. */ captive: true; /** Where a tale waits after the one the player was has died. */ waiting: true }
  interface Views { wounds: WoundsView; pacts: PactsView; renown: readonly RenownView[]; patron: PatronView; captures: CapturesView }
  interface Commands {
    /** One step better at once. */
    'wound.tend': { give: { who: string }; preview: WoundsView; result: WoundsView };
    /** The dead have been parted from: nobody is new among them any more. Refused where the hero is one of them. */
    'wound.farewell': { give: null; preview: null; result: WoundsView };
    /** The nights of a contract go by in camp: who is hurt heals, and somebody else takes the best contract of the board, unless it is the last. */
    'camp.rest': { give: null; preview: null; result: Arrives };
    'pact.bind': { give: { who: string }; preview: PactsView; result: PactsView };
    'pact.release': { give: { who: string }; preview: PactsView; result: PactsView };
    'pact.ritual': { give: { who: string }; preview: PactsView; result: PactsView };
    'pact.place': { give: null; preview: PactsView; result: PactsView };
    'patron.name': { give: { who: string }; preview: PatronView; result: PatronView };
    'patron.free': { give: null; preview: PatronView; result: PatronView };
  }
}
