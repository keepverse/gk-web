import type { ChangeView, ContentId, ItemView } from './index.ts';

/** How full a back is, as a step with a name. `takes` says in words what it takes from the one it stands beside, what hurts most last; empty when it costs nothing. */
export interface LevelView { id: ContentId; name: string; /** Percent up to which it holds. */ upTo: number; takes: readonly string[] }
/** What all bodies of one back hold together. */
export interface RoomView { used: number; has: number }
/** One kind of thing in a pack. `byHand`: so many of them because the player put them there. `gear`: a piece of spare gear, not a good. */
export interface CarriedView { id: string; name: string; n: number; byHand: number; gear: boolean }

/** Somebody in the line who carries: somebody who leads, or a stack. */
export interface BackView {
  /** `hero`, or the id of a commander or a stack. */
  id: string;
  kind: ContentId;
  name: string;
  /** One person, not a stack. */
  named: boolean;
  bodies: number;
  /** Percent full: of its load or its slots, whichever is more. */
  share: number;
  level: LevelView;
  /** The level it comes to after this one. */
  next: LevelView | null;
  load: RoomView;
  slots: RoomView;
  pack: readonly CarriedView[];
}

/** Something that can be carried: a good, had or not, or a piece of spare gear. */
export interface WareView {
  id: string;
  name: string;
  text: string;
  /** On backs now. */
  n: number;
  weight: number;
  perSlot: number;
  worth: number;
  tags: readonly string[];
  /** Everyone in the line, whoever holds most of it first. `each`: how many one of its bodies holds when full. */
  best: readonly { back: string; name: string; each: number }[];
  /** Null for a good. */
  item: ItemView | null;
}

/** `item`: the piece itself, when it is gear, also when it is the band's no longer. */
export interface ThingView { id: string; name: string; n: number; item?: ItemView | null }
/** What lies on the ground until the next fight begins: of the spoils of the last one, or what was the band's own before.
 *  `byHand`: the player put it there, so it stays; anything else is picked up as soon as there is room. */
export interface LyingView extends ThingView { from: 'spoils' | 'yours'; byHand: boolean; gear: boolean }
/** What the last fight did to what is carried: taken from the backs of the beaten and from their bodies, lost on the field, gone with those who left. */
export interface BroughtView { won: boolean; taken: readonly ThingView[]; parts: readonly ThingView[]; lost: readonly ThingView[]; gone: readonly ThingView[] }

export interface GoodName { id: ContentId; name: string }
/** Who comes to barter. They give `craved` percent of its worth for what they crave, and `had` percent for what they have enough of. */
export interface PeddlerView {
  name: string;
  /** Fights that must end before they come; 0 while they are here. */
  fights: number;
  craves: readonly GoodName[];
  craved: number;
  enough: readonly GoodName[];
  had: number;
  /** After so many units of one good they give a tenth less for the next. */
  step: number;
}

/** The line of march: who carries what, and what it costs them. */
export interface BurdenView {
  line: readonly BackView[];
  goods: readonly WareView[];
  gear: readonly WareView[];
  ground: readonly LyingView[];
  /** In their order; here `takes` is what a level does to anyone. */
  levels: readonly LevelView[];
  /** The last fight, until the next one begins. */
  last: BroughtView | null;
  peddler: PeddlerView;
}

/** A good of the player's and what the peddler gives for the next unit of it. */
export interface YoursView { id: ContentId; name: string; have: number; /** Percent of its worth they give at first. */ want: number; why: 'craved' | 'enough' | 'plain'; next: number; /** Units they took already. */ given: number; /** Units left before they give less. */ until: number }
export interface MarketView {
  peddler: PeddlerView;
  /** They are in camp now. What is carried has its price before that too. */
  here: boolean;
  gear: readonly { item: ItemView; asks: number; /** What wearing it would change. */ changes: readonly ChangeView[] }[];
  /** Bodies who would march along; `asks` is for one of them. */
  people: readonly { kind: ContentId; name: string; text: string; bodies: number; asks: number }[];
  yours: readonly YoursView[];
  spare: readonly { item: ItemView; worth: number }[];
}

/** What lies on both pans. Items by their id, goods by id and number, bodies by species and number. */
export interface Barter { give: { goods: Readonly<Record<ContentId, number>>; items: readonly string[] }; take: { items: readonly string[]; bodies: Readonly<Record<ContentId, number>> } }
/** One line on the scale and why it is worth that: `tiring` when some of it is worth less than the first. */
export interface LineView extends ThingView { worth: number; why: readonly ('craved' | 'enough' | 'tiring')[] }
export interface ScaleView {
  give: readonly LineView[];
  take: readonly LineView[];
  gives: number;
  asks: number;
  /** They would agree. */
  level: boolean;
  /** The least to add, or the most to take back while the scale still holds. Null when nothing has to change, or nothing would help. */
  even: { add: readonly ThingView[]; back: readonly ThingView[] } | null;
  /** What would lie on the ground afterwards. */
  ground: readonly LyingView[];
}

declare module './index.ts' {
  interface Views { burden: BurdenView; market: MarketView }
  interface Commands {
    /** By hand: `from` and `to` are a back, or `ground`. A preview shows the whole page as it would be. */
    'band.move': { give: { good: ContentId; n: number; from: string; to: string } | { item: string; from: string; to: string }; preview: BurdenView; result: BurdenView };
    /** Forgets what was placed by hand and packs from the start. */
    'band.auto': { give: null; preview: BurdenView; result: BurdenView };
    /** A preview shows the scale, also while it is not level, and both pages as they would be. */
    'market.barter': { give: Barter; preview: { scale: ScaleView; market: MarketView; burden: BurdenView }; result: MarketView };
  }
}
