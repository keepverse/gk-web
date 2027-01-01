import { enemyInks, picture, plainInks, type Inks } from './draw.ts';
import { ashling } from './figures/ashling.ts';
import { bowman } from './figures/bowman.ts';
import { cleric } from './figures/cleric.ts';
import { fenner } from './figures/fenner.ts';
import { gryphon } from './figures/gryphon.ts';
import { held, type Held } from './figures/held.ts';
import { hero } from './figures/hero.ts';
import { lancer } from './figures/lancer.ts';
import { korrin } from './figures/korrin.ts';
import { reedWitch } from './figures/reed-witch.ts';
import { seraph } from './figures/seraph.ts';
import { spearman } from './figures/spearman.ts';
import { swordsman } from './figures/swordsman.ts';

/** Degrees per part. `lean` turns the whole upper body; `reach` slides the figure forward, in hex widths. */
export type Pose = Readonly<Record<string, number>>;
export type PoseName = 'rest' | 'ready' | 'strike' | 'aim' | 'loose' | 'cast' | 'guard';

/** How a weapon is held. Figures that hold only one thing ignore it. */
export type Grip = 'axe' | 'bow' | 'staff';

export interface FigureArt {
  draw: (inks: Inks, grip?: Grip) => string;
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
}

const sway: Pose = { cape: 3.5, head: 1.5, arm: 2, tail: 9, shield: 1.2, quiver: 1, lean: 1 };
const figure = (draw: FigureArt['draw'], size: number, face: FigureArt['face'], poses: FigureArt['poses'], more: Partial<FigureArt> = {}): FigureArt => ({ draw, size, face, hover: 0, sway, ...more, poses: { rest: {}, ...poses } });

/** One entry per content id. A new unit is a picture file and a line here. */
const figures: Record<string, FigureArt> = {
  'unit.spearman': figure(spearman, 0.8, [96, 46, 220], {
    ready: { lean: 9, arm: 22, shield: 8, head: -6, reach: -0.16 }, strike: { lean: -16, arm: -66, shield: 14, head: 10, reach: 0.34 }, guard: { lean: -8, shield: -6 },
  }),
  'unit.bowman': figure(bowman, 0.8, [92, 36, 230], {
    aim: { lean: 7, bow: 10, draw: 9, head: 4 }, loose: { lean: 2, bow: 4, draw: 34, head: 2, reach: -0.06 }, ready: { lean: 8, bow: 20 }, strike: { lean: -14, bow: -28, reach: 0.3 },
  }),
  'unit.swordsman': figure(swordsman, 0.84, [84, 36, 236], {
    ready: { lean: 8, arm: 20, shield: 6, reach: -0.12 }, strike: { lean: -18, arm: -128, shield: 20, head: 8, reach: 0.36 }, guard: { lean: -6, shield: -4, reach: 0.05 },
  }),
  'unit.gryphon': figure(gryphon, 0.92, [246, 74, 216], {
    ready: { lean: 16, wing: -24, wing2: -18, head: 8, reach: -0.24 }, strike: { lean: -20, wing: 46, wing2: 34, head: -16, reach: 0.5 },
  }, { hover: 0.34, sway: { wing: 15, wing2: 13, tail: 10, head: 2.5, lean: 2, legs: 4 } }),
  'unit.reed-witch': figure(reedWitch, 0.86, [84, -30, 260], { ready: { lean: 8, arm: 16 }, cast: { lean: -9, arm: -22, head: 6, reach: 0.08 }, strike: { lean: -12, arm: -32, reach: 0.2 } }),
  'unit.lancer': figure(lancer, 0.94, [126, 0, 200], {
    ready: { lean: 9, arm: 16, head: 10, tail: 14, reach: -0.3 }, strike: { lean: -7, arm: -58, head: -12, rider: -8, tail: -30, reach: 0.5 }, guard: { lean: 4, head: 6, arm: -8 },
  }, { sway: { tail: 9, head: 2.5, rider: 1.2, arm: 1.6, lean: 0.6 } }),
  'unit.cleric': figure(cleric, 0.84, [110, 14, 210], {
    ready: { lean: 5, arm: 10, head: 6 }, cast: { lean: -5, arm: -16, tail: 26, head: -6, reach: 0.06 }, strike: { lean: -12, arm: -34, tail: -20, reach: 0.22 }, guard: { lean: -3, arm: -8 },
  }, { sway: { tail: 11, arm: 2, head: 1.5, lean: 1 } }),
  'unit.seraph': figure(seraph, 0.94, [130, 8, 200], {
    ready: { lean: 7, arm: 34, wing: -10, wing2: -7, cape: 6, reach: -0.14 }, strike: { lean: -13, arm: -74, wing: 16, wing2: 11, cape: -14, head: 6, reach: 0.42 }, cast: { lean: -4, arm: 22, wing: 12, wing2: 10, head: -4 }, guard: { arm: 10, wing: -8 },
  }, { hover: 0.3, sway: { wing: 3.5, wing2: 2.4, cape: 2.5, head: 1, arm: 2, lean: 1 } }),
  hero: figure(hero, 0.98, [124, -6, 226], {
    ready: { lean: 17, arm: 72, cape: -14, head: -8, reach: -0.26 }, strike: { lean: -21, arm: -54, cape: 26, head: 9, reach: 0.44 }, cast: { lean: -12, arm: -36, cape: 20, head: 4, reach: 0.12 }, guard: { lean: -6, arm: 20, cape: -6 },
  }),
};

// ---- heroes: one body per species, one way to fight per weapon.
type Draw = (weapon: Held) => FigureArt['draw'];
const holds: Record<string, Exclude<Held, null>> = { 'base.hook-axe': 'axe', 'base.long-bow': 'bow', 'base.ember-staff': 'staff' };
const fights: Record<Exclude<Held, null>, FigureArt['poses']> = {
  axe: { ready: { lean: 14, arm: 64, head: -7, tail: -10, cape: -12, reach: -0.24 }, strike: { lean: -19, arm: -38, head: 8, tail: 16, cape: 22, reach: 0.42 }, cast: { lean: -10, arm: -34, head: 4, tail: 10, cape: 16, reach: 0.1 }, guard: { lean: -6, arm: 18, tail: 6, cape: -5 } },
  bow: { ready: { lean: 9, bow: 18, draw: 8, tail: -8, cape: -8 }, aim: { lean: 7, bow: 10, draw: 10, head: 4, tail: -6, cape: -6 }, loose: { lean: 2, bow: 3, draw: 15, head: 2, tail: 12, cape: 14, reach: -0.07 }, strike: { lean: -15, bow: -20, draw: 20, tail: 14, cape: 18, reach: 0.34 }, cast: { lean: -8, bow: 24, draw: 20, tail: 10, cape: 14, reach: 0.08 }, guard: { lean: -5, bow: -8, tail: 6 } },
  staff: { ready: { lean: 12, arm: 38, head: -6, tail: -8, cape: -10, reach: -0.16 }, aim: { lean: 10, arm: 30, head: -5, tail: -8, cape: -8, reach: -0.12 }, loose: { lean: -13, arm: -36, head: 6, tail: 12, cape: 18, reach: 0.16 }, strike: { lean: -18, arm: -40, head: 8, tail: 14, cape: 22, reach: 0.38 }, cast: { lean: -11, arm: -30, head: 5, tail: 12, cape: 20, reach: 0.1 }, guard: { lean: -5, arm: 16, tail: 5, cape: -5 } },
};
const species: Record<string, { draw: Draw; size: number; face: FigureArt['face']; usual: string; sway: Pose }> = {
  'species.korrin': { draw: korrin, size: 1.06, face: [148, 72, 220], usual: 'base.hook-axe', sway: { crag: 0.7, head: 1, arm: 1.3, arm2: 1, lean: 0.7 } },
  'species.ashling': { draw: ashling, size: 0.94, face: [92, -22, 236], usual: 'base.ember-staff', sway: { cape: 4.5, hair: 3.4, head: 1.4, arm: 1.8, arm2: 1.5, lean: 1.3 } },
  'species.fenner': { draw: fenner, size: 1, face: [112, 46, 256], usual: 'base.long-bow', sway: { tail: 5, gill: 4, head: 2, arm: 2, arm2: 2, lean: 1.2 } },
};
/** The kind of a hero with a weapon in hand, for every function here. Without a weapon the hands are empty.
 *  A species alone holds its usual weapon. */
export const armed = (kind: string, weapon?: string): string => `${kind}+${weapon ?? ''}`;
/** A starting weapon on its own, large enough to choose by; null for an item that has no drawing of its own. */
export const weaponPictureOf = (base: string): string | null => {
  const what = holds[base];
  if (!what) return null;
  const c = plainInks, [x, y, turn, size] = ({ axe: [112, 182, 36, 0.8], bow: [132, 164, 40, 0.78], staff: [128, 166, 42, 0.76] } as const)[what];
  return picture(300, 300, held(what, c, x, y, turn, { size, reach: 150, pull: [-34, 0] }));
};
const heroes = new Map<string, FigureArt>();
function heroOf(kind: string): FigureArt | undefined {
  const [who = '', weapon] = kind.split('+'), s = species[who];
  if (!s) return undefined;
  let art = heroes.get(kind);
  if (!art) {
    const held: Held = weapon === '' ? null : (holds[weapon ?? s.usual] ?? holds[s.usual]!);
    heroes.set(kind, (art = figure(s.draw(held), s.size, s.face, fights[held ?? 'axe'], { sway: s.sway, bare: s.draw(null) })));
  }
  return art;
}

/** Any species without its own picture wears the hero's; an unknown unit stands in as a spearman. */
export const figureOf = (kind: string): FigureArt => heroOf(kind) ?? figures[kind] ?? (kind.startsWith('species.') ? figures.hero! : figures['unit.spearman']!);
export const inksOf = (side: 'warband' | 'enemy'): Inks => (side === 'enemy' ? enemyInks : plainInks);
export const figureKinds = [...Object.keys(figures), ...Object.keys(species)];

const portraits = new Map<string, string>();
/** The whole figure as an image address. */
export const pictureOf = (kind: string, side: 'warband' | 'enemy'): string => portraitOf(kind, side, [-30, -70, 580]);
/** The face of a figure as an image address, for anything that is not the 3D scene. */
export function portraitOf(kind: string, side: 'warband' | 'enemy', box = figureOf(kind).face): string {
  const key = `${side} ${kind} ${box}`;
  let url = portraits.get(key);
  if (!url) {
    const art = figureOf(kind), [x, y, size] = box;
    url = `data:image/svg+xml,${encodeURIComponent((box === art.face && art.bare ? art.bare : art.draw)(inksOf(side)).replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="${x} ${y} ${size} ${size}" width="${size > 300 ? 560 : 240}" height="${size > 300 ? 560 : 240}"`))}`;
    portraits.set(key, url);
  }
  return url;
}
