import { cuts, dot, flat, line, part, picture, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';
import { held, nocked } from './held.ts';

type Point = readonly [x: number, y: number];
const n = (v: number) => Math.round(v * 10) / 10, mix = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], p = ([x, y]: Point) => `${n(x)} ${n(y)}`;

/** A wing like a church window: skin with rows of openings cut into it, and the bones that hold it, each a card of its own, so that the
 *  skin alone can let through who stands behind it. `tips` are the ends of the fingers, from the leading one down; the last one is where the skin meets the body. */
function wing(c: Inks, [root, elbow, wrist]: readonly [Point, Point, Point], tips: readonly Point[], back: boolean): { skin: string; bones: string } {
  const [skin, bone, edge] = back ? [c.deep, c.cloth, c.ink] : [c.accent, c.cloth, c.deep];
  let sheet = '', open = '', veins = '', fingers = '';
  tips.slice(0, -1).forEach((a, i) => {
    const b = tips[i + 1]!, last = i === tips.length - 2, from = last ? mix(wrist, elbow, 0.9) : wrist, dip = mix(mix(a, b, 0.5), from, 0.3);
    // A point of this panel: `u` from finger to finger, `v` from the wrist out to the scalloped edge.
    const at = (u: number, v: number): Point => { const e = mix(mix(a, dip, u), mix(dip, b, u), u); return mix(mix(wrist, from, u), e, v); };
    sheet += `M${p(wrist)}L${p(a)}Q${p(dip)} ${p(b)}L${p(from)}Z`;
    for (const [v1, v2, many] of last ? [[0.5, 0.82, 3]] as const : [[0.34, 0.52, 2], [0.6, 0.88, 3]] as const) for (let k = 0; k < many; k++) {
      const u1 = 0.1 + (k * 0.8) / many + 0.03, u2 = 0.1 + ((k + 1) * 0.8) / many - 0.03, m = (u1 + u2) / 2, neck = v1 + (v2 - v1) * 0.34;
      // A lancet: its point looks to the wrist.
      open += `M${p(at(u1, v2))}L${p(at(u2, v2))}L${p(at(u2, neck))}Q${p(at(u2, v1 + 0.03))} ${p(at(m, v1))}Q${p(at(u1, v1 + 0.03))} ${p(at(u1, neck))}Z`;
    }
    veins += line(`M${p(at(0.5, 0.2))}L${p(at(0.5, 0.31))}`, edge, 4);
  });
  for (const t of tips.slice(0, -1)) fingers += line(`M${p(wrist)}L${p(t)}`, c.ink, 15) + line(`M${p(wrist)}L${p(mix(wrist, t, 0.96))}`, bone, 6);
  const arm = `M${p(root)}Q${p(mix(elbow, root, -0.08))} ${p(wrist)}`, [wx, wy] = wrist, way = tips[0]![0] < wx ? -1 : 1;
  return { skin: `<path d="${sheet}${open}" fill="${skin}" fill-rule="evenodd" stroke="${c.ink}" stroke-width="5" stroke-linejoin="round"/>${veins}`, bones: `${fingers}${line(arm, c.ink, 40)}${line(arm, bone, 28)}${line(arm, back ? c.deep : c.paper, 4)}`
    + shape(`M${wx - 12 * way} ${wy + 8}C${wx - 20 * way} ${wy - 26} ${wx - 6 * way} ${wy - 52} ${wx + 24 * way} ${wy - 66}C${wx + 14 * way} ${wy - 40} ${wx + 18 * way} ${wy - 20} ${wx + 14 * way} ${wy + 8}Z`, c.gold, 5) };
}

/** A row of plates that stand along a curve, from large to small. */
const ridge = (at: readonly Point[], turn: readonly number[], size: readonly number[], fill: string) => at.map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${turn[i]}) scale(${size[i]})">${shape('M-15 6C-12 -12 -4 -26 8 -36C8 -20 14 -6 17 6Z', fill, 5)}</g>`).join('');
/** Rows of scales: half-moons of ink. */
const scales = (at: readonly Point[], ink: string, size = 1) => at.map(([x, y]) => line(`M${x - 11 * size} ${y}Q${x} ${y + 13 * size} ${x + 11 * size} ${y}`, ink, 4)).join('');

const claw = (c: Inks, x: number, y: number, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${shape('M-30 -22C-10 -40 26 -38 38 -18L56 -12L70 8L48 2L58 20L34 10L38 26L14 12L-24 14C-36 2 -38 -12 -30 -22Z', c.cloth, 5)}${[[56, -12, 74, 12], [50, 4, 60, 24], [32, 10, 38, 30]].map(([x1, y1, x2, y2]) => shape(`M${x1! - 7} ${y1! - 2}L${x1! + 6} ${y1! - 3}L${x2} ${y2}Z`, c.gold, 4)).join('')}</g>`;
/** The near foreleg, lifted like the beast on a coat of arms. */
const foreleg = (c: Inks) => shape('M-34 -18C-16 -48 30 -42 38 -10L50 30L100 8L118 38L52 74C14 84 -26 44 -34 -18Z', c.cloth) + cuts([-16, -20, 12, 52], [12, -24, 38, 54], 4, 4.5, c.deep, 5) + scales([[-6, 8], [14, 24], [6, -12]], c.ink, 0.8) + shape('M-38 -8C-34 -34 -14 -50 10 -48C-4 -34 -14 -14 -14 6Z', c.gold, 5);

const plates = (c: Inks, fill: string, deep: string) => shape('M262 250C292 262 306 300 300 346C294 392 268 426 236 440C206 424 190 380 196 330C202 288 226 258 262 250Z', fill) + flat('M282 262C300 280 306 312 300 346C294 392 268 426 236 440C266 392 282 326 282 262Z', deep) + line('M206 306C236 324 276 324 302 308M200 350C230 368 272 366 298 350M210 394C232 408 262 404 280 392', c.ink, 5) + line('M262 254C226 262 204 290 198 330', c.gold, 7);
/** What lies over its breast: cloth, or steel. */
export const surcoat = (c: Inks) => plates(c, c.cloth === '#1f8c7c' ? c.paper : '#ead9c4', c.gold);
export const bard = (c: Inks) => plates(c, c.metal, c.metalDeep);

/** The largest thing that was ever asked to obey. It sits on one place and its wings are over all the others. */
export const mightyDragon = (weapon?: Held | null) => (c: Inks) => { const far = wing(c, [[270, 250], [352, 122], [396, -70]], [[520, -236], [668, -164], [716, -20], [640, 122], [300, 262]], true), near = wing(c, [[226, 270], [112, 150], [104, -62]], [[-20, -240], [-178, -178], [-250, -34], [-196, 118], [146, 330]], false); return picture(480, 520,
  part('wingskin2', [272, 236], -3, far.skin), part('wing2', [272, 236], -2.8, far.bones),
  part('tail', [128, 430], -2,
    shape('M150 380C96 380 78 430 20 446C-40 462 -92 434 -98 384C-101 358 -92 336 -76 322C-82 358 -66 394 -26 400C30 408 50 352 118 340Z', c.cloth), cuts([88, 372, 104, 414], [-60, 372, -34, 424], 9, 4.5, c.deep, 5), line('M130 404C86 414 66 438 20 446C-40 462 -88 436 -96 390', c.gold, 6),
    ridge([[92, 352], [56, 372], [20, 392], [-22, 398]], [-20, -28, -24, -4], [0.9, 0.8, 0.7, 0.6], c.gold),
    shape('M-82 334C-118 322 -132 290 -124 254C-112 268 -100 272 -88 270C-92 250 -84 230 -66 214C-58 236 -56 252 -62 270C-50 268 -40 260 -32 248C-26 286 -44 320 -82 334Z', c.accent, 6), line('M-78 326L-84 262', c.ink, 4)),
  part('wingskin', [222, 262], -1.1, near.skin), part('wing', [222, 262], -0.9, near.bones),
  part('body', [226, 420], 0,
    // The far legs, and the far haunch.
    shape('M296 300C330 318 344 366 338 420L352 470L372 494L286 496L292 470C276 420 270 350 296 300Z', c.deep), claw(c, 334, 478, 0.86), cuts([302, 340, 306, 452], [326, 346, 328, 452], 3, 4.5, c.ink),
    shape('M262 232C308 236 330 276 324 330C318 392 296 440 250 470C210 494 132 492 104 462C78 430 92 380 124 340C158 298 196 232 262 232Z', c.cloth),
    // The belly is plated, from the throat down.
    shape('M268 236C312 240 330 278 324 330C318 392 296 440 250 470C246 430 262 390 268 340C272 300 276 268 268 236Z', c.gold), line('M276 276L326 292M276 316L326 330M270 356L318 372M262 396L302 412M254 434L278 446', c.ink, 5),
    cuts([188, 292, 150, 386], [246, 252, 236, 392], 6, 5, c.deep, 8), scales([[196, 330], [220, 306], [226, 346], [200, 368], [240, 282], [176, 352]], c.ink),
    ridge([[238, 244], [206, 262], [178, 290], [152, 318], [126, 350]], [18, -26, -36, -38, -44], [1.1, 1.15, 1.1, 1, 0.9], c.gold),
    // The near haunch and its foot.
    shape('M118 392C130 340 196 328 226 372C244 402 236 436 214 456L236 466L262 496L120 496C92 470 102 420 118 392Z', c.cloth), cuts([136, 392, 136, 470], [200, 372, 186, 458], 6, 5, c.deep, 6), scales([[160, 388], [186, 384], [174, 410], [200, 408], [150, 416]], c.ink), claw(c, 224, 480, 1.02)),
  part('jaw', [360, 62], 1, shape('M344 52C366 58 404 66 446 62C456 70 452 80 438 84C402 96 362 92 340 78Z', c.cloth, 6), flat('M360 62C392 70 420 70 444 66L438 76C410 82 380 80 360 74Z', '#3a1220'), shape('M384 72L390 56L398 73ZM410 74L416 58L424 74Z', c.paper, 3.5), shape('M366 88C364 104 356 116 346 124C342 108 342 96 346 84Z', c.gold, 5)),
  part('head', [276, 226], 1.1,
    // The neck, in one long bow, plated in front.
    shape('M222 262C206 190 238 148 262 110C274 88 284 62 300 44L362 66C346 96 334 120 330 150C324 196 340 226 326 262C296 290 244 290 222 262Z', c.cloth), shape('M354 84C340 108 334 128 330 150C324 196 340 226 326 262C316 272 302 278 288 280C300 240 290 190 304 146C310 120 322 100 332 78Z', c.gold), line('M320 106L340 114M308 136L332 144M302 168L328 174M300 200L330 206M300 232L332 236', c.ink, 5),
    cuts([248, 168, 236, 254], [280, 100, 272, 262], 7, 5, c.deep, 7), scales([[258, 160], [250, 196], [272, 186], [264, 224], [242, 232], [278, 138]], c.ink, 0.9),
    ridge([[286, 50], [264, 84], [244, 118], [226, 156], [216, 196], [214, 232]], [2, -18, -24, -18, -8, 0], [0.8, 0.86, 0.94, 1, 1.05, 1], c.gold),
    // Horns, brow and a long jaw.
    shape('M314 6C292 -18 258 -28 214 -16C244 -2 268 14 290 40Z', c.paper), cuts([236, -14, 250, 0], [286, -6, 284, 26], 5, 4, c.metalDeep), shape('M330 0C318 -36 292 -60 250 -68C276 -44 290 -18 302 18Z', c.paper), cuts([268, -56, 284, -40], [314, -22, 300, 2], 4, 4, c.metalDeep),
    shape('M290 40C296 8 322 -12 352 -6C378 -2 396 14 420 22C446 30 462 40 460 56C456 68 444 66 430 62C404 58 380 64 356 74C328 82 296 72 290 40Z', c.cloth), cuts([304, 26, 312, 64], [344, 8, 344, 62], 5, 4.5, c.deep, 4),
    shape('M322 22C338 2 366 4 378 22C366 22 350 26 340 34Z', c.gold, 5), flat('M344 26L376 24C372 38 354 42 344 34Z', '#fff3c0'), dot(362, 30, 5.5, c.accent), line('M344 26L376 24', c.ink, 5),
    shape('M388 62L394 80L402 60ZM418 60L424 78L432 61ZM444 62L448 74L454 60Z', c.paper, 3.5), shape('M426 22C434 8 446 8 454 20C448 30 436 32 426 22Z', c.cloth, 5), dot(444, 24, 3.6, c.ink), line('M452 48C436 46 420 46 404 50', c.ink, 4)),
  weapon?.way === 'bow'
    ? part('bow', [288, 318], 2.4, '<g transform="translate(284 322) rotate(-4)">', foreleg(c), held(weapon, c, 128, 20, 3, { pull: [-112, 4] }), claw(c, 112, 26, 0.9), '</g>') + part('draw', [250, 322], 3, '<g transform="translate(284 322) rotate(-4)">', nocked(c, 22, 158, 24), shape('M-66 -6C-52 -32 -18 -34 -8 -8L-12 38L20 10L42 30L-6 86C-36 98 -64 76 -68 42Z', c.cloth), cuts([-52, 0, -48, 66], [-30, -6, -24, 62], 3, 4.5, c.deep, 4), claw(c, 16, 26, 0.7), '</g>')
    : part('arm', [286, 306], 2.4, '<g transform="translate(286 312)">', weapon ? held(weapon, c, 120, 24, 14, { size: 1.08 }) : '', foreleg(c), claw(c, 118, 26, 0.94), '</g>'),
); };
