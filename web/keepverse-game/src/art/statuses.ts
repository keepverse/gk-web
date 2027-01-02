import { flat, line, picture, shape } from './draw.ts';
import { groundOf } from './grounds.ts';
import { crest } from './effects.ts';
import { bound } from './cord.ts';

type Dice = () => number;

/** What a status looks like on the one who bears it. */
export interface StatusArt {
  /** Colour laid over the figure, and how much of it for each stack. */
  dye?: readonly [string, number];
  /** Small cards at its feet, in front of it or over its head; one for each stack up to `most`. */
  card?: { draw: (dice: Dice) => string; place: 'feet' | 'front' | 'head' | /** Around its middle, as wide as it is. */ 'around'; size: number; glow: number; most: number; spin?: boolean };
  sparks?: string;
}

const drop = () => picture(120, 150, shape('M60 6C82 46 108 74 104 104C100 130 82 144 60 144C38 144 20 130 16 104C12 74 38 46 60 6Z', '#a52a48', 7), flat('M40 84C36 104 46 122 62 126C50 130 34 122 32 104C32 94 36 88 40 84Z', '#ff9db0'));
const stars = () => picture(260, 90, line('M20 52C60 14 200 14 240 52C200 84 60 84 20 52Z', '#53647a', 5), ...([[36, 42, 26], [130, 18, 22], [222, 42, 26], [128, 70, 22]] as const).map(([x, y, r]) => shape(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.283 - 1.57, d = i % 2 ? r * 0.46 : r; return `${i ? 'L' : 'M'}${Math.round(x + Math.cos(a) * d)} ${Math.round(y + Math.sin(a) * d)}`; }).join('') + 'Z', '#ffe08a', 4)));
const spark = () => picture(110, 150, shape('M66 4L18 82L50 80L34 146L96 58L62 62L84 4Z', '#a98bf5', 7, '#33206e'), flat('M66 16L34 74L60 72L46 120L84 66L56 70Z', '#f3ebff'));

/** A fan of spears, points to whoever comes. */
const points = () => picture(260, 150, ...([[46, 34, -34], [102, 14, -12], [158, 14, 12], [214, 34, 34]] as const).map(([x, y, lean]) => line(`M${130 + (x - 130) * 0.35} 146L${x} ${y + 30}`, '#1b1830', 17) + line(`M${130 + (x - 130) * 0.35} 146L${x} ${y + 30}`, '#8a5a32', 8) + `<g transform="rotate(${lean} ${x} ${y + 20})">${shape(`M${x} ${y - 12}L${x + 15} ${y + 22}L${x} ${y + 42}L${x - 15} ${y + 22}Z`, '#c3ccd2', 6)}</g>`));
const arrow = () => picture(90, 200, line('M58 20L40 190', '#1b1830', 15) + line('M58 20L40 190', '#8a5a32', 7), shape('M58 4L84 24L76 66L54 50L36 62L36 20Z', '#fbf1da', 6), flat('M58 8L60 48L76 62L82 26Z', '#d98a6a'));
const buckler = () => picture(150, 150, shape('M75 8A67 67 0 1 1 74.9 8Z', '#2f6f9a', 8), line('M75 26A49 49 0 1 1 74.9 26', '#f6e3b4', 7), shape('M75 54A21 21 0 1 1 74.9 54Z', '#e6ab2f', 6));

/** A banner that nobody holds upright any more. */
const lowered = () => picture(170, 190, line('M30 182L96 22', '#1b1830', 15) + line('M30 182L96 22', '#8a5a32', 7), shape('M92 30C116 40 132 66 128 104C126 128 136 146 128 168C112 158 104 166 92 156C98 132 82 116 84 92C84 66 80 52 92 30Z', '#6a4f86', 6), flat('M108 44C124 62 130 80 128 104C126 128 136 146 128 168C118 162 112 162 106 161C114 130 104 88 108 44Z', '#3f2c58'), shape('M88 22L98 6L108 24L98 34Z', '#e6ab2f', 5));

const statuses: Record<string, StatusArt> = {
  'status.leaderless': { card: { draw: lowered, place: 'front', size: 0.42, glow: 0.1, most: 1 }, dye: ['#5d5676', 0.34] },
  'status.set-spears': { card: { draw: points, place: 'front', size: 0.62, glow: 0.1, most: 1 } },
  'status.sealed': { card: { draw: bound, place: 'around', size: 1, glow: 0.3, most: 1 } },
  'status.pinned': { card: { draw: arrow, place: 'feet', size: 0.5, glow: 0.1, most: 1 } },
  'status.covered': { card: { draw: buckler, place: 'front', size: 0.42, glow: 0.2, most: 1 } },
  'status.burning': { card: { draw: d => groundOf('ground.ember').props[1]!.draw(d), place: 'feet', size: 0.52, glow: 0.8, most: 3 }, sparks: '#ffb04a' },
  'status.bleeding': { card: { draw: drop, place: 'front', size: 0.3, glow: 0.15, most: 1 }, dye: ['#a52a48', 0.16] },
  'status.chilled': { card: { draw: d => groundOf('ground.ice').props[1]!.draw(d), place: 'feet', size: 0.5, glow: 0.3, most: 3 }, dye: ['#6fc4ec', 0.2] },
  'status.charged': { card: { draw: spark, place: 'head', size: 0.42, glow: 1, most: 1 }, sparks: '#c9b4ff' },
  'status.staggered': { card: { draw: stars, place: 'head', size: 0.5, glow: 0.35, most: 1, spin: true }, dye: ['#8b93a8', 0.22] },
  'status.ward': { card: { draw: crest, place: 'front', size: 0.42, glow: 0.35, most: 1 } },
};
export const statusArtOf = (id: string): StatusArt => statuses[id] ?? {};
