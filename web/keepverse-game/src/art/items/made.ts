import { cuts, dot, flat, line, part, shape, type Inks } from '../draw.ts';
import type { Shown } from './worn.ts';

/** Things made by hand out of what the dead of wild creatures give, in the frame of `worn.ts`. */
const mid = [180, 180] as const;
const turned = (svg: string) => `<g transform="rotate(-21 180 180)">${svg}</g>`;

/** One tusk with its root on the beam at x; `side` is -1 above it and 1 below. All of them point where the beam does. */
const tusk = (c: Inks, x: number, side: 1 | -1, size: number): string => {
  const y = 180 + side * 20, at = (dx: number, dy: number) => `${Math.round(x + dx * size)} ${Math.round(y + side * dy * size)}`;
  return shape(`M${at(-24, -8)}C${at(-36, 44)} ${at(-6, 96)} ${at(74, 124)}C${at(42, 84)} ${at(30, 46)} ${at(28, -8)}Z`, c.paper)
    + flat(`M${at(-20, 0)}C${at(-30, 44)} ${at(0, 92)} ${at(58, 114)}C${at(20, 84)} ${at(0, 50)} ${at(0, 0)}Z`, '#d3b98a')
    + cuts([x - 15 * size, y + side * 18 * size, x + 8 * size, y + side * 14 * size], [x + 14 * size, y + side * 84 * size, x + 30 * size, y + side * 72 * size], 5, 3, c.metalDeep);
};
/** A tusk torn down its length: two points, and a gap between them. */
const split: typeof tusk = (c, x, side, size) => {
  const y = 180 + side * 20, at = (dx: number, dy: number) => `${Math.round(x + dx * size)} ${Math.round(y + side * dy * size)}`;
  return shape(`M${at(-26, -8)}C${at(-44, 40)} ${at(-34, 84)} ${at(4, 118)}L${at(-6, 88)}L${at(8, 74)}L${at(0, 54)}L${at(20, 70)}L${at(16, 88)}L${at(34, 94)}L${at(78, 122)}C${at(52, 84)} ${at(36, 46)} ${at(30, -8)}Z`, c.paper)
    + flat(`M${at(-22, 0)}C${at(-38, 40)} ${at(-30, 78)} ${at(-8, 102)}L${at(-16, 72)}L${at(-10, 50)}L${at(-6, 0)}Z`, '#d3b98a') + flat(`M${at(6, 0)}L${at(10, 46)}L${at(28, 70)}L${at(40, 88)}L${at(62, 108)}C${at(40, 76)} ${at(26, 44)} ${at(18, 0)}Z`, '#d3b98a');
};
/** Six tusks on a short beam, all leaning forward: whoever carries it starts to lower the head. */
const ram = (one: typeof tusk): Shown => c => part('back', mid, -1, line('M84 196C40 130 70 40 150 34C214 30 236 74 218 108', c.ink, 17), line('M84 196C40 130 70 40 150 34C214 30 236 74 218 108', '#8f2440', 8), turned(one(c, 92, 1, 0.84) + one(c, 164, 1, 0.96) + one(c, 236, 1, 1.06)))
  + part('tusks', mid, 0, turned(one(c, 92, -1, 0.84) + one(c, 164, -1, 0.96) + one(c, 236, -1, 1.06)))
  + part('beam', mid, 0.8, turned(
    shape('M36 152L298 148L304 212L38 208Z', c.wood) + flat('M37 182L302 180L304 212L38 208Z', '#5b3b33') + cuts([56, 164, 128, 163], [58, 198, 120, 198], 4, 3.6, c.ink) + cuts([128, 166, 276, 162], [126, 200, 280, 198], 4, 3.6, c.ink)
    // A blunt iron nose, and a cap behind.
    + shape('M290 140L322 146C348 158 348 202 322 214L292 220Z', c.metal) + flat('M291 182L340 180C340 198 332 208 322 214L292 220Z', c.metalDeep) + dot(308, 160, 5, c.ink) + dot(308, 200, 5, c.ink) + shape('M24 148L52 146L54 214L26 212Z', c.gold, 5) + dot(39, 164, 4.5, c.ink) + dot(40, 196, 4.5, c.ink)))
  + part('front', mid, 1.4, turned([92, 164, 236].map((x, i) => shape(`M${x - 22} 144L${x - 4} 144L${x + 24} 216L${x + 6} 216Z`, '#8f2440', 5) + shape(`M${x + 6} 143L${x + 24} 143L${x - 4} 217L${x - 22} 217Z`, '#b22f4d', 5) + (i === 1 ? shape(`M${x + 1} 166L${x + 14} 180L${x + 1} 194L${x - 12} 180Z`, c.gold, 4) : '')).join('')));
export const tuskRam = ram(tusk), splitRam = ram(split);

const thorn = (x: number, y: number, dx: number, dy: number, c: Inks) => { const l = Math.hypot(dx, dy), ux = (-dy / l) * 10, uy = (dx / l) * 10; return shape(`M${Math.round(x + ux)} ${Math.round(y + uy)}L${x + dx} ${y + dy}L${Math.round(x - ux)} ${Math.round(y - uy)}Z`, c.metal, 5); };
type Thorn = readonly [x: number, y: number, dx: number, dy: number];
const thorns = (c: Inks, all: readonly Thorn[]) => all.map(t => thorn(...t, c)).join('');
const both = (all: readonly Thorn[]): Thorn[] => all.flatMap(([x, y, dx, dy]): Thorn[] => [[x, y, dx, dy], [360 - x, y, -dx, dy]]);
const briar = (d: string, c: Inks) => line(d, c.ink, 18) + line(d, '#3f8a5a', 9);
interface Pelt { fur: string; shade: string; tan: string; tanned: string; seam: string; lining: string; fold: string }
/** The pelt worn with the hedge outside. */
const coatOf = ({ fur, shade, tan, tanned, seam, lining, fold }: Pelt): Shown => c => part('back', mid, -1,
  thorns(c, both([[92, 88, -30, -46], [60, 124, -46, -30], [44, 176, -46, -12], [38, 226, -44, 8]])),
  shape('M132 62C150 34 210 34 228 62L226 150L134 150Z', lining), cuts([148, 62, 146, 130], [212, 62, 214, 130], 6, 4, fold))
  + part('sleeves', mid, 0,
    shape('M134 68L94 82C62 98 44 160 30 240L44 236L50 254L62 240L74 256L82 238L112 168Z', fur), shape('M226 68L266 82C298 98 316 160 330 240L316 236L310 254L298 240L286 256L278 238L248 168Z', shade),
    cuts([92, 100, 46, 226], [112, 116, 74, 230], 4, 5, c.ink, 7), cuts([268, 100, 314, 226], [248, 116, 286, 230], 4, 5, c.ink, -7))
  + part('body', mid, 0.5,
    shape('M134 66L104 98L104 190L86 318L102 308L110 336L126 314L140 344L156 318L166 334L172 200L172 130Z', fur), shape('M226 66L256 98L256 190L274 318L258 308L250 336L234 314L220 344L204 318L194 334L188 200L188 130Z', shade),
    // It hangs open, so the tanned side shows.
    shape('M172 130L156 196L166 334L178 322L180 200Z', tan, 5), shape('M188 130L204 196L194 334L182 322L180 200Z', tanned, 5),
    cuts([112, 210, 100, 300], [146, 214, 144, 318], 5, 5, c.ink, 5), cuts([248, 210, 260, 300], [214, 214, 216, 318], 5, 5, c.ink, -5), cuts([114, 108, 112, 160], [136, 130, 140, 178], 3, 4.4, c.ink), cuts([246, 108, 248, 160], [224, 130, 220, 178], 3, 4.4, c.ink))
  + part('collar', mid, 1,
    shape('M128 56L150 44L180 92L210 44L232 56L262 84L248 96L252 116L232 114L230 136L212 130L204 152L194 140L180 168L166 140L156 152L148 130L130 136L128 114L108 116L112 96L98 84Z', tan), cuts([118, 78, 128, 106], [160, 96, 176, 148], 5, 4.4, seam), cuts([242, 78, 232, 106], [200, 96, 184, 148], 5, 4.4, seam))
  + part('briar', mid, 1.5,
    thorns(c, [[62, 176, -20, -30], [88, 198, 18, 28], [298, 176, 20, -30], [272, 198, -18, 28], [116, 236, -8, -34], [150, 262, -10, 34], [210, 262, 10, 34], [244, 236, 8, -34]]),
    briar('M48 200C62 176 84 206 104 182', c), briar('M312 200C298 176 276 206 256 182', c), briar('M98 244C124 232 146 268 180 250S236 232 262 244', c),
    ...[[130, 246], [228, 246], [76, 190], [284, 190]].map(([x, y]) => dot(x!, y!, 11, c.ink) + dot(x!, y!, 7, c.accent)), shape('M180 232L196 250L180 268L164 250Z', c.gold, 5));
export const brambleCoat = coatOf({ fur: '#9c6a3c', shade: '#5f3d2a', tan: '#e3c08c', tanned: '#c79a66', seam: '#8a5a32', lining: '#3a2530', fold: '#7a5148' });
/** Sewn from hides that bled out: it has kept the colour. */
export const bledCoat = coatOf({ fur: '#a33a4c', shade: '#5c1a33', tan: '#eab9a6', tanned: '#d08a80', seam: '#8f2440', lining: '#2b1024', fold: '#7c2540' });
