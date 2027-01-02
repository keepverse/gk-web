import { cuts, dot, flat, line, part, picture, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';
import { held, nocked } from './held.ts';

const rock = '#7a7f9c', pale = '#b6bccf', shade = '#4a4e6b', dark = '#2b2740', moss = '#8fa35a';

/** A slab grown out of its back: a broken edge that looks up along the neck. */
const slab = (x: number, y: number, size: number, turn: number) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${shape('M-44 18L-52 -14L-30 -30L-34 -56L-4 -44L10 -64L30 -36L50 -30L46 14L8 28Z', rock, 6)}${flat('M-4 -44L10 -64L30 -36L50 -30L46 14L8 28L14 -8Z', shade)}${flat('M-44 -12L-28 -24L-30 -44L-10 -36L-20 -6L-38 4Z', pale)}${line('M14 -8L8 24M14 -8L30 -34', dark, 3.5)}</g>`;
const tooth = (x: number, y: number, size: number, turn: number) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${shape('M-13 0C-12 20 -6 38 2 50C10 36 14 18 13 0Z', '#fbf1da', 4.5)}${flat('M3 4C5 20 4 36 2 48C10 36 13 18 12 2Z', '#d3b98a')}</g>`;
/** What it has thrown up where it came out of the ground. */
const rubble = (x: number, y: number, size: number, turn: number, lit = pale) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${shape('M-40 14L-34 -18L-6 -30L28 -20L42 8L14 20Z', rock, 6)}${flat('M-34 -18L-6 -30L28 -20L0 -8Z', lit)}${flat('M0 -8L28 -20L42 8L14 20Z', shade)}</g>`;

/** Something as old as the hill it lives in, as far as it has come out of it. Its back is the hill; only its throat is skin.
 *  What it is given to fight with it holds between its teeth. */
export const quarryWyrm = (weapon?: Held | null) => (c: Inks) => picture(560, 520,
  // Further back it goes down again: that much of it is still to come.
  part('tail', [96, 486], -2,
    shape('M24 498C14 432 38 372 88 364C142 358 172 412 176 498Z', rock), flat('M88 364C142 358 172 412 176 498L112 498C118 446 112 396 88 364Z', shade),
    slab(44, 416, 0.56, -58), slab(88, 372, 0.62, -6), slab(142, 398, 0.56, 46), cuts([62, 424, 54, 470], [98, 420, 104, 470], 4, 3.8, c.ink, 4)),
  part('legs', [250, 498], -1, `<ellipse cx="248" cy="494" rx="196" ry="20" fill="${dark}"/>`),
  part('body', [254, 492], 1,
    shape('M166 498C132 424 134 312 174 220C206 146 268 96 350 96L398 214C352 212 330 244 328 300C326 372 342 440 366 498Z', rock),
    // The throat, ring below ring, in the colour of its side.
    shape('M398 206C352 204 326 240 324 300C322 372 340 440 364 498L292 498C264 430 252 338 272 262C288 204 328 166 380 166Z', c.cloth),
    flat('M398 206C352 204 326 240 324 300C322 372 340 440 364 498L336 498C312 430 300 350 306 288C312 232 344 190 390 186Z', c.deep),
    line('M356 174C352 186 356 200 364 210M312 202C312 216 322 232 338 240M282 244C288 260 306 272 326 274M268 292C280 308 302 316 324 314M266 342C280 356 306 364 326 358M270 392C286 404 314 410 332 402M282 442C300 454 326 456 344 446', c.ink, 5),
    flat('M166 498C132 424 134 312 174 220C186 192 202 168 222 148C192 224 184 330 214 498Z', pale), cuts([176, 250, 160, 330], [206, 250, 200, 340], 3, 5, shade, 8), cuts([178, 372, 190, 470], [226, 360, 246, 470], 5, 4.6, c.ink, -6),
    slab(176, 440, 0.94, -82), slab(160, 346, 1.04, -74), slab(186, 252, 1.04, -56), slab(246, 170, 1, -36), slab(320, 122, 0.84, -14),
    // It has lain long enough for something to grow on it.
    [[150, 318, 9], [162, 306, 7], [204, 214, 8], [218, 204, 10], [232, 212, 6], [276, 138, 8], [290, 130, 6]].map(([x, y, r]) => dot(x!, y!, r! + 3, c.ink) + dot(x!, y!, r!, moss)).join('')),
  part('jaw', [376, 196], 1.8,
    shape('M350 188C352 226 378 262 420 276C456 288 498 288 530 268L518 240L470 244C440 240 420 222 408 198Z', shade), flat('M408 198C420 222 440 240 470 244L518 240L522 250C486 266 438 258 404 226C392 214 384 204 380 192Z', '#a52a48'),
    flat('M352 204C362 236 384 260 420 272C456 284 498 284 528 268L530 268C498 288 456 288 420 276C378 262 354 230 352 204Z', dark), cuts([376, 226, 392, 246], [470, 260, 486, 276], 5, 3.4, c.ink),
    tooth(508, 246, 0.78, 172), tooth(478, 250, 0.9, 180), tooth(446, 244, 0.7, 186)),
  part('head', [360, 150], 2,
    weapon ? `<g transform="translate(456 236) rotate(${weapon.way === 'bow' ? 6 : 64})">${held(weapon, c, 0, 0, 0, { size: 0.9, ...(weapon.way === 'bow' ? { pull: [-92, 2] as const } : {}) })}${weapon.way === 'bow' ? nocked(c, -84, 24, 2) : ''}</g>` : '',
    shape('M334 84L352 40L376 74L402 22L424 70L458 44L462 88C500 104 530 136 548 176C552 190 546 204 534 208C506 212 488 204 470 204C448 204 430 216 404 216C364 214 334 184 326 146C322 122 324 100 334 84Z', rock),
    flat('M548 176C552 190 546 204 534 208C506 212 488 204 470 204C448 204 430 216 404 216C364 214 334 184 326 146C352 180 404 192 446 184C484 178 520 184 548 176Z', shade), flat('M340 92L354 58L372 86L402 46L416 80L450 64L452 94C490 108 514 130 532 156C492 128 446 116 400 116C372 116 350 108 340 92Z', pale),
    line('M402 116C396 138 404 156 420 168M350 104C352 124 362 144 378 154M462 90L448 124', dark, 4), cuts([472, 112, 458, 142], [522, 150, 504, 170], 5, 3.8, c.ink, 5), cuts([340, 120, 346, 160], [380, 124, 386, 176], 4, 4, c.ink, 5),
    // Small eyes, far back: it does not find its way by them.
    shape('M420 128C432 118 450 122 456 136C446 146 428 146 420 128Z', dark, 4), dot(440, 133, 6, '#ffcb3d'), line('M412 116L462 128', c.ink, 7),
    shape('M512 158C522 156 532 162 534 172C524 176 514 170 512 158Z', dark, 3),
    tooth(520, 204, 0.94, -6), tooth(486, 200, 1.06, 2), tooth(450, 202, 0.86, 4), tooth(418, 210, 0.66, 8),
    weapon ? line('M446 214L470 240', c.ink, 12) + line('M446 214L470 240', c.cloth, 6) : ''),
  part('stones', [250, 498], 2.4, rubble(150, 482, 0.9, -14), rubble(214, 490, 0.66, 8), rubble(376, 478, 1, 12), rubble(310, 492, 0.6, -6), rubble(430, 490, 0.58, -10), rubble(92, 492, 0.56, 10), rubble(262, 486, 0.72, -22)),
);
