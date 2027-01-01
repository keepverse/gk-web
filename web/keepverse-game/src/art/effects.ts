import { cuts, flat, line, picture, shape } from './draw.ts';
import { groundOf } from './grounds.ts';

type Dice = () => number;

/** How a hit of one element looks: what rises from the page, what flies off, what light it throws. */
export interface ElementArt {
  /** Card that springs up on every struck hex; null for plain blows. */
  rise: ((dice: Dice) => string) | null;
  size: number;
  /** Own light of that card. */
  glow: number;
  scraps: readonly string[];
  light: string;
  /** Sparks that float up afterwards. */
  sparks: string | null;
}

const bolt = (dice: Dice) => { const k = dice() * 30 - 15; return picture(160, 420, shape(`M${96 + k} 0L40 ${176 + k}L76 172L30 306L66 300L44 420L134 ${250 + k}L92 254L146 130L102 136L${130 + k} 0Z`, '#a98bf5', 6, '#33206e'), flat(`M${104 + k} 14L62 160L96 156L58 284L88 280L66 372L112 268L74 272L122 146L86 150Z`, '#f3ebff')); };
const fire = groundOf('ground.ember').props[0]!.draw, shards = groundOf('ground.ice').props[0]!.draw;

const elements: Record<string, ElementArt> = {
  Fire: { rise: fire, size: 1.5, glow: 1.25, scraps: ['#ea4f24', '#ff9a2e', '#ffd35c', '#2a1a22'], light: '#ff8420', sparks: '#ffb04a' },
  Frost: { rise: shards, size: 1.15, glow: 0.35, scraps: ['#bfe6f2', '#ffffff', '#359fce'], light: '#8fdcff', sparks: '#dff8ff' },
  Storm: { rise: bolt, size: 1.1, glow: 1.5, scraps: ['#a98bf5', '#f3ebff', '#33206e'], light: '#a488ff', sparks: '#e5d4ff' },
  Iron: { rise: null, size: 1, glow: 0, scraps: ['#fdf5e3', '#cfb78c', '#1b1830'], light: '#fff0cc', sparks: null },
};
export const elementArtOf = (tags: readonly string[]): ElementArt => elements[tags.find(t => t !== 'Iron' && elements[t]) ?? 'Iron']!;

/** A splash of ink, in white so that any colour can be laid over it. */
export function blot(dice: Dice): string {
  const n = 15;
  let d = '', drops = '';
  const at = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + dice() * 0.2, far = i % 2 ? 46 + dice() * 20 : 70 + dice() * dice() * 62; return [a, far] as const; });
  const xy = (a: number, r: number) => `${Math.round(150 + Math.cos(a) * r)} ${Math.round(150 + Math.sin(a) * r)}`;
  at.forEach(([a, far], i) => {
    const [b, next] = at[(i + 1) % n]!;
    if (!i) d = `M${xy(a, far)}`;
    d += `C${xy(a + 0.16, far * 0.94)} ${xy(b - 0.12, next * 0.7)} ${xy(b, next)}`;
    if (far > 96) drops += `<circle cx="${Math.round(150 + Math.cos(a) * (far + 14 + dice() * 20))}" cy="${Math.round(150 + Math.sin(a) * (far + 14 + dice() * 20))}" r="${(3 + dice() * 7).toFixed(1)}" fill="#fff"/>`;
  });
  return picture(300, 300, flat(`${d}Z`, '#fff'), drops);
}

/** The jagged star behind a blow. */
export function star(dice: Dice, fill: string, core: string): string {
  const points = (r1: number, r2: number) => Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * 6.283, r = i % 2 ? r2 : r1 * (0.72 + dice() * 0.5); return `${i ? 'L' : 'M'}${Math.round(200 + Math.cos(a) * r)} ${Math.round(200 + Math.sin(a) * r)}`; }).join('') + 'Z';
  return picture(400, 400, shape(points(170, 84), fill, 7), flat(points(116, 58), core));
}

export const puff = (dice: Dice) => picture(200, 150, shape(`M24 124C4 110 14 82 40 84C38 ${52 + dice() * 10} 76 40 90 58C104 ${20 + dice() * 12} 150 30 150 62C182 56 198 88 178 112C186 134 150 142 138 130C116 146 84 144 76 130C58 142 34 140 24 124Z`, '#f4e6c8', 4, '#a48a5e'), cuts([54, 100, 92, 92], [70, 118, 120, 110], 3, 2.6, '#bfa271'));

export const shaft = (feather: string) => picture(260, 40, line('M20 20L226 20', '#1b1830', 11), line('M20 20L226 20', '#8a5a32', 5), shape('M222 5L258 20L222 35Z', '#c3ccd2', 5), shape('M2 4L40 4L54 20L40 36L2 36L16 20Z', feather, 5));

export const crest = () => picture(240, 280, shape('M20 24C74 32 166 32 220 24C228 128 200 218 120 264C40 218 12 128 20 24Z', '#f0bb45', 7), flat('M120 32C158 32 190 30 212 32C214 128 190 208 120 252Z', '#c98d17'), shape('M120 70L138 122L190 140L138 158L120 214L102 158L50 140L102 122Z', '#fff6dc', 5));
export const spring = () => picture(200, 260, shape('M100 258C96 190 96 130 100 92C60 92 40 60 48 18C86 24 102 52 101 84C104 40 130 10 170 8C174 60 146 96 104 96C106 140 106 196 110 258Z', '#56a04e', 6), flat('M104 96C146 96 174 60 170 8C150 40 128 70 104 96Z', '#a3cf62'));
