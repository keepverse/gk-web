import type { AskedView, ContentId, GiftView } from './index.ts';

/** What a standard can be cut for. */
export interface PatternView { id: ContentId; name: string; text: string; /** Of the cloth, as #rrggbb. */ colour: string; gifts: readonly GiftView[]; needs: readonly AskedView[]; on: boolean }
/** A ribbon for one kind of deed, sewn on rank by rank. */
export interface RibbonView {
  id: ContentId;
  name: string;
  text: string;
  colour: string;
  /** The rank on the standard, of `ranks`. */
  rank: number;
  ranks: number;
  /** Deeds so far, out of `for` the next rank takes; null at the last. */
  done: number;
  for: number | null;
  /** What it gives now, and `next` with one rank more. */
  gifts: readonly GiftView[];
  next: readonly GiftView[];
  needs: readonly AskedView[];
  ready: boolean;
}
export interface StandardView {
  /** Null while the legion has none. */
  name: string | null;
  bearer: string | null;
  /** Its bearer marches. */
  flies: boolean;
  /** Who has it, when the enemy took it. */
  taken: string | null;
  patterns: readonly PatternView[];
  ribbons: readonly RibbonView[];
}

interface Flown<Give> { give: Give; preview: StandardView; result: StandardView }

declare module './index.ts' {
  interface Views { standard: StandardView }
  interface Commands {
    /** A new standard, or the same one cut anew; with no name it keeps the one it has. */
    'standard.raise': Flown<{ pattern: ContentId; who: string; name: string }>;
    'standard.bear': Flown<{ who: string }>;
    'standard.sew': Flown<{ ribbon: ContentId }>;
  }
}
