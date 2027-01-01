import { cuts, flat, line, part, picture, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';
import { arms } from './arms.ts';
import { feather } from './gryphon.ts';

/** A fan of long feathers, tips dipped in the colour of its side, from angle `a` to `b`. */
function fan(c: Inks, x: number, y: number, a: number, b: number, count: number, long: number, back: boolean): string {
  let out = '';
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1), l = long * (0.72 + 0.28 * Math.sin(Math.PI * (0.25 + k * 0.6)));
    out += feather(x, y, a + (b - a) * k, l, 23, back ? c.deep : c.cloth, c.ink);
  }
  for (let i = 0; i < count - 1; i++) { const k = (i + 0.5) / (count - 1); out += feather(x, y, a + (b - a) * k, long * 0.66, 19, back ? c.metal : c.paper, c.metalDeep); }
  return out;
}

const eye = (x: number, y: number, r: number, c: Inks) => shape(`M${x - r} ${y}Q${x} ${y - r * 1.1} ${x + r} ${y}Q${x} ${y + r * 1.1} ${x - r} ${y}Z`, c.paper, 4) + `<circle cx="${x}" cy="${y}" r="${r * 0.36}" fill="${c.accent}"/>`;

/** What lies over the breast, in any cloth or steel. */
export const cuirass = (fill: string, deep: string, c: Inks) => shape('M174 210C200 184 260 184 278 210C284 242 276 268 268 288C240 304 208 304 184 288C176 268 170 240 174 210Z', fill) + flat('M228 190C254 190 270 200 278 210C284 242 276 268 268 288C254 296 242 299 228 299Z', deep) + cuts([192, 212, 196, 280], [216, 206, 214, 288], 4, 3.5, deep)
  + line('M228 196L228 298', c.ink, 4) + line('M184 284C208 299 240 299 268 284', c.gold, 7) + line('M182 214C206 196 250 196 272 214', c.gold, 6);

/** Six wings, no face and a burning sword. It stands over the page and judges. */
export const seraph = (weapon?: Held | null) => (c: Inks) => picture(480, 540,
  part('wing2', [226, 214], -3, fan(c, 232, 214, -74, -18, 6, 262, true), fan(c, 214, 214, -112, -164, 6, 262, true)),
  part('wing', [222, 226], -2, fan(c, 214, 232, 218, 158, 6, 226, false), fan(c, 236, 232, -34, 20, 5, 196, false)),
  part('body', [228, 330], 0,
    shape('M176 206C202 182 258 184 276 208C284 250 276 286 280 322C296 390 274 462 226 532C236 486 206 470 196 440C172 418 168 372 176 322C180 286 170 250 176 206Z', c.paper),
    flat('M228 190C254 190 268 198 276 208C284 250 276 286 280 322C296 390 274 462 226 532C236 486 226 470 222 448C240 360 240 260 228 190Z', c.metal), cuts([196, 334, 196, 430], [256, 334, 246, 470], 6, 4.5, c.metalDeep, 4),
    shape('M174 210C200 184 260 184 278 210C284 242 276 268 268 288C240 304 208 304 184 288C176 268 170 240 174 210Z', c.gold), flat('M228 190C254 190 270 200 278 210C284 242 276 268 268 288C254 296 242 299 228 299Z', c.accent === '#ea4f24' ? '#a98a4e' : c.gold), cuts([192, 212, 196, 280], [216, 206, 214, 288], 3, 3.5, c.ink), line('M228 196L228 298M182 250C208 262 248 262 274 250', c.ink, 4),
    shape('M176 292C206 308 250 308 276 292L280 318C250 334 204 334 174 318Z', c.cloth, 5), shape('M214 314L244 314L252 420L230 452L208 420Z', c.cloth, 5), eye(230, 360, 15, c)),
  // The lowest pair is folded over the robe.
  part('cape', [228, 320], 1, feather(200, 312, 66, 176, 25, c.cloth, c.ink), feather(196, 316, 82, 168, 24, c.paper, c.metalDeep), feather(194, 314, 100, 146, 22, c.cloth, c.ink), feather(258, 312, 112, 176, 25, c.cloth, c.ink), feather(262, 316, 96, 168, 24, c.paper, c.metalDeep), feather(264, 314, 78, 146, 22, c.cloth, c.ink)),
  part('head', [228, 192], 2,
    `<circle cx="228" cy="112" r="86" fill="none" stroke="${c.ink}" stroke-width="20"/><circle cx="228" cy="112" r="86" fill="none" stroke="${c.gold}" stroke-width="10"/>`, ...[0, 1, 2, 3, 4].map(i => { const a = -Math.PI / 2 + (i - 2) * 0.78; return eye(Math.round(228 + Math.cos(a) * 86), Math.round(112 + Math.sin(a) * 86), 15, c); }),
    shape('M186 196C168 140 176 76 228 54C282 76 288 140 270 196C244 210 210 210 186 196Z', c.cloth), cuts([190, 120, 196, 190], [204, 84, 210, 196], 3, 4, c.deep, 4),
    shape('M206 92C226 78 252 82 266 98C274 130 268 162 246 186C220 170 202 134 206 92Z', c.paper, 5), flat('M240 84C254 86 262 92 266 98C274 130 268 162 246 186C244 150 246 116 240 84Z', c.metal), flat('M234 108C250 118 250 150 240 164C230 148 226 124 234 108Z', c.ink), flat('M237 122C243 130 243 142 239 150C234 140 233 130 237 122Z', c.accent),
    shape('M184 190C208 206 248 206 272 190L278 210C250 226 206 226 180 210Z', c.gold, 5)),
  weapon !== undefined ? arms(weapon, c, { cut: 'tight', fill: c.paper, deep: c.metalDeep, trim: c.gold, hand: c.gold }, { at: [212, 222], wide: 46, far: false }) : part('arm', [262, 226], 3, '<g transform="rotate(14 330 262)">',
    shape('M330 236C300 196 322 166 314 130C306 96 322 66 318 24C336 46 340 60 342 76C352 48 348 20 342 -14C376 22 372 54 368 82C378 76 380 66 380 56C398 96 372 130 374 160C376 190 372 212 352 236Z', c.accent, 5), flat('M336 236C318 196 334 166 330 130C328 104 338 84 338 60C352 86 348 104 352 120C358 112 358 104 358 96C372 130 360 196 346 236Z', c.gold), shape('M335 236L342 62L350 236Z', c.paper, 4),
    shape('M306 232C330 244 354 244 378 232L374 250C352 258 332 258 310 250Z', c.gold, 5), shape('M334 250L350 250L350 296L334 296Z', c.wood, 5), '</g>',
    shape('M250 206C270 198 288 210 292 230L330 262C342 276 332 294 316 290L264 266C244 252 238 222 250 206Z', c.paper), cuts([262, 218, 304, 270], [276, 214, 316, 264], 3, 4, c.metalDeep), shape('M300 254L330 244L344 266C346 286 328 296 312 290L298 276Z', c.gold, 5)),
);
