import type { PoseName } from './figures.ts';

/** How a skill looks. The rules say what happened; this only says how it is performed. */
export interface SkillArt {
  before: PoseName;
  action: PoseName;
  /** `blow` lands by hand, `shot` flies, `wave` runs over the area, `gift` rises from a friend. */
  form: 'blow' | 'shot' | 'wave' | 'gift';
  /** 0.5 light to 1.5 heavy: hit stop, camera, scraps, loudness. */
  weight: number;
}

const skills: Record<string, SkillArt> = {
  'skill.strike': { before: 'ready', action: 'strike', form: 'blow', weight: 1 },
  'skill.cinder-sweep': { before: 'ready', action: 'strike', form: 'wave', weight: 1.1 },
  'skill.rime-lance': { before: 'ready', action: 'cast', form: 'wave', weight: 0.9 },
  'skill.forked-spark': { before: 'ready', action: 'cast', form: 'shot', weight: 0.9 },
  'skill.shoulder-charge': { before: 'ready', action: 'strike', form: 'blow', weight: 1.35 },
  'skill.hookline': { before: 'ready', action: 'cast', form: 'shot', weight: 0.7 },
  'skill.stone-oath': { before: 'guard', action: 'guard', form: 'gift', weight: 0.6 },
  'skill.rally': { before: 'ready', action: 'cast', form: 'gift', weight: 0.6 },
  'skill.red-thread': { before: 'guard', action: 'cast', form: 'gift', weight: 0.6 },
};

/** A skill without an entry is performed the way its tags suggest. */
export function skillArtOf(id: string, tags: readonly string[]): SkillArt {
  const known = skills[id];
  if (known && !(known.form === 'blow' && tags.includes('Ranged'))) return known;
  if (tags.includes('Guard') || tags.includes('Order')) return skills['skill.stone-oath']!;
  if (tags.includes('Area')) return skills['skill.cinder-sweep']!;
  return tags.includes('Ranged') ? { before: 'aim', action: 'loose', form: 'shot', weight: 0.8 } : skills['skill.strike']!;
}
