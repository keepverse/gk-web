import type { PoseName } from './figures.ts';

/** How a skill looks. The rules say what happened; this only says how it is performed. */
export interface SkillArt {
  before: PoseName;
  action: PoseName;
  /** `rush` runs down a line, `blow` lands by hand, `shot` flies, `wave` runs over an area, `lance` along a line, `bolt` jumps, `rope` drags,
   *  `thread` mends, `gift` rises from a friend, `order` calls others, `leap` folds away, `doom` falls on marked ground.
   *  `breath` rolls down a line out of a throat; `gust` goes out to all sides from under two wings.
   *  `bind` lays a cord around somebody and closes it with a seal.
   *  `pour` lands in an arc on a hex, in `ink`; `go` leaves the showing to the walk that follows. */
  form: 'rush' | 'blow' | 'shot' | 'wave' | 'lance' | 'bolt' | 'rope' | 'thread' | 'gift' | 'order' | 'leap' | 'doom' | 'pour' | 'go' | 'breath' | 'gust' | 'bind';
  ink?: string;
  /** 0.5 light to 1.5 heavy: hit stop, camera, scraps, loudness. */
  weight: number;
  /** The line a preview draws on the page. */
  trace?: 'line' | 'arc' | 'chain' | 'rope';
}

const skills: Record<string, SkillArt> = {
  'skill.strike': { before: 'ready', action: 'strike', form: 'blow', weight: 1 },
  'skill.cinder-sweep': { before: 'ready', action: 'strike', form: 'wave', weight: 1.1, trace: 'arc' },
  'skill.rime-lance': { before: 'ready', action: 'cast', form: 'lance', weight: 1, trace: 'line' },
  'skill.forked-spark': { before: 'ready', action: 'cast', form: 'bolt', weight: 0.9, trace: 'chain' },
  'skill.shoulder-charge': { before: 'ready', action: 'strike', form: 'blow', weight: 1.35, trace: 'line' },
  'skill.boars-run': { before: 'ready', action: 'strike', form: 'rush', weight: 1.5, trace: 'line' },
  'skill.fault-line': { before: 'ready', action: 'strike', form: 'doom', weight: 1.5, trace: 'line' },
  'skill.hookline': { before: 'ready', action: 'cast', form: 'rope', weight: 0.7, trace: 'rope' },
  'skill.slipstep': { before: 'guard', action: 'guard', form: 'leap', weight: 0.5 },
  'skill.stone-oath': { before: 'guard', action: 'guard', form: 'gift', weight: 0.6 },
  'skill.rally': { before: 'ready', action: 'cast', form: 'order', weight: 0.6 },
  'skill.seal': { before: 'ready', action: 'cast', form: 'bind', weight: 0.9, trace: 'rope' },
  'skill.red-thread': { before: 'guard', action: 'cast', form: 'thread', weight: 0.6, trace: 'rope' },
  // ---- born with a people
  'skill.set-spears': { before: 'guard', action: 'guard', form: 'gift', weight: 0.6 },
  'skill.pin-down': { before: 'aim', action: 'loose', form: 'shot', weight: 0.6 },
  'skill.break-off': { before: 'guard', action: 'guard', form: 'leap', weight: 0.5 },
  'skill.take-the-blow': { before: 'guard', action: 'guard', form: 'gift', weight: 0.6 },
  'skill.wheel': { before: 'ready', action: 'ready', form: 'go', weight: 0.5 },
  'skill.spill': { before: 'ready', action: 'cast', form: 'pour', weight: 0.6, ink: '#3c9cc4' },
  'skill.wash': { before: 'ready', action: 'cast', form: 'pour', weight: 0.6, ink: '#3c9cc4' },
  'skill.heave': { before: 'ready', action: 'strike', form: 'blow', weight: 0.9 },
  'skill.shed-brambles': { before: 'ready', action: 'cast', form: 'pour', weight: 0.7, ink: '#4f9a63' },
  'skill.light': { before: 'ready', action: 'cast', form: 'pour', weight: 0.7, ink: '#ff8a24' },
  'skill.trade-places': { before: 'ready', action: 'ready', form: 'go', weight: 0.5 },
  'skill.dragonfire': { before: 'ready', action: 'breathe', form: 'breath', weight: 1.5, trace: 'line' },
  'skill.wing-beat': { before: 'rear', action: 'beat', form: 'gust', weight: 1.2, trace: 'arc' },
  'skill.name-the-judged': { before: 'guard', action: 'cast', form: 'doom', weight: 0.9 },
  'skill.judgement': { before: 'guard', action: 'cast', form: 'doom', weight: 1.3 },
};

/** A skill without an entry is performed the way its tags suggest. */
export function skillArtOf(id: string, tags: readonly string[]): SkillArt {
  const known = skills[id], far = tags.includes('Ranged');
  if (known && !(known.form === 'blow' && far)) return known;
  if (tags.includes('Guard')) return skills['skill.stone-oath']!;
  if (tags.includes('Order')) return skills['skill.rally']!;
  if (tags.includes('Area')) return skills['skill.cinder-sweep']!;
  return far ? { before: 'aim', action: 'loose', form: 'shot', weight: known?.weight ?? 0.8, ...(known?.trace ? { trace: known.trace } : {}) } : skills['skill.strike']!;
}
