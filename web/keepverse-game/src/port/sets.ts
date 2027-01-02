import type { ContentId } from './index.ts';

/** Things made from one species that belong together: whoever wears one of every piece has a rule more, and it grows when it is fed. */
export interface SetView {
  id: ContentId;
  name: string;
  /** The species it comes from. */
  kind: ContentId;
  /** `base` is the one the hero has, or the plain one. */
  pieces: readonly { base: ContentId; name: string; worn: boolean; have: boolean }[];
  /** All of it is worn. */
  whole: boolean;
  /** What it does now when it is whole, and after one more step; null at the last. */
  does: string;
  next: string | null;
  needs: readonly { good: ContentId; name: string; needs: number; have: number }[];
  ready: boolean;
}

declare module './index.ts' {
  interface Views { sets: readonly SetView[] }
  interface Commands {
    /** Feeds a set that is worn with what its species gives, so that it does more. */
    'set.feed': { give: { set: ContentId }; preview: null; result: readonly SetView[] };
  }
}
