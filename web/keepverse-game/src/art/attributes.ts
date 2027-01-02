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
  agility: { ink: '#2b7f9e', light: '#8fd3e6', deep: '#153f58', wood: '#8d6a45', woodDeep: '#4f3830', grain: '#c9a26a', grows: 'willow', who: 'hero', pose: 'aim', icon: emblem(
    flat('M63 10C56 7 49 8 45 13C36 4 20 0 4 4C18 8 28 15 33 24C26 30 16 35 1 38L18 40L6 52L24 43C22 51 24 58 29 63C32 52 38 45 46 38C54 31 56 22 55 16Z', I),
    flat('M48 15A2.4 2.4 0 1 1 53 15A2.4 2.4 0 1 1 48 15Z', P), cuts([12, 5.5, 32, 17], [20, 5.5, 40, 16], 3, 1.5, P), cuts([44, 24, 32, 42], [50, 24, 42, 36], 3, 1.5, P)) },
  // An eye that is also a flame.
  ferocity: { ink: '#7350cf', light: '#cdb4ff', deep: '#35216f', wood: '#5f4468', woodDeep: '#332445', grain: '#a184b4', grows: 'curl', who: 'hero', pose: 'cast', icon: emblem(
    flat('M33 1C36 10 48 14 50 26C58 30 62 36 63 41C56 54 46 61 32 61C18 61 8 54 1 41C4 34 9 29 15 26C14 18 18 12 22 9C22 15 25 18 28 18C29 11 29 6 33 1Z', I),
    flat('M8 41C14 31 22 27 32 27C42 27 50 31 56 41C50 50 42 54 32 54C22 54 14 50 8 41Z', P), flat('M32 29A12 12 0 1 1 31.9 29Z', I), flat('M32 34C34 37 38 38 37 43C36 47 28 47 27 43C27 40 30 39 32 34Z', P)) },
  // A heart with a root in it.
  vigor: { ink: '#2f8550', light: '#a6cf62', deep: '#1c4a38', wood: '#86503a', woodDeep: '#4a2830', grain: '#c98c5c', grows: 'vine', who: 'hero', pose: 'guard', icon: emblem(
    flat('M32 20C27 6 4 6 3 25C2 40 18 52 32 63C46 52 62 40 61 25C60 6 37 6 32 20Z', I), flat('M30 18C29 10 32 4 39 1C40 8 38 14 34 18Z', I),
    line('M32 24L32 52M32 34L20 26M32 42L18 38M32 34L44 26M32 42L46 38', P, 3.2), cuts([8, 20, 9, 32], [14, 15, 13, 28], 2, 1.6, P)) },
  // A war horn with its strap.
  retribution: { ink: '#c07f12', light: '#f6d27a', deep: '#6b430a', wood: '#a47a48', woodDeep: '#5d3f31', grain: '#dcb777', grows: 'staff', who: 'troop', pose: 'strike', icon: emblem(
    flat('M59 5C66 14 64 28 54 35C42 56 16 60 1 40C17 43 29 34 34 16C39 3 52 -2 59 5Z', I), flat('M55 10C60 17 58 26 51 29C44 32 39 27 41 19C43 10 51 5 55 10Z', P), flat('M52 15C55 19 53 24 50 25C46 26 44 23 45 20C47 15 50 13 52 15Z', I),
    line('M15 41L21 52M30 31L41 43', P, 3.6), cuts([21, 42, 27, 51], [27, 38, 34, 47], 2, 1.5, P), line('M20 54C20 64 44 64 43 47', I, 3)) },
  // A tortoise from above, all shell.
  fortitude: { ink: '#6d7322', light: '#d5da7c', deep: '#363b10', wood: '#6a5234', woodDeep: '#3b2d24', grain: '#a88a58', grows: 'oak', who: 'troop', pose: 'ready', icon: emblem(
    flat('M32 1C37 1 40 5 40 9C40 13 37 15 36 17H28C27 15 24 13 24 9C24 5 27 1 32 1ZM17 18L3 11L1 22L12 31ZM47 18L61 11L63 22L52 31ZM12 39L2 52L11 60L21 50ZM52 39L62 52L53 60L43 50ZM28 55L32 63L36 55Z', I),
    flat('M32 13C47 13 56 23 56 35C56 48 45 58 32 58C19 58 8 48 8 35C8 23 17 13 32 13Z', I),
    line('M32 24L42 30V41L32 47L22 41V30ZM32 24V15M42 30L52 26M42 41L51 47M32 47V56M22 41L13 47M22 30L12 26', P, 3)) },
  // Two axes, crossed and coming down.
  onslaught: { ink: '#c9561a', light: '#ffb46b', deep: '#6e2606', wood: '#8a5230', woodDeep: '#4c2a22', grain: '#c88a52', grows: 'oak', who: 'troop', pose: 'rear', icon: emblem(
    line('M9 59L45 15M55 59L19 15', I, 6.5),
    flat('M39 14L47 7L50 11C54 9 56 5 56 1C65 9 66 26 55 35C54 28 50 24 43 24L45 21ZM25 14L17 7L14 11C10 9 8 5 8 1C-1 9 -2 26 9 35C10 28 14 24 21 24L19 21Z', I),
    cuts([57, 9, 61, 20], [55, 17, 56, 29], 2, 1.4, P), cuts([7, 9, 3, 20], [9, 17, 8, 29], 2, 1.4, P)) },
  // A lotus resting on still water.
  composure: { ink: '#56708f', light: '#c3d6ee', deep: '#27374f', wood: '#74695c', woodDeep: '#403a3a', grain: '#b0a48c', grows: 'willow', who: 'hero', pose: 'breathe', icon: emblem(
    flat('M32 5C42 15 45 31 32 46C19 31 22 15 32 5Z', I), flat('M8 17C21 19 30 30 30 47C16 46 7 35 8 17ZM56 17C43 19 34 30 34 47C48 46 57 35 56 17Z', I),
    line('M4 53H60', I, 5), line('M17 61H47', I, 3.6), cuts([32, 14, 32, 36], [32, 14, 32, 36], 1, 1.8, P), cuts([14, 27, 24, 41], [14, 27, 24, 41], 1, 1.5, P), cuts([50, 27, 40, 41], [50, 27, 40, 41], 1, 1.5, P)) },
  // A spike driven clean through a plate, which breaks.
  pierce: { ink: '#b52f78', light: '#ff9fd0', deep: '#5e1140', wood: '#7e4a55', woodDeep: '#462634', grain: '#bd8189', grows: 'staff', who: 'hero', pose: 'strike', icon: emblem(
    flat('M20 2H36V23L31 20L28 27L20 23ZM20 62H36V41L31 44L28 37L20 41Z', I),
    flat('M1 22H8V27H41V17L63 32L41 47V37H8V42H1Z', I), flat('M42 13L50 6L47 17ZM42 51L50 58L47 47Z', I),
    line('M44 32H56', P, 2.4), flat('M25 9A3 3 0 1 1 24.9 9ZM25 49A3 3 0 1 1 24.9 49Z', P)) },
  // A sand glass: sooner, and again.
  focus: { ink: '#3650b8', light: '#a9bcff', deep: '#17235c', wood: '#5a5470', woodDeep: '#302c48', grain: '#938cb0', grows: 'curl', who: 'hero', pose: 'cast', icon: emblem(
    flat('M9 1H55V10H9ZM9 54H55V63H9Z', I), flat('M13 10H51C51 22 42 27 37 32C42 37 51 42 51 54H13C13 42 22 37 27 32C22 27 13 22 13 10Z', I),
    flat('M19 14H45C44 21 37 25 32 30C27 25 20 21 19 14ZM32 35C37 40 44 43 45 50H19C20 43 27 40 32 35Z', P),
    flat('M23 20H41L32 29ZM20 50C23 44 28 43 32 42C36 43 41 44 44 50Z', I), line('M32 30V42', I, 2.4)) },
  // A tower shield, crowned like a wall.
  bulwark: { ink: '#85604c', light: '#dfbca2', deep: '#3f2a24', wood: '#6b5a58', woodDeep: '#3a3038', grain: '#a6928a', grows: 'oak', who: 'troop', pose: 'guard', icon: emblem(
    flat('M8 2H19V9H26V2H38V9H45V2H56V46C52 55 43 60 32 63C21 60 12 55 8 46Z', I),
    line('M12 19H52', P, 4), flat('M32 27A11 11 0 1 1 31.9 27Z', P), flat('M32 32A6 6 0 1 1 31.9 32Z', I)) },
  // An arrow in the middle of the ring.
  precision: { ink: '#0f766a', light: '#7fe3cc', deep: '#063b37', wood: '#8a7048', woodDeep: '#4d3d31', grain: '#c7a970', grows: 'staff', who: 'troop', pose: 'loose', icon: emblem(
    flat('M28 10A27 27 0 1 1 27.9 10Z', I), flat('M28 18A19 19 0 1 1 27.9 18Z', P), flat('M28 27A10 10 0 1 1 27.9 27Z', I),
    line('M33 32L55 10', P, 10), line('M31 34L56 9', I, 4.5),
    flat('M26 39L31 26L39 34ZM47 18L48 6L56 0L55 9L64 8L58 16Z', I)) },
};
/** What joins two arms of the tree, and anything unknown: a plain leaf. */
const graft: AttributeArt = { ink: '#1f8f8a', light: '#8fe0cd', deep: '#0f4750', wood: '#6d4f45', woodDeep: '#3a2a35', grain: '#a98568', grows: 'graft', who: 'hero', pose: 'guard', icon: emblem(flat('M6 60C4 24 22 4 60 4C62 40 42 60 14 54L40 24L10 50Z', I)) };
export const attributeArtOf = (id: string | null): AttributeArt => attributes[id ?? ''] ?? graft;
