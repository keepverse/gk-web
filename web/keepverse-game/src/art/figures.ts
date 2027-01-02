import { enemyInks, plainInks, rimmed, type Inks } from './draw.ts';
import { ashHart } from './figures/ash-hart.ts';
import { ashling } from './figures/ashling.ts';
import { bowman } from './figures/bowman.ts';
import { brambleBoar, mail, saddle } from './figures/bramble-boar.ts';
import { cleric } from './figures/cleric.ts';
import { fenner } from './figures/fenner.ts';
import { barding, caparison, gryphon } from './figures/gryphon.ts';
import { lancer } from './figures/lancer.ts';
import { korrin } from './figures/korrin.ts';
import { bard, mightyDragon, surcoat } from './figures/mighty-dragon.ts';
import { quarryWyrm } from './figures/quarry-wyrm.ts';
import { reedWitch } from './figures/reed-witch.ts';
import { cuirass, seraph } from './figures/seraph.ts';
import { spearman } from './figures/spearman.ts';
import { swordsman } from './figures/swordsman.ts';
import { heldOf, type Held } from './items.ts';

/** Degrees per part. `lean` turns the whole upper body; `reach` slides the figure forward, in hex widths. */
export type Pose = Readonly<Record<string, number>>;
export type PoseName = 'rest' | 'ready' | 'strike' | 'aim' | 'loose' | 'cast' | 'guard' | 'breathe' | 'rear' | 'beat';

export interface FigureArt {
  draw: (inks: Inks) => string;
  /** 1 is hero size. */
  size: number;
  /** Height above the page while idle, for things that fly. */
  hover: number;
  poses: Readonly<Partial<Record<PoseName, Pose>>>;
  /** Square of the drawing that holds the face: x, y, size. */
  face: readonly [number, number, number];
  /** Parts that sway while idle, in degrees. Names it has not got are ignored. */
  sway: Pose;
  /** The same figure with empty hands, for a clear face. */
  bare?: (inks: Inks) => string;
  wears: Wears;
  /** What of it has to fit into a place, at size 1 and in world units from its middle and from the ground. What is beyond, like
   *  the wings of a dragon, may hang over its neighbours. Without it all of it has to fit. */
  stands?: { readonly left: number; readonly right: number; readonly top: number };
  /** How many times as high as anybody else it may stand. */
  grand: number;
  /** Parts that can let through whoever stands behind them. */
  veils: readonly string[];
  /** Square of the drawing that holds all of it, when that is more than usual. */
  whole?: readonly [number, number, number];
}
/** Where a worn thing is on a body: x, y, size, and its place in the stack of cards. */
export type Place = readonly [x: number, y: number, size: number, z: number];
/** What sits elsewhere than on a plain body, and clothes for one whose own body shows none. */
export interface Wears { pot?: Place; lens?: Place; drum?: Place; banner?: Place; pack?: Place; /** Null for a body without shoulders to put steel on. */ pauldron?: null; coat?: (c: Inks) => string; plate?: (c: Inks) => string }

const sway: Pose = { cape: 3.5, head: 1.5, arm: 2, tail: 9, shield: 1.2, quiver: 1, lean: 1 };
const figure = (draw: FigureArt['draw'], size: number, face: FigureArt['face'], poses: FigureArt['poses'], more: Partial<FigureArt> = {}): FigureArt => ({ draw, size, face, hover: 0, sway, wears: {}, grand: 1, veils: [], ...more, poses: { rest: {}, ...poses } });

/** How a hero fights with each kind of weapon, whoever it is. */
const fights: Record<Held['way'], FigureArt['poses']> = {
  axe: { ready: { lean: 14, arm: 64, head: -7, tail: -10, cape: -12, reach: -0.24 }, strike: { lean: -19, arm: -38, head: 8, tail: 16, cape: 22, reach: 0.42 }, cast: { lean: -10, arm: -34, head: 4, tail: 10, cape: 16, reach: 0.1 }, guard: { lean: -6, arm: 18, tail: 6, cape: -5 } },
  bow: { ready: { lean: 9, bow: 18, draw: 8, tail: -8, cape: -8 }, aim: { lean: 7, bow: 10, draw: 10, head: 4, tail: -6, cape: -6 }, loose: { lean: 2, bow: 3, draw: 15, head: 2, tail: 12, cape: 14, reach: -0.07 }, strike: { lean: -15, bow: -20, draw: 20, tail: 14, cape: 18, reach: 0.34 }, cast: { lean: -8, bow: 24, draw: 20, tail: 10, cape: 14, reach: 0.08 }, guard: { lean: -5, bow: -8, tail: 6 } },
  staff: { ready: { lean: 12, arm: 38, head: -6, tail: -8, cape: -10, reach: -0.16 }, aim: { lean: 10, arm: 30, head: -5, tail: -8, cape: -8, reach: -0.12 }, loose: { lean: -13, arm: -36, head: 6, tail: 12, cape: 18, reach: 0.16 }, strike: { lean: -18, arm: -40, head: 8, tail: 14, cape: 22, reach: 0.38 }, cast: { lean: -11, arm: -30, head: 5, tail: 12, cape: 20, reach: 0.1 }, guard: { lean: -5, arm: 16, tail: 5, cape: -5 } },
};

/** It strikes from above, over the shield, and its heavy arm starts high. */
const overhead: People['fights'] = {
  axe: { ready: { lean: 8, arm: 18, shield: 6, reach: -0.14 }, strike: { lean: -18, arm: -124, shield: 20, head: 8, reach: 0.36 }, cast: { lean: -9, arm: -66, shield: 8, head: 4, reach: 0.08 }, guard: { lean: -6, arm: 6, shield: -4, reach: 0.05 } },
  staff: { ready: { lean: 7, arm: 12, shield: 5, reach: -0.1 }, aim: { lean: 6, arm: 10, shield: 4, reach: -0.08 }, loose: { lean: -12, arm: -98, shield: 12, head: 5, reach: 0.14 }, strike: { lean: -17, arm: -114, shield: 18, head: 7, reach: 0.34 }, cast: { lean: -9, arm: -64, shield: 8, head: 4, reach: 0.08 }, guard: { lean: -5, arm: 5, shield: -4 } },
};
/** The beak stays clear of what the talon swings, and the wings do half of the work. */
const winged: People['fights'] = {
  axe: { ready: { lean: 15, arm: 34, wing: -24, wing2: -18, head: 6, reach: -0.24 }, strike: { lean: -18, arm: -44, wing: 44, wing2: 32, head: -12, reach: 0.44 }, cast: { lean: -9, arm: -30, wing: 30, wing2: 22, head: -5, reach: 0.1 }, guard: { lean: -4, arm: 10, wing: -14, wing2: -10 } },
  bow: { ready: { lean: 8, bow: 8, draw: 5, wing: -14, wing2: -10 }, aim: { lean: 6, bow: 4, draw: 7, wing: -12, wing2: -8, head: 3 }, loose: { lean: 1, bow: 0, draw: 14, wing: 16, wing2: 12, head: 2, reach: -0.08 }, strike: { lean: -16, bow: -14, draw: 8, wing: 42, wing2: 30, head: -12, reach: 0.38 }, cast: { lean: -7, bow: 10, draw: 9, wing: 26, wing2: 18, reach: 0.08 }, guard: { lean: -4, bow: -5, wing: -12, wing2: -8 } },
  staff: { ready: { lean: 12, arm: 24, wing: -20, wing2: -14, head: 5, reach: -0.16 }, aim: { lean: 9, arm: 20, wing: -18, wing2: -12, head: 4, reach: -0.12 }, loose: { lean: -12, arm: -34, wing: 32, wing2: 24, head: -6, reach: 0.16 }, strike: { lean: -17, arm: -40, wing: 42, wing2: 30, head: -11, reach: 0.4 }, cast: { lean: -9, arm: -28, wing: 30, wing2: 22, head: -4, reach: 0.1 }, guard: { lean: -4, arm: 9, wing: -12, wing2: -8 } },
};
/** The horse hardly leans; it is the rider who bends and the reach that carries the blow. */
const mounted: People['fights'] = {
  axe: { ready: { lean: 9, arm: 30, head: 10, tail: 14, reach: -0.3 }, strike: { lean: -7, arm: -72, head: -12, rider: -8, tail: -30, reach: 0.5 }, cast: { lean: -4, arm: -46, head: -6, rider: -5, tail: -12, reach: 0.1 }, guard: { lean: 4, head: 6, arm: -6 } },
  bow: { ready: { lean: 7, bow: 4, draw: 3, head: 8, tail: 10 }, aim: { lean: 5, bow: 0, draw: 4, head: 5, tail: 8 }, loose: { lean: 0, bow: -6, draw: 9, head: 2, tail: -12, reach: -0.07 }, strike: { lean: -7, bow: -34, draw: -6, head: -12, rider: -6, tail: -30, reach: 0.46 }, cast: { lean: -4, bow: 4, draw: 6, head: -5, tail: -12, reach: 0.08 }, guard: { lean: 4, bow: -8, head: 6 } },
  staff: { ready: { lean: 8, arm: 24, head: 9, tail: 12, reach: -0.24 }, aim: { lean: 6, arm: 18, head: 7, tail: 10, reach: -0.14 }, loose: { lean: -5, arm: -60, head: -8, rider: -5, tail: -20, reach: 0.18 }, strike: { lean: -7, arm: -68, head: -12, rider: -7, tail: -28, reach: 0.46 }, cast: { lean: -4, arm: -44, head: -6, rider: -4, tail: -12, reach: 0.1 }, guard: { lean: 4, head: 6, arm: -5 } },
};
/** All of it goes down and then forward; what the brambles hold comes over the top. */
const tusked: People['fights'] = {
  axe: { ready: { lean: 9, head: 18, tusk: 18, arm: 26, cape: -9, tail: 16, reach: -0.3 }, strike: { lean: -7, head: -12, tusk: -13, arm: -66, cape: 16, tail: -22, reach: 0.5 }, cast: { lean: -4, head: -7, tusk: -7, arm: -40, cape: 10, tail: -10, reach: 0.1 }, guard: { lean: 3, head: 10, tusk: 10, arm: 8, cape: -4 } },
  bow: { ready: { lean: 7, head: 14, tusk: 14, bow: 4, draw: 4, cape: -6, tail: 10 }, aim: { lean: 6, head: 12, tusk: 12, bow: 2, draw: 5, cape: -6, tail: 8 }, loose: { lean: 0, head: 4, tusk: 4, bow: -4, draw: 9, cape: 8, tail: -12, reach: -0.08 }, strike: { lean: -7, head: -13, tusk: -14, bow: -14, draw: -4, cape: 14, tail: -22, reach: 0.48 }, cast: { lean: -4, head: -6, tusk: -6, bow: 4, draw: 6, cape: 9, tail: -10, reach: 0.08 }, guard: { lean: 3, head: 10, tusk: 10, bow: -4, cape: -4 } },
  staff: { ready: { lean: 8, head: 16, tusk: 16, arm: 22, cape: -8, tail: 14, reach: -0.24 }, aim: { lean: 7, head: 14, tusk: 14, arm: 18, cape: -7, tail: 10, reach: -0.14 }, loose: { lean: -5, head: -8, tusk: -8, arm: -50, cape: 12, tail: -16, reach: 0.16 }, strike: { lean: -7, head: -12, tusk: -13, arm: -62, cape: 15, tail: -22, reach: 0.48 }, cast: { lean: -4, head: -7, tusk: -7, arm: -38, cape: 10, tail: -10, reach: 0.1 }, guard: { lean: 3, head: 10, tusk: 10, arm: 7, cape: -4 } },
};
/** The antlers go back, and then down and through; the fire in its tracks leaps after it. */
const antlered: FigureArt['poses'] = { ready: { lean: 9, head: 16, cape: -9, tail: 14, reach: -0.3 }, aim: { lean: 5, head: 8, cape: -6, tail: 8, reach: -0.1 }, loose: { lean: -4, head: -10, cape: 9, tail: -12, reach: 0.14 }, strike: { lean: -8, head: -38, cape: 16, tail: -20, reach: 0.5 }, cast: { lean: -4, head: -14, cape: 10, tail: -10, reach: 0.1 }, guard: { lean: 3, head: 9, cape: -4 } };
/** The whole neck goes back, and then over and down like something falling off a hill. */
const quarried: FigureArt['poses'] = { ready: { lean: 13, head: 14, jaw: 2, tail: -6, reach: -0.18 }, aim: { lean: 8, head: 8, jaw: 4, tail: -4, reach: -0.08 }, loose: { lean: -8, head: -6, jaw: -16, tail: 6, reach: 0.12 }, strike: { lean: -17, head: -12, jaw: -28, tail: 12, reach: 0.42 }, cast: { lean: -14, head: 10, jaw: -8, tail: 10, reach: 0.06 }, guard: { lean: 5, head: 10, jaw: 10 } };
/** It hardly moves from its place: the neck goes out, and the wings say how much is behind it. */
const draconic: People['fights'] = {
  axe: { ready: { lean: 7, head: 12, jaw: 12, arm: 26, wing: -18, wing2: 18, tail: -6, reach: -0.12 }, strike: { lean: -11, head: -14, jaw: -21, arm: -52, wing: 28, wing2: -24, tail: 12, reach: 0.34 }, cast: { lean: -5, head: -6, jaw: -12, arm: -34, wing: -12, wing2: 12, reach: 0.06 }, guard: { lean: 4, head: 8, jaw: 8, wing: 20, wing2: -18 } },
  bow: { ready: { lean: 5, head: 6, jaw: 6, bow: 6, draw: 4, wing: -14, wing2: 14 }, aim: { lean: 4, head: 4, jaw: 4, bow: 2, draw: 6, wing: -12, wing2: 12 }, loose: { lean: 0, head: 0, jaw: -5, bow: -3, draw: 13, wing: 14, wing2: -12, reach: -0.05 }, strike: { lean: -11, head: -14, jaw: -21, bow: -16, draw: -4, wing: 28, wing2: -24, reach: 0.32 }, cast: { lean: -5, head: -6, jaw: -12, bow: 4, draw: 6, wing: -12, wing2: 12 }, guard: { lean: 4, head: 8, jaw: 8, bow: -4, wing: 20, wing2: -18 } },
  staff: { ready: { lean: 6, head: 10, jaw: 10, arm: 18, wing: -16, wing2: 16, tail: -6, reach: -0.1 }, aim: { lean: 5, head: 6, jaw: 6, arm: 16, wing: -14, wing2: 14 }, loose: { lean: -7, head: -8, jaw: -15, arm: -36, wing: 18, wing2: -16, reach: 0.1 }, strike: { lean: -11, head: -14, jaw: -21, arm: -50, wing: 28, wing2: -24, tail: 12, reach: 0.34 }, cast: { lean: -5, head: -6, jaw: -12, arm: -30, wing: -12, wing2: 12, reach: 0.06 }, guard: { lean: 4, head: 8, jaw: 8, arm: 6, wing: 20, wing2: -18 } },
};
/** What only a dragon does: fire out of the throat, and both wings down at once. */
const dragonly: FigureArt['poses'] = { breathe: { lean: -9, head: -20, jaw: -30, wing: -30, wing2: 30, tail: 10, reach: 0.1 }, rear: { lean: 9, head: 8, jaw: 8, wing: -46, wing2: 46, reach: -0.05 }, beat: { lean: -7, head: 6, jaw: -1, wing: 50, wing2: -46, tail: 14, reach: 0.04 } };
/** The skin of a wing goes where its bones go. */
const skinned = (poses: FigureArt['poses']): FigureArt['poses'] => Object.fromEntries(Object.entries(poses).map(([name, p]) => [name, { ...p, wingskin: p.wing ?? 0, wingskin2: p.wing2 ?? 0 }]));
/** One body for each people. `draw` takes the weapon in hand, `null` for empty hands, and nothing at all for the weapon a
 *  people is born with. `own` is how it fights with that; one that has none fights with its fists. */
interface People { draw: (weapon?: Held | null) => FigureArt['draw']; /** As a hero. */ size: number; face: FigureArt['face']; sway: Pose; hover?: number; own?: { size: number; poses: FigureArt['poses']; sway?: Pose }; wears?: Wears; /** Where it fights otherwise than most. */ fights?: Partial<Record<Held['way'], FigureArt['poses']>>; /** How much of a lean its skirts allow, 0 to 1. */ leans?: number; stands?: FigureArt['stands']; grand?: number; whole?: FigureArt['whole']; veils?: readonly string[]; /** What it does besides, with any weapon. */ also?: FigureArt['poses'] }
const peoples: Record<string, People> = {
  'species.korrin': { draw: w => korrin(w ?? null), size: 1.06, face: [148, 72, 220], wears: { pack: [112, 322, 1, -3.2] }, sway: { crag: 0.7, head: 1, arm: 1.3, arm2: 1, lean: 0.7 } },
  'species.ashling': { draw: w => ashling(w ?? null), size: 0.94, face: [92, -22, 236], sway: { cape: 4.5, hair: 3.4, head: 1.4, arm: 1.8, arm2: 1.5, lean: 1.3 } },
  'species.fenner': { draw: w => fenner(w ?? null), size: 1, face: [112, 46, 256], wears: { pack: [132, 322, 0.88, -3.2] }, sway: { tail: 5, gill: 4, head: 2, arm: 2, arm2: 2, lean: 1.2 } },
  'species.spearman': { draw: spearman, size: 0.98, face: [96, 46, 220], sway: { ...sway, slung: 1.4, arm2: 1.5 }, wears: { pot: [182, 338, 0.72, 0.6], lens: [164, 386, 0.8, 0.8], drum: [66, 300, 0.96, -2.6] }, own: { size: 0.8, poses: {
    ready: { lean: 9, arm: 22, shield: 8, head: -6, reach: -0.16 }, strike: { lean: -16, arm: -66, shield: 14, head: 10, reach: 0.34 }, guard: { lean: -8, shield: -6 },
  } } },
  'species.bowman': { draw: bowman, size: 0.98, face: [92, 36, 230], sway: { ...sway, arm2: 1.5 }, wears: { pot: [180, 322, 0.72, 0.6] }, own: { size: 0.8, poses: {
    aim: { lean: 7, bow: 10, draw: 9, head: 4 }, loose: { lean: 2, bow: 4, draw: 34, head: 2, reach: -0.06 }, ready: { lean: 8, bow: 20 }, strike: { lean: -14, bow: -28, reach: 0.3 },
  } } },
  'species.gryphon': { draw: gryphon, size: 0.98, face: [246, 74, 216], hover: 0.34, sway: { wing: 15, wing2: 13, tail: 10, head: 2.5, lean: 2, legs: 4, arm: 2.4, bow: 1.6, draw: 1.6 }, wears: { pack: [126, 318, 0.96, -3.4], pot: [150, 316, 0.8, 0.6], lens: [214, 314, 0.9, 0.8], drum: [212, 322, 0.84, 0.8], banner: [64, 240, 0.9, -1.9], coat: caparison, plate: barding }, fights: winged, own: { size: 0.92, poses: {
    ready: { lean: 16, wing: -24, wing2: -18, head: 8, reach: -0.24 }, strike: { lean: -20, wing: 46, wing2: 34, head: -16, reach: 0.5 },
  } } },
  'species.bramble-boar': { draw: brambleBoar, size: 1, face: [268, 128, 280], sway: { cape: 2.6, tail: 12, head: 1.6, tusk: 1.6, lean: 0.6, arm: 1.6, bow: 1.2, draw: 1.2 },
    wears: { pack: [112, 306, 0.94, -4.2], pot: [134, 336, 0.78, 1.25], lens: [266, 314, 0.95, 1.3], drum: [226, 322, 0.84, 1.3], banner: [104, 262, 0.94, -3.4], pauldron: null, coat: saddle, plate: mail }, fights: tusked, own: { size: 0.98, sway: { cape: 2.6, tail: 12, head: 1.6, lean: 0.6 }, poses: {
      // Low and back on its haunches, then everything forward at once.
      ready: { lean: 9, head: 20, arm: 20, cape: -9, tail: 16, reach: -0.3 }, strike: { lean: -7, head: -14, arm: -16, cape: 16, tail: -22, reach: 0.52 }, guard: { lean: 3, head: 10, cape: -4 },
    } } },
  'species.ash-hart': { draw: ashHart, size: 1, face: [282, 24, 236], sway: { cape: 3.4, tail: 12, head: 1.8, lean: 0.6 }, fights: { axe: antlered, bow: antlered, staff: antlered },
    wears: { pack: [126, 302, 0.9, -1.8], pot: [150, 330, 0.76, 1.25], lens: [236, 330, 0.9, 1.3], drum: [196, 322, 0.8, 1.3], banner: [110, 256, 0.9, -1.9], pauldron: null, coat: caparison, plate: barding }, own: { size: 0.98, poses: antlered } },
  'species.quarry-wyrm': { draw: quarryWyrm, size: 1, face: [318, 14, 244], grand: 1.5, stands: { left: -0.72, right: 0.78, top: 2.3 }, whole: [-20, -110, 630], sway: { head: 1.6, jaw: 2.4, tail: 1.4, lean: 0.5 }, fights: { axe: quarried, bow: quarried, staff: quarried },
    wears: { pack: [176, 250, 0.9, -0.9], pot: [300, 226, 0.8, 1.3], lens: [330, 300, 0.95, 1.3], drum: [226, 330, 0.9, 1.3], banner: [210, 200, 1, -0.9], pauldron: null, coat: surcoat, plate: bard }, own: { size: 1, poses: quarried } },
  'species.swordsman': { draw: swordsman, size: 1, face: [84, 36, 236], sway: { ...sway, slung: 1 }, wears: { pot: [166, 262, 0.8, 0.6], lens: [160, 342, 0.92, 0.8] }, fights: overhead, own: { size: 0.84, poses: {
    ready: { lean: 8, arm: 20, shield: 6, reach: -0.12 }, strike: { lean: -18, arm: -128, shield: 20, head: 8, reach: 0.36 }, guard: { lean: -6, shield: -4, reach: 0.05 },
  } } },
  'species.lancer': { draw: lancer, size: 1, face: [126, 0, 200], sway: { tail: 9, head: 2.5, rider: 1.2, arm: 1.6, lean: 0.6, bow: 1, draw: 1 }, wears: { pack: [104, 300, 0.94, -3.4], pot: [180, 330, 0.76, 0.6], lens: [112, 334, 0.95, 0.8], drum: [108, 344, 0.8, 0.8], banner: [104, 268, 1, -2.8] }, fights: mounted, own: { size: 0.94, poses: {
    ready: { lean: 9, arm: 16, head: 10, tail: 14, reach: -0.3 }, strike: { lean: -7, arm: -58, head: -12, rider: -8, tail: -30, reach: 0.5 }, guard: { lean: 4, head: 6, arm: -8 },
  } } },
  'species.reed-witch': { draw: reedWitch, size: 1, face: [84, -30, 260], sway, wears: { pack: [140, 336, 0.9, -3.2], pot: [202, 396, 0.8, 0.6], lens: [156, 336, 0.95, 0.8] }, leans: 0.7, own: { size: 0.86, poses: { ready: { lean: 8, arm: 16 }, cast: { lean: -9, arm: -22, head: 6, reach: 0.08 }, strike: { lean: -12, arm: -32, reach: 0.2 } } } },
  'species.cleric': { draw: cleric, size: 1, face: [110, 14, 210], sway: { tail: 11, arm: 2, head: 1.5, lean: 1 }, wears: { pack: [138, 340, 0.9, -3.2], pot: [206, 372, 0.8, 0.6], lens: [248, 408, 1, 0.8], banner: [116, 334, 1, -2.8] }, leans: 0.6, own: { size: 0.84, poses: {
    ready: { lean: 5, arm: 10, head: 6 }, cast: { lean: -5, arm: -16, tail: 26, head: -6, reach: 0.06 }, strike: { lean: -12, arm: -34, tail: -20, reach: 0.22 }, guard: { lean: -3, arm: -8 },
  } } },
  'species.mighty-dragon': { draw: mightyDragon, size: 1, face: [262, -96, 236], grand: 1.5, stands: { left: -0.7, right: 0.78, top: 2.46 }, whole: [-266, -262, 1000], veils: ['wingskin', 'wingskin2'], sway: { wing: 2.4, wing2: -2.4, wingskin: 2.4, wingskin2: -2.4, tail: 3.5, head: 1.4, jaw: 1.4, arm: 1.6, lean: 0.6, bow: 1, draw: 1 }, fights: draconic, also: dragonly,
    wears: { pack: [120, 300, 0.8, -0.9], pot: [300, 226, 0.8, 1.3], lens: [300, 400, 1, 0.8], drum: [118, 322, 0.95, 1.2], banner: [150, 250, 1.1, -0.8], coat: surcoat, plate: bard }, own: { size: 1, poses: {
      ready: { lean: 8, head: 16, jaw: 16, arm: 18, wing: -20, wing2: 20, tail: -8, reach: -0.14 }, strike: { lean: -12, head: -22, jaw: -30, arm: -44, wing: 30, wing2: -26, tail: 14, reach: 0.36 }, cast: { lean: -5, head: -6, jaw: -12, wing: -14, wing2: 14 }, guard: { lean: 4, head: 8, jaw: 8, wing: 20, wing2: -18 },
    } } },
  'species.seraph': { draw: seraph, size: 1, face: [130, 8, 200], hover: 0.3, sway: { wing: 3.5, wing2: 2.4, cape: 2.5, head: 1, arm: 2, lean: 1 }, wears: { pack: [146, 346, 0.88, -3.4], pot: [226, 358, 0.84, 1.4], lens: [272, 356, 0.95, 1.5], drum: [140, 392, 0.86, -1], banner: [128, 250, 1, -2.5], coat: c => cuirass(c.cloth, c.deep, c), plate: c => cuirass(c.metal, c.metalDeep, c) }, own: { size: 0.94, poses: {
    ready: { lean: 7, arm: 34, wing: -10, wing2: -7, cape: 6, reach: -0.14 }, strike: { lean: -13, arm: -74, wing: 16, wing2: 11, cape: -14, head: 6, reach: 0.42 }, cast: { lean: -4, arm: 22, wing: 12, wing2: 10, head: -4 }, guard: { arm: 10, wing: -8 },
  } } },
};
/** A kind with a weapon in hand, by the id of the weapon's picture, for every function here. Without a weapon it holds what
 *  it was born with, and nothing if that is nothing. A kind alone is nobody in particular: one body of a stack. */
export const armed = (kind: string, weapon?: string | null): string => `${kind}+${weapon ?? ''}`;
const made = new Map<string, FigureArt>();
/** The figure of a kind, armed or not. A kind without one is a mistake in the content or here, so it is said aloud. */
export function figureOf(kind: string): FigureArt {
  let art = made.get(kind);
  if (!art) {
    const [who = '', weapon] = kind.split('+'), p = peoples[who];
    if (!p) throw new Error(`There is no figure for '${kind}'.`);
    const held = heldOf(weapon ?? ''), { own, hover = 0, wears = {} } = p, size = weapon === undefined && own ? own.size : p.size, more = { hover, sway: p.sway, wears, grand: p.grand ?? 1, ...(p.stands ? { stands: p.stands } : {}), ...(p.whole ? { whole: p.whole } : {}), ...(p.veils ? { veils: p.veils } : {}) }, full = p.veils ? skinned : (poses: FigureArt['poses']) => poses;
    const way = held?.way ?? 'axe', poses = Object.fromEntries(Object.entries({ ...fights[way], ...p.fights?.[way], ...p.also }).map(([name, pose]) => [name, p.leans ? { ...pose, lean: (pose.lean ?? 0) * p.leans } : pose]));
    art = held || !own ? figure(p.draw(held), size, p.face, full(poses), { ...more, bare: p.draw(null) }) : figure(p.draw(), size, p.face, full({ ...own.poses, ...p.also }), { ...more, sway: own.sway ?? p.sway });
    made.set(kind, art);
  }
  return art;
}
export const inksOf = (side: 'warband' | 'enemy'): Inks => (side === 'enemy' ? enemyInks : plainInks);

const portraits = new Map<string, string>();
/** The whole figure as an image address. */
export const pictureOf = (kind: string, side: 'warband' | 'enemy'): string => portraitOf(kind, side, figureOf(kind).whole ?? [-30, -70, 580]);
/** A square out of a drawing, cut out with a rim, as an image address. */
export function framed(drawing: string, [x, y, size]: readonly [number, number, number], rim: 'paper' | 'gold' | null = 'paper'): string {
  const wide = size > 300 ? 560 : 240, seen = drawing.replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="${x} ${y} ${size} ${size}" width="${wide}" height="${wide}"`);
  return `data:image/svg+xml,${encodeURIComponent(rim ? rimmed(seen, rim === 'gold' ? '#ffe08a' : '#fdf5e3', size > 300 ? 8 : 4, rim === 'gold' ? '#ffbe50' : undefined) : seen)}`;
}
/** The face of a figure as an image address, for anything that is not the 3D scene. */
export function portraitOf(kind: string, side: 'warband' | 'enemy', box = figureOf(kind).face, rim: 'paper' | 'gold' | null = 'paper'): string {
  const key = `${side} ${kind} ${box} ${rim}`;
  let url = portraits.get(key);
  if (!url) {
    const art = figureOf(kind);
    url = framed((box === art.face && art.bare ? art.bare : art.draw)(inksOf(side)), box, rim);
    portraits.set(key, url);
  }
  return url;
}
