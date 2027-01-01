import { enemyInks, plainInks, type Inks } from './draw.ts';
import { bowman } from './figures/bowman.ts';
import { gryphon } from './figures/gryphon.ts';
import { hero } from './figures/hero.ts';
import { reedWitch } from './figures/reed-witch.ts';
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
  hero: figure(hero, 0.98, [124, -6, 226], {
    ready: { lean: 17, arm: 72, cape: -14, head: -8, reach: -0.26 }, strike: { lean: -21, arm: -54, cape: 26, head: 9, reach: 0.44 }, cast: { lean: -12, arm: -36, cape: 20, head: 4, reach: 0.12 }, guard: { lean: -6, arm: 20, cape: -6 },
  }),
};

/** Any species without its own picture wears the hero's; an unknown unit stands in as a spearman. */
export const figureOf = (kind: string): FigureArt => figures[kind] ?? (kind.startsWith('species.') ? figures.hero! : figures['unit.spearman']!);
export const inksOf = (side: 'warband' | 'enemy'): Inks => (side === 'enemy' ? enemyInks : plainInks);
export const figureKinds = Object.keys(figures);

const portraits = new Map<string, string>();
/** The whole figure as an image address. */
export const pictureOf = (kind: string, side: 'warband' | 'enemy'): string => portraitOf(kind, side, [-30, -70, 580]);
/** The face of a figure as an image address, for anything that is not the 3D scene. */
export function portraitOf(kind: string, side: 'warband' | 'enemy', box = figureOf(kind).face): string {
  const key = `${side} ${kind} ${box}`;
  let url = portraits.get(key);
  if (!url) {
    const art = figureOf(kind), [x, y, size] = box;
    url = `data:image/svg+xml,${encodeURIComponent(art.draw(inksOf(side)).replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="${x} ${y} ${size} ${size}" width="${size > 300 ? 560 : 240}" height="${size > 300 ? 560 : 240}"`))}`;
    portraits.set(key, url);
  }
  return url;
}
