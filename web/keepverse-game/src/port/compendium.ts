import type { Arrival as Arrives, ChangeView, ContentId, HeroBrief, ItemView, NeedView, SkillView, Word } from './index.ts';

/** A legion of wild creatures somewhere out there. What is left of it after a fight is there again. */
export interface HerdView {
  id: string;
  strength: 'Safe' | 'Even' | 'Bold';
  level: number;
  bodies: number;
  /** As many as it was at first; left alone it breeds back to that. */
  full: number;
  /** How often it has met you and lived. */
  met: number;
  grounds: readonly ContentId[];
  opening: { id: ContentId } & Word;
  /** For its grounds. */
  words: Readonly<Record<ContentId, Word>>;
}

/** Something only this creature gives. One fallen body gives one, unless its last blow spoiled it; `text` says how. */
export interface GoodView { id: ContentId; name: string; text: string; have: number; /** The names of what it goes into, also of what cannot be made yet. */ uses: readonly string[] }

export interface RecipeView {
  id: ContentId;
  makes: ItemView;
  needs: readonly { good: ContentId; name: string; needs: number; have: number }[];
  /** It can be made now. */
  ready: boolean;
  /** The level of the one the hero has already. Making it anew at a higher level takes its place. */
  owned: number | null;
  /** The name of a thing of the hero's that is used up in it, and whose place it takes. */
  from: string | null;
  /** What wearing it would change now. */
  changes: readonly ChangeView[];
}

export interface CreatureView {
  kind: ContentId;
  name: string;
  text: string;
  /** What is known of its days. */
  habit: string;
  skills: readonly (SkillView & { open: boolean; needs: string; missing: readonly NeedView[] })[];
  facts: readonly { name: string; value: string }[];
  parts: readonly GoodView[];
  herds: readonly HerdView[];
  recipes: readonly RecipeView[];
}

export interface CompendiumView {
  hero: HeroBrief;
  creatures: readonly CreatureView[];
  /** The last fight with wild creatures, when the player comes straight from it or has not been out since. */
  last: {
    won: boolean; fell: number; escaped: number; lost: number;
    /** Announced blows that hit nobody, and charges that ended at stone. */
    dodged: number; walled: number;
    /** Why it is worth telling: `first`, `longest`, `narrowest`, `largest`, `won-3`, `lost-4`. */
    notable: readonly string[];
    /** What the fallen gave, by good. */
    parts: Readonly<Record<ContentId, number>>;
  } | null;
}

declare module './index.ts' {
  interface Views { compendium: CompendiumView }
  interface Commands {
    /** Goes after one legion. */
    'wild.meet': { give: { herd: string }; preview: null; result: Arrives };
    /** Makes an item out of parts; it goes into the bag. */
    'good.make': { give: { recipe: ContentId }; preview: null; result: CompendiumView };
  }
}
