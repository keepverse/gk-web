import { cuts, flat, line } from './draw.ts';
import type { PoseName } from './figures.ts';

/** Everything an attribute looks like: its seal, its inks, what grows on its arm of the tree, and who moves, and how,
 *  when a point goes in. There is one record for every screen. */
export interface AttributeArt {
  /** 64 x 64, drawn in `currentColor` with cuts in `--cut`, like the icons. */
  icon: string;
  ink: string; light: string; deep: string;
  wood: string; woodDeep: string; grain: string; grows: 'oak' | 'vine' | 'staff' | 'willow' | 'curl' | 'graft';
  who: 'hero' | 'troop'; pose: PoseName;
}
const P = 'var(--cut, #fdf5e3)', I = 'currentColor';
const emblem = (...content: string[]) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${content.join('')}</svg>`;

const attributes: Record<string, AttributeArt> = {
  // A ram: lowered head, two great horns.
  might: { ink: '#b8392f', light: '#f29a66', deep: '#6c1d22', wood: '#7b4630', woodDeep: '#43232a', grain: '#b87950', grows: 'oak', who: 'hero', pose: 'strike', icon: emblem(
    flat('M32 14C40 14 46 18 46 26L43 44C41 54 37 61 32 62C27 61 23 54 21 44L18 26C18 18 24 14 32 14Z', I),
    flat('M26 14C18 2 2 4 2 22C2 38 16 42 20 34C23 27 14 22 12 28C6 20 14 10 22 22ZM38 14C46 2 62 4 62 22C62 38 48 42 44 34C41 27 50 22 52 28C58 20 50 10 42 22Z', I),
    flat('M22 30L29 33L27 37L22 35ZM42 30L35 33L37 37L42 35ZM29 52L32 54L35 52L34 57L30 57Z', P), cuts([29, 18, 30, 44], [35, 18, 34, 44], 2, 1.5, P), cuts([5, 16, 10, 20], [8, 32, 13, 30], 4, 1.4, P), cuts([59, 16, 54, 20], [56, 32, 51, 30], 4, 1.4, P)) },
  // A swallow in full flight.
  finesse: { ink: '#2b7f9e', light: '#8fd3e6', deep: '#153f58', wood: '#8d6a45', woodDeep: '#4f3830', grain: '#c9a26a', grows: 'willow', who: 'hero', pose: 'aim', icon: emblem(
    flat('M63 10C56 7 49 8 45 13C36 4 20 0 4 4C18 8 28 15 33 24C26 30 16 35 1 38L18 40L6 52L24 43C22 51 24 58 29 63C32 52 38 45 46 38C54 31 56 22 55 16Z', I),
    flat('M48 15A2.4 2.4 0 1 1 53 15A2.4 2.4 0 1 1 48 15Z', P), cuts([12, 5.5, 32, 17], [20, 5.5, 40, 16], 3, 1.5, P), cuts([44, 24, 32, 42], [50, 24, 42, 36], 3, 1.5, P)) },
  // An eye that is also a flame.
  wits: { ink: '#7350cf', light: '#cdb4ff', deep: '#35216f', wood: '#5f4468', woodDeep: '#332445', grain: '#a184b4', grows: 'curl', who: 'hero', pose: 'cast', icon: emblem(
    flat('M33 1C36 10 48 14 50 26C58 30 62 36 63 41C56 54 46 61 32 61C18 61 8 54 1 41C4 34 9 29 15 26C14 18 18 12 22 9C22 15 25 18 28 18C29 11 29 6 33 1Z', I),
    flat('M8 41C14 31 22 27 32 27C42 27 50 31 56 41C50 50 42 54 32 54C22 54 14 50 8 41Z', P), flat('M32 29A12 12 0 1 1 31.9 29Z', I), flat('M32 34C34 37 38 38 37 43C36 47 28 47 27 43C27 40 30 39 32 34Z', P)) },
  // A heart with a root in it.
  vigour: { ink: '#2f8550', light: '#a6cf62', deep: '#1c4a38', wood: '#86503a', woodDeep: '#4a2830', grain: '#c98c5c', grows: 'vine', who: 'hero', pose: 'guard', icon: emblem(
    flat('M32 20C27 6 4 6 3 25C2 40 18 52 32 63C46 52 62 40 61 25C60 6 37 6 32 20Z', I), flat('M30 18C29 10 32 4 39 1C40 8 38 14 34 18Z', I),
    line('M32 24L32 52M32 34L20 26M32 42L18 38M32 34L44 26M32 42L46 38', P, 3.2), cuts([8, 20, 9, 32], [14, 15, 13, 28], 2, 1.6, P)) },
  // A war horn with its strap.
  command: { ink: '#c07f12', light: '#f6d27a', deep: '#6b430a', wood: '#a47a48', woodDeep: '#5d3f31', grain: '#dcb777', grows: 'staff', who: 'troop', pose: 'strike', icon: emblem(
    flat('M59 5C66 14 64 28 54 35C42 56 16 60 1 40C17 43 29 34 34 16C39 3 52 -2 59 5Z', I), flat('M55 10C60 17 58 26 51 29C44 32 39 27 41 19C43 10 51 5 55 10Z', P), flat('M52 15C55 19 53 24 50 25C46 26 44 23 45 20C47 15 50 13 52 15Z', I),
    line('M15 41L21 52M30 31L41 43', P, 3.6), cuts([21, 42, 27, 51], [27, 38, 34, 47], 2, 1.5, P), line('M20 54C20 64 44 64 43 47', I, 3)) },
};
/** What joins two arms of the tree, and anything unknown: a plain leaf. */
const graft: AttributeArt = { ink: '#1f8f8a', light: '#8fe0cd', deep: '#0f4750', wood: '#6d4f45', woodDeep: '#3a2a35', grain: '#a98568', grows: 'graft', who: 'hero', pose: 'guard', icon: emblem(flat('M6 60C4 24 22 4 60 4C62 40 42 60 14 54L40 24L10 50Z', I)) };
/** By id. Gifts still name an attribute by its word, so case does not matter. */
export const attributeArtOf = (id: string | null): AttributeArt => attributes[id?.toLowerCase() ?? ''] ?? graft;
