import { cuts, flat, line } from './draw.ts';

/** Pictures for skills, statuses and grounds: 64 x 64, drawn in `currentColor` with paper-coloured cuts. */
const P = 'var(--cut, #fdf5e3)';
const I = 'currentColor';
const icon = (...content: string[]) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${content.join('')}</svg>`;
const bar = (d: string, w = 6) => line(d, I, w);

const icons: Record<string, string> = {
  'skill.strike': icon(flat('M8 62L2 56L36 20L43 27Z', I), flat('M32 14C40 0 58 0 62 14C66 28 58 42 46 48C50 36 46 26 34 24Z', I), flat('M30 16C20 12 12 18 10 30C18 24 26 24 32 28Z', I), cuts([48, 8, 46, 22], [58, 16, 52, 30], 3, 1.6, P)),
  'skill.cinder-sweep': icon(flat('M4 46C6 20 28 4 60 8C44 12 34 20 32 32C40 26 50 24 60 26C46 32 36 42 34 58C22 62 6 60 4 46Z', I), flat('M14 46C16 34 24 26 36 20C28 30 26 38 28 48C24 54 14 54 14 46Z', P)),
  'skill.rime-lance': icon(flat('M2 62L40 18L46 24ZM36 12L62 2L52 28L44 26L46 20Z', I), bar('M10 26L24 40M12 40L24 40L24 28M38 44L52 56M38 56L40 44L52 42', 4)),
  'skill.forked-spark': icon(flat('M36 0L10 34L26 34L14 64L54 24L36 26L48 0Z', I), cuts([34, 8, 22, 28], [40, 8, 30, 26], 2, 1.6, P)),
  'skill.shoulder-charge': icon(flat('M24 10C36 2 56 10 60 30C62 46 52 60 38 60L30 44L18 46L26 34L16 26L28 24Z', I), bar('M2 18L16 18M2 32L12 32M2 46L14 46', 5), cuts([40, 16, 46, 48], [50, 20, 54, 42], 3, 1.8, P)),
  'skill.hookline': icon(bar('M4 8C20 8 22 22 30 30', 5), flat('M28 24L40 36C48 44 46 54 36 54C28 54 26 46 30 42C16 44 16 62 36 63C56 62 60 44 46 30L36 18Z', I), flat('M24 48L32 38L38 46Z', I)),
  'skill.slipstep': icon(bar('M4 56C10 24 36 18 46 34', 5), flat('M36 30L60 26L52 50Z', I), bar('M2 40L12 40M10 26L20 28', 4)),
  'skill.stone-oath': icon(flat('M8 8C24 10 40 10 56 8C58 32 52 52 32 63C12 52 6 32 8 8Z', I), flat('M32 17L36 28L47 32L36 36L32 50L28 36L17 32L28 28Z', P)),
  'skill.rally': icon(flat('M10 2L16 2L16 62L10 62Z', I), flat('M18 6C34 0 42 14 60 6L52 22L60 38C42 46 34 32 18 38Z', I), cuts([24, 14, 50, 14], [24, 30, 48, 30], 3, 1.8, P)),
  'skill.red-thread': icon(bar('M6 54C22 30 4 20 22 12C40 6 46 26 32 32C20 38 26 54 42 48C52 44 52 36 60 34', 5), flat('M46 4L62 2L58 18Z', I)),
  'status.burning': icon(flat('M32 64C12 64 6 44 16 30C22 24 24 16 22 8C32 12 34 20 34 26C40 18 40 8 36 0C54 10 60 30 56 44C52 58 44 64 32 64Z', I), flat('M32 58C22 58 20 46 28 38C30 46 36 44 36 36C44 42 46 58 32 58Z', P)),
  'status.bleeding': icon(flat('M32 2C42 20 54 32 52 46C50 58 42 63 32 63C22 63 14 58 12 46C10 32 22 20 32 2Z', I), cuts([24, 34, 24, 52], [32, 40, 32, 56], 2, 2.4, P)),
  'status.chilled': icon(bar('M32 4L32 60M8 18L56 46M56 18L8 46M24 8L32 16L40 8M24 56L32 48L40 56', 6)),
  'status.charged': icon(flat('M36 0L10 34L26 34L14 64L54 24L36 26L48 0Z', I)),
  'status.staggered': icon(flat('M32 2L38 22L58 14L44 30L62 42L40 40L36 62L28 42L6 50L20 34L2 20L24 24Z', I)),
  'status.ward': icon(flat('M8 8C24 10 40 10 56 8C58 32 52 52 32 63C12 52 6 32 8 8Z', I), flat('M18 18C26 20 38 20 46 18C46 34 42 44 32 51C22 44 18 34 18 18Z', P)),
  'mark.move': icon(flat('M14 2L36 2C36 18 40 26 54 32C62 36 62 46 60 50L12 50ZM10 54L60 54L60 61L10 61Z', I), cuts([20, 10, 20, 40], [30, 10, 32, 40], 3, 1.8, P)),
  'mark.falls': icon(flat('M32 2C12 2 4 16 6 30C8 40 14 42 16 46L16 56L48 56L48 46C50 42 56 40 58 30C60 16 52 2 32 2Z', I), flat('M14 26C16 18 28 20 28 30C26 38 14 36 14 26ZM50 26C48 18 36 20 36 30C38 38 50 36 50 26ZM29 42L32 36L35 42Z', P), line('M24 48L24 56M32 48L32 56M40 48L40 56', P, 3)),
  'mark.hold': icon(flat('M10 2L54 2L54 10L50 10C50 26 40 28 36 32C40 36 50 38 50 54L54 54L54 62L10 62L10 54L14 54C14 38 24 36 28 32C24 28 14 26 14 10L10 10Z', I), flat('M22 14L42 14C40 22 34 24 32 28C30 24 24 22 22 14ZM22 54C24 46 32 44 32 38C32 44 40 46 42 54Z', P)),
  'mark.end': icon(flat('M4 8C18 2 28 6 32 12C36 6 46 2 60 8L60 54C46 48 36 52 32 60C28 52 18 48 4 54Z', I), line('M32 14L32 54', P, 3), cuts([12, 18, 26, 18], [12, 40, 26, 42], 4, 1.5, P), flat('M40 24L52 32L40 40Z', P)),
  'mark.play': icon(flat('M14 6L58 32L14 58Z', I)),
  'mark.skip': icon(flat('M4 8L30 32L4 56ZM28 8L54 32L28 56ZM54 8L62 8L62 56L54 56Z', I)),
  'mark.health': icon(flat('M32 60C10 44 2 32 4 18C6 4 24 2 32 16C40 2 58 4 60 18C62 32 54 44 32 60Z', I), cuts([14, 14, 12, 32], [24, 12, 24, 40], 3, 1.8, P)),
  'mark.bodies': icon(flat('M32 6C40 6 44 14 42 22C40 30 24 30 22 22C20 14 24 6 32 6ZM14 60C12 42 20 32 32 32C44 32 52 42 50 60Z', I), flat('M11 16C17 16 19 22 18 27C17 32 7 32 5 27C4 22 6 16 11 16ZM1 56C0 42 6 36 13 36C9 42 8 50 8 56ZM53 16C59 16 61 22 60 27C59 32 48 32 46 27C45 22 48 16 53 16ZM63 56C64 42 58 36 51 36C55 42 56 50 56 56Z', I)),
  'mark.speed': icon(flat('M2 40C22 38 34 26 40 4C52 10 62 26 60 44C50 42 42 46 36 54C26 58 12 54 2 40Z', I), cuts([44, 16, 20, 44], [56, 34, 34, 50], 4, 1.8, P)),
  'mark.quill': icon(flat('M60 2C30 4 14 22 12 46L4 62L10 62L18 50C40 48 58 30 60 2Z', I), line('M52 12C36 22 26 34 18 48', P, 3)),
  'mark.left': icon(flat('M42 4L50 14L32 32L50 50L42 60L14 32Z', I)),
  'mark.right': icon(flat('M22 4L14 14L32 32L14 50L22 60L50 32Z', I)),
  'attribute.might': icon(flat('M12 20C12 12 22 10 24 16C26 8 36 8 38 14C42 8 50 12 50 18C58 18 60 26 58 34C56 46 50 50 50 54L50 62L22 62L22 54C12 48 6 38 8 28C8 24 10 20 12 20Z', I), line('M24 17L24 29M37 15L37 29M49 19L48 30M12 34C22 38 30 36 34 32C38 36 30 44 22 44', P, 3)),
  'attribute.finesse': icon(flat('M62 2L50 26L44 20L38 14ZM42 16L48 22L20 50L14 44Z', I), flat('M16 40L24 48L14 62L12 52L2 50Z', I), line('M4 20C14 20 18 26 20 32M18 6C28 8 30 14 30 22', I, 4)),
  'attribute.wits': icon(flat('M2 36C12 18 24 14 32 14C40 14 52 18 62 36C52 50 42 54 32 54C22 54 12 50 2 36Z', I), flat('M32 22C40 22 45 28 45 35C45 42 40 47 32 47C24 47 19 42 19 35C19 28 24 22 32 22Z', P), flat('M33 25C34 30 40 31 39 37C38 42 35 44 32 44C28 44 25 41 25 37C25 32 31 31 33 25Z', I), line('M32 1L32 8M12 6L16 13M52 6L48 13', I, 4)),
  'attribute.vigour': icon(flat('M32 60C10 44 2 32 4 18C6 4 24 2 32 16C40 2 58 4 60 18C62 32 54 44 32 60Z', I), line('M8 32L22 32L27 22L35 42L40 32L56 32', P, 3.5)),
  'attribute.command': icon(flat('M4 34C6 24 14 20 24 20L50 4C58 8 60 40 52 54L26 46C22 46 20 48 22 56L12 60C4 52 2 44 4 34Z', I), flat('M50 10C55 16 56 38 50 48C45 38 45 20 50 10Z', P), cuts([14, 28, 36, 20], [14, 38, 38, 42], 3, 1.6, P)),
  'mark.sound': icon(flat('M4 22L16 22L34 6L34 58L16 42L4 42Z', I), bar('M42 20C48 26 48 38 42 44M50 12C62 24 62 40 50 52', 5)),
  'mark.music': icon(flat('M24 8L56 2L56 16L24 22Z', I), bar('M26 12L26 50M53 8L53 44', 6), `<ellipse cx="18" cy="51" rx="12" ry="9" transform="rotate(-18 18 51)" fill="${I}"/><ellipse cx="45" cy="45" rx="12" ry="9" transform="rotate(-18 45 45)" fill="${I}"/>`),
  'mark.silent': icon(flat('M4 22L16 22L34 6L34 58L16 42L4 42Z', I), bar('M42 22L60 42M60 22L42 42', 5)),
};

const byTag: Record<string, string> = { Fire: 'skill.cinder-sweep', Frost: 'skill.rime-lance', Storm: 'skill.forked-spark', Guard: 'skill.stone-oath', Order: 'skill.rally', Travel: 'skill.slipstep' };
/** Art by id; a skill without its own picture borrows one from its tags. */
export const iconOf = (id: string, tags: readonly string[] = []): string => icons[id] ?? icons[byTag[tags.find(t => byTag[t]) ?? ''] ?? 'skill.strike']!;
export const iconIds = Object.keys(icons);

/** What each attribute looks like when a point goes in: its ink, who moves, and how. */
export interface AttributeArt { icon: string; ink: string; who: 'hero' | 'troop'; pose: 'ready' | 'strike' | 'aim' | 'loose' | 'cast' | 'guard' }
const attributes: Record<string, Omit<AttributeArt, 'icon'>> = {
  might: { ink: '#a52a48', who: 'hero', pose: 'strike' }, finesse: { ink: '#2f7f9f', who: 'hero', pose: 'aim' }, wits: { ink: '#7c55dc', who: 'hero', pose: 'cast' }, vigour: { ink: '#2c7d4f', who: 'hero', pose: 'guard' }, command: { ink: '#b9770f', who: 'troop', pose: 'strike' },
};
export const attributeArtOf = (id: string): AttributeArt => ({ icon: icons[`attribute.${id}`] ?? icons['attribute.might']!, ...(attributes[id] ?? attributes.might!) });

const ofNumber: Record<string, string> = { health: 'mark.health', hp: 'mark.health', armour: 'skill.stone-oath', move: 'mark.move', speed: 'mark.speed', bodies: 'mark.bodies', damage: 'skill.strike' };
/** The picture of one number, by its id: `hero/health`, `hero/skill.strike/damage`. A skill's number wears the skill. */
export const numberIconOf = (id: string): string => { const way = id.split('/'), skill = way.find(w => w.startsWith('skill.')); return icons[skill ?? ofNumber[way.at(-1)!] ?? 'mark.hold'] ?? icons['skill.strike']!; };

const items: Record<string, string> = {
  'base.hook-axe': icons['skill.strike']!, 'base.long-bow': icon(bar('M14 4C44 12 52 52 60 60', 7), line('M14 4L8 30L60 60', I, 2.5), bar('M4 58L44 20', 4), flat('M36 14L52 10L48 28Z', I)),
  'base.ember-staff': icon(bar('M8 62L40 20', 6), flat('M46 2C40 10 30 12 32 22C34 32 50 34 56 24C60 16 54 14 54 6C50 8 48 10 48 12Z', I)),
  'base.plate': icon(flat('M8 8L22 4C26 12 38 12 42 4L56 8L60 26L50 28L50 58C38 63 26 63 14 58L14 28L4 26Z', I), line('M32 16L32 58M18 34L46 34', P, 3)),
  'base.coat': icon(flat('M20 4L32 10L44 4L60 18L52 30L48 26L52 62L34 58L32 30L30 58L12 62L16 26L12 30L4 18Z', I), cuts([20, 24, 18, 52], [44, 24, 46, 52], 4, 1.5, P)),
  'base.drum': icon(flat('M6 16C6 4 58 4 58 16L54 50C50 62 14 62 10 50Z', I), flat('M12 16C14 10 50 10 52 16C50 22 14 22 12 16Z', P), line('M10 28L24 54L32 26L42 54L54 28', P, 3)),
  'base.lens': icon(`<circle cx="28" cy="26" r="20" fill="none" stroke="${I}" stroke-width="7"/>`, bar('M44 42L60 60', 8), cuts([18, 18, 26, 12], [18, 28, 32, 14], 2, 2, I)),
  'unique.widows-kettle': icon(flat('M10 26L54 26C60 44 50 60 32 60C14 60 4 44 10 26Z', I), bar('M14 24C14 4 50 4 50 24', 5), flat('M32 54C22 54 22 44 30 38C30 44 36 42 36 34C44 42 42 54 32 54Z', P)),
};
export const itemIconOf = (base: string): string => items[base] ?? items['base.hook-axe']!;

/** Flat ink per status, for badges and words on the field. */
const statusInk: Record<string, string> = { 'status.burning': '#ea4f24', 'status.bleeding': '#a52a48', 'status.chilled': '#359fce', 'status.charged': '#7c55dc', 'status.staggered': '#53647a', 'status.ward': '#c98d17' };
export const inkOf = (status: string): string => statusInk[status] ?? '#564d63';
