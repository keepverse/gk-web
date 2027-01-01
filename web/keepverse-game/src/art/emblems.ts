import { cuts, flat, line } from './draw.ts';

/** The five attributes as seals: 64 x 64, drawn in `currentColor` with cuts in `--cut`, like the icons. */
const P = 'var(--cut, #fdf5e3)', I = 'currentColor';
const emblem = (...content: string[]) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${content.join('')}</svg>`;

const emblems: Record<string, { picture: string; ink: string }> = {
  // A ram: lowered head, two great horns.
  might: { ink: '#b8392f', picture: emblem(
    flat('M32 14C40 14 46 18 46 26L43 44C41 54 37 61 32 62C27 61 23 54 21 44L18 26C18 18 24 14 32 14Z', I),
    flat('M26 14C18 2 2 4 2 22C2 38 16 42 20 34C23 27 14 22 12 28C6 20 14 10 22 22ZM38 14C46 2 62 4 62 22C62 38 48 42 44 34C41 27 50 22 52 28C58 20 50 10 42 22Z', I),
    flat('M22 30L29 33L27 37L22 35ZM42 30L35 33L37 37L42 35ZM29 52L32 54L35 52L34 57L30 57Z', P), cuts([29, 18, 30, 44], [35, 18, 34, 44], 2, 1.5, P), cuts([5, 16, 10, 20], [8, 32, 13, 30], 4, 1.4, P), cuts([59, 16, 54, 20], [56, 32, 51, 30], 4, 1.4, P)) },
  // A swallow in full flight.
  finesse: { ink: '#2b7f9e', picture: emblem(
    flat('M63 10C56 7 49 8 45 13C36 4 20 0 4 4C18 8 28 15 33 24C26 30 16 35 1 38L18 40L6 52L24 43C22 51 24 58 29 63C32 52 38 45 46 38C54 31 56 22 55 16Z', I),
    flat('M48 15A2.4 2.4 0 1 1 53 15A2.4 2.4 0 1 1 48 15Z', P), cuts([12, 5.5, 32, 17], [20, 5.5, 40, 16], 3, 1.5, P), cuts([44, 24, 32, 42], [50, 24, 42, 36], 3, 1.5, P)) },
  // An eye that is also a flame.
  wits: { ink: '#7350cf', picture: emblem(
    flat('M33 1C36 10 48 14 50 26C58 30 62 36 63 41C56 54 46 61 32 61C18 61 8 54 1 41C4 34 9 29 15 26C14 18 18 12 22 9C22 15 25 18 28 18C29 11 29 6 33 1Z', I),
    flat('M8 41C14 31 22 27 32 27C42 27 50 31 56 41C50 50 42 54 32 54C22 54 14 50 8 41Z', P), flat('M32 29A12 12 0 1 1 31.9 29Z', I), flat('M32 34C34 37 38 38 37 43C36 47 28 47 27 43C27 40 30 39 32 34Z', P)) },
  // A heart with a root in it.
  vigour: { ink: '#2f8550', picture: emblem(
    flat('M32 20C27 6 4 6 3 25C2 40 18 52 32 63C46 52 62 40 61 25C60 6 37 6 32 20Z', I), flat('M30 18C29 10 32 4 39 1C40 8 38 14 34 18Z', I),
    line('M32 24L32 52M32 34L20 26M32 42L18 38M32 34L44 26M32 42L46 38', P, 3.2), cuts([8, 20, 9, 32], [14, 15, 13, 28], 2, 1.6, P)) },
  // A war horn with its strap.
  command: { ink: '#c07f12', picture: emblem(
    flat('M59 5C66 14 64 28 54 35C42 56 16 60 1 40C17 43 29 34 34 16C39 3 52 -2 59 5Z', I), flat('M55 10C60 17 58 26 51 29C44 32 39 27 41 19C43 10 51 5 55 10Z', P), flat('M52 15C55 19 53 24 50 25C46 26 44 23 45 20C47 15 50 13 52 15Z', I),
    line('M15 41L21 52M30 31L41 43', P, 3.6), cuts([21, 42, 27, 51], [27, 38, 34, 47], 2, 1.5, P), line('M20 54C20 64 44 64 43 47', I, 3)) },
};
const known = (id: string) => emblems[id.replace(/^attribute\./, '').toLowerCase()];
/** Finds an emblem by the attribute's id or by its name as gifts and needs write it; null when there is none. */
export const emblemOf = (id: string): string | null => known(id)?.picture ?? null;
export const emblemInk = (id: string): string => known(id)?.ink ?? '#564d63';
export const attributeIds = Object.keys(emblems);

/** What a number is about, found by the last word of its id or name. */
const measures: Record<string, string> = {
  health: emblem(flat('M32 18C27 4 4 4 3 24C2 40 18 52 32 63C46 52 62 40 61 24C60 4 37 4 32 18Z', I), cuts([10, 18, 12, 34], [20, 12, 20, 28], 3, 2, P)),
  armour: emblem(flat('M8 7C24 10 40 10 56 7C58 32 52 52 32 63C12 52 6 32 8 7Z', I), flat('M32 15C39 15 45 15 50 14C50 34 45 46 32 54Z', P)),
  move: emblem(flat('M16 2L36 2C36 18 40 27 54 32C62 36 62 46 60 51L12 51ZM10 55L60 55L60 62L10 62Z', I), cuts([22, 10, 21, 42], [31, 10, 33, 42], 3, 2, P), line('M2 18L10 18M1 28L9 28M2 38L8 38', I, 4)),
  speed: emblem(flat('M10 2L54 2L54 10L50 10C50 26 40 28 36 32C40 36 50 38 50 54L54 54L54 62L10 62L10 54L14 54C14 38 24 36 28 32C24 28 14 26 14 10L10 10Z', I), flat('M22 14L42 14C40 22 34 24 32 28C30 24 24 22 22 14ZM22 54C24 46 32 44 32 38C32 44 40 46 42 54Z', P)),
  bodies: emblem(flat('M22 4C31 4 34 12 32 19C31 24 28 26 28 28C38 31 42 38 42 52L42 60L2 60L2 52C2 38 6 31 16 28C16 26 13 24 12 19C10 12 13 4 22 4Z', I), flat('M44 8C52 8 55 15 53 21C52 25 50 27 50 29C58 32 62 38 62 50L62 60L47 60C48 44 46 34 38 27C36 20 35 9 44 8Z', I)),
  damage: emblem(flat('M58 2L62 6L58 24L28 50L14 36L40 6ZM8 34L30 56L24 62L16 54L8 62L2 56L10 48L2 40Z', I), line('M52 12L24 40', P, 3)),
};
const meanings: Record<string, string> = { hp: 'health' };
/** The sign of a number such as health, armour or damage; null when it has none. */
export const measureOf = (...words: string[]): string | null => {
  for (const w of words) { const last = w.toLowerCase().split(/[^a-z]+/).filter(Boolean).pop() ?? '', key = meanings[last] ?? last; if (measures[key]) return measures[key]; }
  return null;
};
