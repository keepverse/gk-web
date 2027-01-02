import type { AskedView, ContentId, GiftView } from './index.ts';

/** The hardest fight a stack came back from. */
export interface NarrowView { left: number; of: number; where: string }

/** A stack as somebody: what it is called and what it has lived through. */
export interface CompanyView {
  stack: string;
  species: ContentId;
  /** Its own name, or that of its kind. */
  called: string;
  own: boolean;
  bodies: number;
  fights: number;
  won: number;
  felled: number;
  /** Names of those they felled. */
  captains: readonly string[];
  narrow: NarrowView | null;
  /** If no more than so many come back from a won fight, one of them may step forward; null when they are too few for it. */
  steps: number | null;
}
/** A stack of which nobody came back. */
export interface LostCompanyView { species: ContentId; called: string; /** The name was its own, not that of its kind. */ own: boolean; fights: number; won: number; felled: number; captains: readonly string[]; where: string; by: string | null; contract: number }
/** Somebody who stepped out of a stack after the last fight. `who` is their id among the people; `left` of `of` came back. */
export interface SteppedView { who: string; stack: string; called: string; left: number; of: number; where: string }
/** `chance` is the percent that one steps forward. */
export interface CompaniesView { chance: number; companies: readonly CompanyView[]; lost: readonly LostCompanyView[]; stepped: readonly SteppedView[] }

/** A piece for one place, or a path of their species, as one stack would have it. */
export interface FitView {
  id: ContentId;
  name: string;
  text: string;
  gifts: readonly GiftView[];
  /** How many have it, out of `of`. */
  bodies: number;
  of: number;
  /** Everybody has it, so it does something. */
  works: boolean;
  inStore: number;
  /** What it takes until everybody has it; what lies in store is used first. */
  needs: readonly AskedView[];
  /** For leaving the other path. */
  souls: number;
  /** Why it cannot be chosen yet. */
  why: string | null;
}
/** `on` is the one they have. */
export interface OutfitPlaceView { id: string; name: string; on: ContentId | null; offers: readonly FitView[] }
export interface OutfitStackView { stack: string; species: ContentId; /** The name of their kind. */ name: string; bodies: number; level: number; places: readonly OutfitPlaceView[] }
/** `pathFrom` is the level of a stack a path opens at. */
export interface OutfitsView { pathFrom: number; stacks: readonly OutfitStackView[] }

/** Every command on what a stack has shows and returns the whole page. */
interface Fits<Give> { give: Give; preview: OutfitsView; result: OutfitsView }

declare module './index.ts' {
  /** A stack at ease, by id; without one it is the first. `stepped` shows who stepped forward after the last fight. */
  interface Composed { company: true; [place: `company/${string}`]: true; stepped: true }
  interface Views { companies: CompaniesView; outfits: OutfitsView }
  interface Commands {
    /** An empty name takes it off. */
    'company.name': { give: { stack: string; name: string }; preview: CompaniesView; result: CompaniesView };
    'outfit.give': Fits<{ stack: string; id: ContentId }>;
    'outfit.take': Fits<{ stack: string; place: string }>;
    /** Whatever some of them have, for all of them. */
    'outfit.fill': Fits<{ stack: string }>;
  }
}
