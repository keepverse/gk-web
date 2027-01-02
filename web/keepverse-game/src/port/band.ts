import type { ChangeView, ContentId, ItemView, PoolView } from './index.ts';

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
  /** So many more go into a fight, because something worn lends them, and they carry as well; less than nothing for those it sends home. */
  lent: number;
  /** Percent full: of its load or its slots, whichever is more. */
  share: number;
  level: LevelView;
  /** The level it comes to after this one. */
  next: LevelView | null;
  load: RoomView;
  slots: RoomView;
  pack: readonly CarriedView[];
  /** What one of its bodies has left of what it spends. */
  pools: readonly PoolView[];
  /** Rations all its bodies need in a day, of food and of water. */
  eats: number;
  drinks: number;
}

/** Somebody in the camp waits for this good: `n` are promised, `short` of those are still needed, and they wait `days` more. */
export interface PromiseView { n: number; short: number; days: number }

/** Something that can be carried: a good, had or not, or a piece of spare gear. */
export interface WareView {
  id: string;
  name: string;
  text: string;
  /** On backs now. */
  n: number;
  weight: number;
  perSlot: number;
  tags: readonly string[];
  /** Everyone in the line, whoever holds most of it first. `each`: how many one of its bodies holds when full. */
  best: readonly { back: string; name: string; each: number }[];
  /** Null for a good. */
  item: ItemView | null;
  promise?: PromiseView | null;
}

/** `item`: the piece itself, when it is gear, also when it is the band's no longer. */
export interface ThingView { id: string; name: string; n: number; item?: ItemView | null }
/** What lies on the ground until the next fight begins: of the spoils of the last one, or what was the band's own before.
 *  `byHand`: the player put it there, so it stays; anything else is picked up as soon as there is room. */
export interface LyingView extends ThingView { from: 'spoils' | 'yours'; byHand: boolean; gear: boolean }
/** What the last fight did to what is carried: taken from the backs of the beaten and from their bodies, carried off by an enemy (also in a fight that was won), left behind on a lost field, gone with those who left. */
export interface BroughtView { won: boolean; taken: readonly ThingView[]; parts: readonly ThingView[]; stolen: readonly ThingView[]; lost: readonly ThingView[]; gone: readonly ThingView[] }

export interface GoodName { id: ContentId; name: string }
/** Who comes to barter. What a thing is worth is nowhere told: only what they crave, what they have enough of, and how things stand to each other. */
export interface PeddlerView {
  name: string;
  /** Fights that must end before they come; 0 while they are here. */
  fights: number;
  craves: readonly GoodName[];
  enough: readonly GoodName[];
  /** After so many units of one good they give less for the next. */
  step: number;
}

/** Food that does not keep: after so many `nights` nobody will touch it. */
export interface SpoilsView { id: ContentId; name: string; n: number; nights: number }
/** How long food and water last, and how fresh those who march are. */
export interface StoresView {
  /** Days until the first on which they go short, with the little they find wherever they are; 99 is the most anybody counts. */
  food: number;
  /** The same away from any water. */
  water: number;
  /** Rations all who march need in a day, of food and of water. */
  eats: number;
  drinks: number;
  /** Percent that the weariest has left of what marching takes. */
  fresh: number;
  weariest: string;
  /** Percent that the hungriest has left. */
  fed: number;
  /** Food that does not keep, what goes bad first before the rest. */
  soon: readonly SpoilsView[];
  /** What went bad in the last night, or in all those that went by at once. */
  spoilt: readonly ThingView[];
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
  /** Who is here, or comes next. */
  peddler: PeddlerView;
  /** Who comes after the one who is here; null while nobody is. */
  after: PeddlerView | null;
  stores: StoresView;
}

/** How a peddler takes a good: `tiring` when they have had some already, or so many that they give less for the last. Empty for a good like any other. */
export type Why = 'craved' | 'enough' | 'tiring';
/** One thing in a price told in kind. `all`: it is all there is of it. */
export interface PayView { id: string; name: string; n: number; all: boolean }
/** What they would take for something: a few ways, each in full, that can be paid out of what is carried; none when nothing can. */
export type Ways = readonly (readonly PayView[])[];
/** A good of the player's. `share` is how much they give for the next unit, in percent of the best thing that is carried. */
export interface YoursView { id: ContentId; name: string; have: number; why: readonly Why[]; share: number; /** Units they took already. */ given: number; /** Units left before they give less. */ until: number; promise?: PromiseView | null }
/** What they sell of what everybody needs. `days`: how long all of it feeds the band, or keeps it in water once filled. `ways` is for one of it. */
export interface FoodView { id: ContentId; name: string; text: string; n: number; days: number; ways: Ways }
export interface MarketView {
  peddler: PeddlerView;
  after: PeddlerView | null;
  /** They are in camp now. What is carried has its price before that too. */
  here: boolean;
  gear: readonly { item: ItemView; ways: Ways; /** What wearing it would change. */ changes: readonly ChangeView[] }[];
  /** Bodies who would march along; `ways` is for one of them. */
  people: readonly { kind: ContentId; name: string; text: string; bodies: number; ways: Ways }[];
  food: readonly FoodView[];
  yours: readonly YoursView[];
  /** `share` as of a good. */
  spare: readonly { item: ItemView; share: number }[];
}

/** What lies on both pans. Items by their id, goods by id and number, bodies by species and number. */
export interface Barter { give: { goods: Readonly<Record<ContentId, number>>; items: readonly string[] }; take: { items: readonly string[]; bodies: Readonly<Record<ContentId, number>>; /** Food and empty or full skins, by id and number. */ food?: Readonly<Record<ContentId, number>> } }
/** One line on the scale, or on the backs of the people of a contract. */
/** `promise`: it is promised to somebody; of what is given, only when fewer than that would be left. */
export interface LineView extends ThingView { why: readonly Why[]; promise?: PromiseView | null }
export interface ScaleView {
  give: readonly LineView[];
  take: readonly LineView[];
  /** They would agree. */
  level: boolean;
  /** `over`: they would agree, and some of it could stay. */
  stand: 'far' | 'nearly' | 'level' | 'over';
  /** How far it tips and to which side, in percent of the heavier one: below 0 to theirs, above to yours. */
  tips: number;
  /** The least to add, or the most to take back while the scale still holds. Null when nothing has to change, or nothing would help. */
  even: { add: readonly ThingView[]; back: readonly ThingView[] } | null;
  /** What would lie on the ground afterwards. */
  ground: readonly LyingView[];
}

/** All backs taken together, as if they were one. */
export interface WholeView { share: number; level: LevelView }
/** What the people of one contract carry, and what it would make of the band. */
export interface HaulView {
  /** The id of the contract on the board. */
  contract: ContentId;
  /** Each with how the peddler would take it on top of what is carried already. */
  goods: readonly LineView[];
  /** What they would give for all of it, in percent of the best of the contracts. */
  share: number;
  /** Everyone with all of it packed. */
  line: readonly BackView[];
  band: WholeView;
  /** What would stay behind, of this or of the band's own. */
  left: readonly ThingView[];
  /** How they would come home with all of it, if the fight itself cost nothing. */
  home: StoresView;
}
/** What there is to win on the board. */
export interface HaulsView {
  /** Who is there next once a contract is taken. */
  peddler: PeddlerView;
  /** As it is now. */
  band: WholeView;
  /** In their order; here `takes` is what a level does to anyone. */
  levels: readonly LevelView[];
  contracts: readonly HaulView[];
  /** As it is now. */
  stores: StoresView;
}

declare module './index.ts' {
  interface Views { burden: BurdenView; market: MarketView; hauls: HaulsView }
  interface Commands {
    /** By hand: `from` and `to` are a back, or `ground`. A preview shows the whole page as it would be. */
    'band.move': { give: { good: ContentId; n: number; from: string; to: string } | { item: string; from: string; to: string }; preview: BurdenView; result: BurdenView };
    /** Forgets what was placed by hand and packs from the start. */
    'band.auto': { give: null; preview: BurdenView; result: BurdenView };
    /** A preview shows the scale, also while it is not level, and both pages as they would be. */
    'market.barter': { give: Barter; preview: { scale: ScaleView; market: MarketView; burden: BurdenView }; result: MarketView };
  }
}
