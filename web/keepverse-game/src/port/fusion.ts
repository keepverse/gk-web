import type { ContentId, Word } from './index.ts';

/** Something out of the world that is asked for, and how much of it there is. */
export interface AskedView { good: ContentId; name: string; needs: number; have: number }

/** Somebody at the press. */
export interface ForgedView {
  who: string;
  name: string;
  rung: string;
  stars: number;
  mostStars: number;
  /** How many people of their rung the next star takes; null with every star. */
  takes: number | null;
  /** Percent more strength, now and with the next star. */
  strength: number;
  next: number | null;
  /** What rising a rung asks for, when they can: once in a life, and only with every star. */
  rises: readonly AskedView[] | null;
  /** The names of those who went into them, the first first. */
  given: readonly string[];
}

/** One page of the book: two kinds that make a third. */
export interface PairView {
  /** What comes of it; null until the player has made one. */
  makes: ContentId | null;
  name: string | null;
  rung: string;
  /** Who it takes; null each until both kinds are known. */
  of: readonly ({ kind: ContentId; name: string; text: string } | null)[];
  /** Ids of those who could go into it. */
  ready: readonly string[];
}
export interface FusionView { people: readonly ForgedView[]; book: readonly PairView[] }

/** What two people would become. */
export interface FusionOffer {
  kind: ContentId | null;
  name: string | null;
  rung: string;
  /** They begin at: what the two had learned is gone. */
  level: number;
  /** For everything that is picked, together. */
  needs: readonly AskedView[];
  /** How many traits it will have. Those who are picked are sure, the others come from the same list by chance. */
  traits: number;
  picks: readonly { trait: ContentId; word: Word; needs: readonly AskedView[]; picked: boolean }[];
}

declare module './index.ts' {
  /** The press; with an id, for a star on somebody. */
  interface Composed { press: true; [place: `press/${string}`]: true }
  interface Views { fusion: FusionView }
  interface Commands {
    /** People of the same rung go into one. */
    'fusion.star': { give: { who: string; given: readonly string[] }; preview: FusionView; result: FusionView };
    /** A rung higher, and one trait more. */
    'fusion.rise': { give: { who: string }; preview: null; result: FusionView };
    /** Two make a third. Answers with the id of whom they made. */
    'fusion.make': { give: { first: string; second: string; keep: readonly ContentId[] }; preview: FusionOffer; result: string };
    /** Which learned skills go along; what stays at home is kept. */
    'skills.carry': { give: { skills: readonly ContentId[]; who?: string }; preview: readonly ChangeView[]; result: HeroView };
  }
}
