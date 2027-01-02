import type { ChangeView, ContentId, Hex, HeroBrief, ItemView, NeedView, SkillView } from './index.ts';

/** A legion of them, where somebody last saw it or, if `hearsay`, where somebody says it is. */
export interface WhereView { id: string; place: string; at: Hex; bodies: number; level: number; /** Days since. */ ago: number; hearsay: boolean }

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
  /** How they spend their days; null until somebody has seen them on enough days. */
  habit: string | null;
  /** On how many days somebody has seen them, and how many it takes to know their habit. */
  watched: { days: number; of: number };
  skills: readonly (SkillView & { open: boolean; needs: string; missing: readonly NeedView[] })[];
  facts: readonly { name: string; value: string }[];
  parts: readonly GoodView[];
  where: readonly WhereView[];
  recipes: readonly RecipeView[];
}

export interface CompendiumView {
  hero: HeroBrief;
  creatures: readonly CreatureView[];
  /** How many kinds live out there that nobody has seen or heard of. */
  unknown: number;
}

declare module './index.ts' {
  interface Views { compendium: CompendiumView }
  interface Commands {
    /** Makes an item out of parts; it goes into the bag. */
    'good.make': { give: { recipe: ContentId }; preview: null; result: CompendiumView };
  }
}
