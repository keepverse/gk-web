import { cuts, dot, flat, line, part, picture, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';
import { held, nocked } from './held.ts';

/** A cane of bramble from a root along a curve, with thorns on both sides and a leaf at its end. */
function cane(c: Inks, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, leaf: string): string {
  const at = (t: number): [number, number] => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1];
  const r = Math.round, way = `M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}`;
  let thorns = '';
  for (const [i, t] of [0.16, 0.32, 0.47, 0.62, 0.78].entries()) {
    const [x, y] = at(t), [a, b] = at(t + 0.06), l = Math.hypot(a - x, b - y), ux = (a - x) / l, uy = (b - y) / l, side = i % 2 ? 1 : -1;
    thorns += `M${r(x - ux * 9)} ${r(y - uy * 9)}L${r(x - uy * side * 34 - ux * 12)} ${r(y + ux * side * 34 - uy * 12)}L${r(x + ux * 8)} ${r(y + uy * 8)}Z`;
  }
  const a = (Math.atan2(y1 - cy, x1 - cx) * 180) / Math.PI;
  return shape(thorns, c.metal, 5) + line(way, c.ink, 24) + line(way, c.deep, 13)
    + `<g transform="translate(${x1} ${y1}) rotate(${r(a)})">${shape('M-6 0C8 -26 34 -26 54 0C34 24 8 24 -6 0Z', leaf, 5)}${line('M2 0L42 0', c.ink, 3)}</g>`;
}

const berry = (c: Inks, x: number, y: number) => dot(x, y, 13, c.ink) + dot(x, y, 9.5, c.accent) + dot(x - 3, y - 4, 3, c.paper);

/** A cloth over its back, and the same in plates: the hedge looks out above both. */
export const saddle = (c: Inks) => shape('M106 264C158 226 240 212 320 230L336 326C320 354 300 356 286 336C270 364 248 366 232 344C216 370 194 370 178 346C162 366 142 364 130 342C114 350 102 340 97 322C92 298 96 280 106 264Z', c.cloth) + flat('M232 217C264 214 294 222 320 230L336 326C320 354 300 356 286 336C272 362 254 366 240 352C250 306 250 258 232 217Z', c.deep)
  + cuts([128, 268, 122, 326], [222, 236, 222, 334], 6, 5, c.deep, 4) + line('M100 314C108 334 120 338 132 326C144 348 162 350 178 330C194 354 216 354 232 328C248 350 270 348 286 320C300 340 318 338 332 308', c.gold, 7);
export const mail = (c: Inks) => shape('M102 268C156 228 240 212 322 230L338 330C300 368 142 374 106 346C90 322 90 290 102 268Z', c.metal) + flat('M106 346C142 374 300 368 338 330L333 300C292 338 144 344 96 314C98 328 100 338 106 346Z', c.metalDeep) + line('M164 238C152 274 154 324 164 362M228 222C222 266 224 322 232 364M288 220C288 262 292 314 302 352', c.ink, 5)
  + cuts([118, 276, 114, 318], [146, 258, 144, 322], 3, 4, c.metalDeep) + cuts([178, 248, 176, 318], [212, 240, 212, 322], 3, 4, c.metalDeep) + cuts([242, 236, 246, 314], [276, 236, 282, 308], 3, 4, c.metalDeep) + line('M104 276C158 238 240 222 320 240', c.gold, 6) + [[130, 348], [196, 358], [266, 352], [320, 332]].map(([x, y]) => dot(x!, y!, 5, c.gold)).join('');

/** A turn of bramble around something, that will not let go. */
const coil = (c: Inks, x: number, y: number, turn: number) => `<g transform="translate(${x} ${y}) rotate(${turn})">${shape('M-26 -4L-42 -20L-18 -14ZM2 -14L8 -36L18 -12ZM24 6L44 14L20 18Z', c.metal, 4)}${line('M-24 8C-30 -14 22 -24 26 2', c.ink, 21)}${line('M-24 8C-30 -14 22 -24 26 2', c.deep, 11)}</g>`;

/** A boar that has slept in a hedge so long that the hedge came along. All of it leans on its tusks. What it is given to
 *  fight with, the brambles hold. */
export const brambleBoar = (weapon?: Held | null) => (c: Inks) => picture(560, 520,
  part('tail', [84, 292], -3, line('M88 296C58 286 40 262 50 240C58 224 76 230 70 246C64 258 46 250 40 232', c.ink, 15), line('M88 296C58 286 40 262 50 240C58 224 76 230 70 246', c.wood, 6), shape('M46 244C28 232 26 210 36 192C42 206 54 208 58 196C66 212 62 234 46 244Z', c.ink, 4)),
  part('legs', [210, 392], -1,
    shape('M148 380L206 384C204 412 196 428 200 446L208 470L160 472L160 444C152 424 146 404 148 380Z', c.metalDeep), shape('M276 384L330 380C332 406 326 424 332 444L342 468L294 472L292 446C284 426 276 408 276 384Z', c.metalDeep),
    shape('M88 360L166 372C164 404 142 418 138 440L146 472L96 474L96 440C86 412 82 388 88 360Z', c.wood), shape('M232 376L304 372C306 404 290 420 290 440L300 472L250 474L246 440C236 418 230 398 232 376Z', c.wood),
    shape('M92 470L148 468L158 497L120 497L118 486L112 497L82 497Z', c.ink, 4), shape('M246 470L302 468L312 497L274 497L272 486L266 497L238 497Z', c.ink, 4), shape('M158 468L210 466L220 492L154 494Z', c.ink, 4), shape('M292 468L344 464L354 490L290 494Z', c.ink, 4),
    cuts([98, 384, 100, 456], [146, 388, 124, 452], 5, 4, c.ink), cuts([242, 392, 252, 458], [292, 388, 278, 452], 4, 4, c.ink)),
  part('cape', [214, 236], 0,
    cane(c, 300, 214, 352, 96, 236, 46, c.cloth), cane(c, 250, 214, 262, 96, 132, 74, c.cloth), cane(c, 192, 226, 176, 126, 88, 134, c.cloth), cane(c, 134, 252, 100, 184, 62, 206, c.cloth),
    berry(c, 306, 104), berry(c, 284, 84), berry(c, 214, 112), berry(c, 128, 150), berry(c, 110, 168)),
  part('body', [214, 330], 1,
    shape('M74 334C68 276 104 240 156 228C194 188 262 176 308 206C348 230 362 276 354 322C348 378 312 408 256 412C200 418 128 418 96 392C80 378 76 358 74 334Z', c.wood),
    flat('M96 392C128 418 200 418 256 412C312 408 348 378 354 322C355 314 356 306 355 298C330 350 278 372 214 374C156 376 104 372 76 348C78 366 84 382 96 392Z', c.ink),
    cuts([116, 262, 92, 352], [196, 222, 178, 360], 6, 6, c.ink, 8), cuts([212, 212, 204, 356], [318, 222, 316, 336], 7, 6.5, c.ink, 10),
    cuts([128, 268, 116, 318], [300, 226, 302, 290], 8, 3, c.paper, 8),
    // A collar of thorns where the hedge has grown in.
    shape('M132 250L140 214L160 236L172 196L196 222L214 180L236 210L258 170L276 204L304 176L312 212L340 200L334 244C300 220 262 214 222 222C188 228 158 236 132 250Z', c.deep, 5), cuts([156, 240, 150, 222], [318, 220, 322, 196], 8, 2.6, c.cloth)),
  part('head', [320, 292], 2,
    shape('M300 214C340 196 384 212 410 246C436 272 470 304 494 330C506 346 502 368 486 378C466 388 440 384 420 378C396 390 356 386 328 366C296 344 276 302 280 258C282 238 288 222 300 214Z', c.wood),
    flat('M494 330C506 346 502 368 486 378C466 388 440 384 420 378C396 390 356 386 328 366C310 354 298 336 290 316C326 346 378 354 424 342C450 338 474 336 494 330Z', c.ink),
    shape('M474 316C496 314 512 330 510 352C508 372 494 382 480 378C466 370 462 330 474 316Z', c.skin, 5), dot(486, 340, 5, c.ink), dot(496, 354, 5, c.ink),
    shape('M318 226C300 190 306 158 330 140C350 158 364 186 360 218Z', c.wood, 6), flat('M326 214C316 190 318 170 330 156C342 172 350 192 348 212Z', c.accent),
    shape('M378 262L412 276C410 288 392 292 380 282Z', c.ink, 4), dot(396, 278, 5.5, c.gold), line('M368 250L416 266', c.ink, 8),
    cuts([306, 244, 300, 318], [352, 238, 372, 330], 5, 5, c.ink, 8), cuts([392, 300, 400, 332], [452, 312, 460, 336], 5, 3.4, c.ink)),
  // The near tusk is what everyone remembers.
  part(weapon ? 'tusk' : 'arm', [430, 366], 3,
    shape('M404 372C410 402 440 416 468 398C496 380 502 342 490 300C520 336 524 392 490 424C452 452 402 434 390 386Z', c.paper, 6), cuts([414, 396, 470, 412], [420, 408, 484, 388], 3, 2.6, c.metalDeep, 8), cuts([500, 330, 500, 376], [506, 346, 504, 392], 2, 2.4, c.metalDeep)),
  !weapon ? '' : weapon.way === 'bow'
    ? part('bow', [272, 214], 3.2, '<g transform="translate(284 176) rotate(-16)">', cane(c, -36, 50, 20, 66, 98, 22, c.cloth), held(weapon, c, 112, 0, 3, { pull: [-118, 2], size: 0.86 }), coil(c, 114, 4, 90), '</g>')
      + part('draw', [236, 218], 3.4, '<g transform="translate(284 176) rotate(-16)">', nocked(c, 2, 130, 2), cane(c, -92, 34, -58, -34, -6, 0, c.cloth), coil(c, 2, 4, 70), '</g>')
    : part('arm', [226, 246], 3.2, held(weapon, c, 232, 236, 34, { size: 0.94 }), cane(c, 176, 226, 172, 292, 214, 278, c.cloth), coil(c, 222, 252, 34), coil(c, 250, 210, 34)),
);
