import { cuts, dot, flat, line, part, picture, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';
import { held, nocked } from './held.ts';

const char = '#2c1826', coal = '#5a3340', hot = '#ea4f24', warm = '#ff9a2e', bright = '#ffe08a', ash = '#d5cdd2', shadow = '#8d8394';

/** A flame that stands on a point and leans back from the way it runs. */
const flame = (x: number, y: number, size: number, lean = 0) => `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${size})">${shape('M0 6C-16 4 -20 -12 -12 -24C-8 -16 -4 -16 -2 -22C-4 -36 4 -48 12 -56C10 -42 20 -34 20 -18C20 -4 14 6 0 6Z', hot, 5)}${flat('M2 2C-8 0 -10 -10 -4 -18C0 -14 4 -20 6 -30C14 -20 14 -4 2 2Z', bright)}</g>`;
/** One beam of its antlers, charred outside and still burning within, with a flame on every point. */
const antler = (beam: string, glow: string, points: readonly (readonly [number, number, number])[]) => line(beam, char, 25) + line(beam, coal, 13) + line(glow, warm, 5) + points.map(([x, y, lean]) => flame(x, y, 0.62, lean)).join('');
const hoof = (x: number, y: number) => shape(`M${x - 15} ${y - 26}L${x + 13} ${y - 28}L${x + 23} ${y}L${x + 2} ${y}L${x} ${y - 9}L${x - 5} ${y}L${x - 21} ${y}Z`, char, 4) + line(`M${x - 13} ${y - 29}L${x + 12} ${y - 31}`, warm, 5);

/** A hart the colour of what a fire leaves. Its antlers never went out, and where it has run it burns. What it is given to
 *  fight with is tied into them, so all of it goes where the head goes. */
export const ashHart = (weapon?: Held | null) => (c: Inks) => picture(560, 520,
  part('cape', [250, 486], -2,
    shape('M352 497L14 497C2 474 12 450 36 458C30 424 58 402 74 372C84 398 100 410 106 432C114 398 142 386 146 350C172 378 168 412 184 430C192 404 214 394 218 366C240 390 238 420 254 434C264 414 280 408 286 390C302 412 314 438 320 458C334 452 348 470 352 497Z', hot),
    flat('M334 497L34 497C32 480 40 472 58 478C54 446 70 428 78 410C88 432 96 452 110 462C122 440 136 420 142 394C158 414 158 444 178 458C190 444 204 426 212 406C226 424 226 452 246 462C260 450 270 438 280 426C290 446 296 466 310 476C324 474 332 484 334 497Z', warm),
    flat('M300 497L66 497C74 484 84 474 92 460C104 472 116 476 124 484C134 470 142 456 146 440C158 458 166 470 182 478C194 470 206 456 212 444C222 462 232 474 248 480C262 474 270 466 278 458C286 474 294 484 300 497Z', bright)),
  part('tail', [110, 276], -1.5, shape('M122 292C104 306 88 320 68 318C74 308 72 300 62 294C74 290 78 282 78 270C94 262 112 258 126 264Z', c.cloth, 6), cuts([92, 280, 76, 308], [112, 276, 100, 300], 3, 3.4, c.deep)),
  part('legs', [220, 352], -1,
    shape('M160 322L206 320C208 352 192 372 184 394L200 428L206 470L182 472L174 434L156 398C152 372 152 346 160 322Z', shadow), hoof(194, 495),
    shape('M308 322L344 300C356 332 372 350 398 366L392 404L412 424L396 440L366 410L368 380C344 366 320 350 308 322Z', shadow), `<g transform="translate(408 438) rotate(-34) translate(0 20)">${hoof(0, 0)}</g>`,
    shape('M108 300L176 326C178 360 154 378 142 400L150 430L152 470L126 472L122 436L106 402C96 372 96 332 108 300Z', ash), hoof(138, 496),
    shape('M288 322L330 320C334 358 322 384 322 418L328 470L302 472L296 420C288 388 282 352 288 322Z', ash), hoof(316, 496),
    cuts([120, 334, 122, 396], [154, 342, 138, 394], 4, 4, c.ink, 5), cuts([300, 340, 304, 412], [320, 340, 316, 410], 3, 3.4, c.ink)),
  part('body', [218, 320], 1,
    shape('M100 306C92 264 124 240 168 250C208 260 246 252 284 224C322 212 350 246 350 290C348 330 328 352 300 358C264 350 234 340 198 352C168 364 130 366 114 348C104 336 100 322 100 306Z', ash),
    flat('M114 348C130 366 168 364 198 352C234 340 264 350 300 358C328 352 348 330 350 290C332 322 296 330 262 320C214 312 150 342 102 322C104 334 108 342 114 348Z', shadow),
    // Dapples of white ash, and the glow that shows where the skin has cracked.
    [[134, 276, 8], [158, 292, 6], [176, 270, 8], [204, 286, 7], [226, 268, 6], [248, 286, 7], [150, 312, 5], [272, 262, 6]].map(([x, y, r]) => dot(x!, y!, r!, '#fffaf2')).join(''),
    line('M112 336L132 326L142 340L164 330M210 334L228 322L244 334L262 326', hot, 6), line('M114 335L132 327L142 339L160 331M212 333L228 323L244 333L258 327', bright, 2.4),
    cuts([116, 262, 108, 296], [150, 250, 136, 274], 4, 3.6, c.ink, 6), cuts([300, 262, 290, 322], [338, 268, 330, 318], 4, 4, c.ink, 8)),
  part('head', [306, 290], 2,
    antler('M400 146C424 116 462 96 468 46M434 110C458 110 486 100 502 74M466 64C474 46 474 28 466 10', 'M408 138C430 112 458 92 464 54M440 108C460 106 482 96 494 80', [[467, 8, -10], [504, 72, 14], [469, 46, 20]]),
    shape('M262 268C288 240 314 206 334 158L410 190C410 236 392 284 352 322C316 334 276 312 262 268Z', ash),
    // The mane on its throat is the colour of its side.
    shape('M258 262L282 214L292 234L308 186L322 210L334 158L356 172L372 196L392 200L384 226L402 232L380 252L392 268L366 278L370 300L348 300L344 332L322 314L306 334L292 306L272 308L274 284Z', c.cloth), flat('M392 200L384 226L402 232L380 252L392 268L366 278L370 300L348 300L344 332L322 314C352 284 372 240 372 196Z', c.deep),
    cuts([288, 244, 288, 292], [340, 190, 352, 280], 7, 5, c.deep, 8),
    shape('M346 138C322 132 300 112 292 84C324 86 352 104 366 128Z', ash, 6), flat('M344 132C326 124 312 110 304 94C326 98 342 110 354 126Z', coal),
    shape('M330 166C328 134 356 116 388 122C420 130 448 154 482 178C496 190 494 210 478 214C450 220 422 214 398 212C360 214 332 196 330 166Z', ash),
    flat('M482 178C496 190 494 210 478 214C450 220 422 214 398 212C366 214 340 200 332 178C364 200 410 200 446 196C464 194 480 190 482 178Z', shadow), shape('M466 176C482 172 496 184 494 200C484 206 470 200 464 190Z', char, 4),
    shape('M384 160C392 148 408 150 416 162C406 170 392 170 384 160Z', char, 4), dot(401, 160, 5.5, bright), line('M378 148L410 144', c.ink, 6), cuts([346, 150, 344, 184], [372, 140, 372, 196], 4, 3.6, c.ink, 5),
    antler('M374 132C352 100 312 86 306 30M338 92C312 92 284 78 268 50M310 56C300 40 298 22 304 2M362 114C376 92 386 70 380 46', 'M368 126C350 102 318 84 310 40M332 92C312 90 292 78 276 58M366 108C376 92 382 72 380 56', [[303, 0, -4], [266, 48, -24], [380, 42, 8], [306, 34, -34]]),
    weapon ? `<g transform="translate(340 92) rotate(${weapon.way === 'bow' ? 8 : 52})">${held(weapon, c, 0, 0, 0, { size: 0.86, ...(weapon.way === 'bow' ? { pull: [-92, 2] as const } : {}) })}${weapon.way === 'bow' ? nocked(c, -84, 24, 2) : ''}</g>${line('M322 80L350 106M350 76L330 110', c.ink, 15)}${line('M322 80L350 106M350 76L330 110', c.cloth, 7)}` : ''),
);
