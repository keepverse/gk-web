import { cuts, dot, flat, line, part, picture, shape } from './draw.ts';
import { figureOf, inksOf } from './figures.ts';

/** Everything that stands in the camp. Each function is one picture; the camp screen says where it goes. */
type Dice = () => number;
const ink = '#1b1830', paper = '#fbf1da', wood = '#8a5a32', bark = '#5b3b33', gold = '#e6ab2f', teal = '#1f8c7c', deep = '#0e4c4b', red = '#b22f4d';
const r = Math.round;

/** The evening behind the camp: an arched sheet, last light low, first stars high. */
export const dawn = (dice: Dice): string => dusk(dice, ['#5a6cae', '#7c8cc8', '#a6a6d6', '#d2b2d0', '#f0bcb6', '#fbd0a4', '#ffe8bb']);
export function dusk(dice: Dice, bands: readonly string[] = ['#26255a', '#3a3272', '#5b4184', '#8a4f88', '#c0637c', '#e88a62', '#ffbe6e']): string {
  const stars = Array.from({ length: 46 }, () => { const y = 16 + dice() * dice() * 190; return dot(r(20 + dice() * 760), r(y), +(0.7 + dice() * 1.5).toFixed(1), '#fff3cf'); }).join('');
  let out = '<defs><clipPath id="arch"><path d="M10 360L10 92C110 30 250 8 400 8C550 8 690 30 790 92L790 360Z"/></clipPath></defs><g clip-path="url(#arch)">' + flat('M0 0L800 0L800 360L0 360Z', bands[0]!);
  bands.slice(1).forEach((b, i) => { const y = 92 + i * 34; out += flat(`M0 ${y}C130 ${y - 24} 220 ${y + 18} 380 ${y}S660 ${y - 20} 800 ${y + 6}L800 360L0 360Z`, b) + cuts([30 + i * 9, y + 6, 120, y + 2], [690, y + 4, 780, y + 8], 6, 1.7, bands[i]!, 3); });
  return picture(800, 360, `${out + stars}</g>`, line('M10 360L10 92C110 30 250 8 400 8C550 8 690 30 790 92L790 360', gold, 4));
}

/** Grass as one big sheet lying on the page, with the trodden place around the fire cut out of lighter paper. */
export function meadow(dice: Dice): string {
  const n = 46, rim = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, k = 1 - dice() * 0.05 - (i % 2) * 0.02; return `${i ? 'L' : 'M'}${r(500 + Math.cos(a) * 490 * k)} ${r(310 + Math.sin(a) * 300 * k)}`; }).join('') + 'Z';
  let tufts = '';
  for (let i = 0; i < 150; i++) { const a = dice() * 6.283, k = 0.42 + dice() * 0.52, x = 500 + Math.cos(a) * 470 * k, y = 310 + Math.sin(a) * 285 * k; tufts += cuts([x - 8, y - 8, x - 2, y + 4], [x + 8, y - 9, x + 2, y + 4], 3, 1.9, dice() < 0.5 ? '#3f6a45' : '#86a25a'); }
  return picture(1000, 620, shape(rim, '#5c8250', 5, '#2f4d3a'), tufts);
}
export function clearing(dice: Dice, pit = true): string {
  const n = 30, rim = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, k = 1 - dice() * 0.1; return `${i ? 'L' : 'M'}${r(400 + Math.cos(a) * 390 * k)} ${r(210 + Math.sin(a) * 200 * k)}`; }).join('') + 'Z';
  let marks = '';
  for (let i = 0; i < 34; i++) { const a = dice() * 6.283, k = Math.sqrt(dice()) * 0.86, x = r(400 + Math.cos(a) * 370 * k), y = r(210 + Math.sin(a) * 185 * k); marks += i % 3 ? line(`M${x} ${y}q12 -5 26 0`, '#a47c50', 3) : shape(`M${x - 7} ${y}C${x - 6} ${y - 7} ${x + 6} ${y - 8} ${x + 9} ${y}C${x + 6} ${y + 4} ${x - 4} ${y + 4} ${x - 7} ${y}Z`, '#b9a98c', 2.5, '#6b5643'); }
  return picture(800, 420, shape(rim, '#d0a873', 5, '#7d5b3c'), marks, pit ? '<ellipse cx="400" cy="226" rx="104" ry="52" fill="#3a2530"/>' : '');
}

export const tent = () => picture(640, 560,
  part('back', [320, 560], -2, shape('M316 54L330 54L330 30L316 30Z', wood, 5), shape('M328 26C360 10 384 40 424 20L408 46L426 70C388 78 364 54 328 66Z', red, 5), cuts([340, 34, 400, 40], [342, 54, 396, 62], 2, 3, '#5c1230')),
  part('inside', [320, 560], -1, flat('M320 70L470 556L170 556Z', '#ffb65a'), flat('M320 190L404 556L236 556Z', '#ffe0a0'), cuts([250, 330, 220, 540], [390, 330, 420, 540], 6, 6, '#e58a3a'), shape('M262 548C262 516 288 502 322 502C356 502 380 516 380 548Z', '#7a3a3a', 5), line('M276 528C300 516 340 516 368 528', '#c98a5a', 5)),
  part('front', [320, 560], 1,
    shape('M322 48C280 190 150 420 20 540L60 556L226 556C250 400 288 220 322 48Z', paper), flat('M322 48C300 160 236 340 168 556L226 556C250 400 288 220 322 48Z', teal), flat('M322 48C272 196 160 400 60 556L20 540C150 420 280 190 322 48Z', teal), flat('M322 48C280 190 170 398 84 520L108 556L128 556C200 400 290 190 322 48Z', paper),
    shape('M322 48C364 190 494 420 620 540L580 556L414 556C392 400 356 220 322 48Z', '#cfc4b8'), flat('M322 48C344 160 408 340 474 556L414 556C392 400 356 220 322 48Z', deep), flat('M322 48C372 196 482 400 580 556L620 540C494 420 364 190 322 48Z', deep),
    line('M322 48C280 190 150 420 20 540L60 556L226 556C250 400 288 220 322 48C364 190 494 420 620 540L580 556L414 556C392 400 356 220 322 48', ink, 6),
    cuts([276, 200, 92, 500], [300, 220, 200, 540], 6, 4.5, ink, 8), cuts([344, 220, 440, 540], [368, 200, 556, 506], 6, 4.5, ink, -8),
    shape('M226 556C250 400 288 220 322 48C312 250 300 400 262 470C252 500 246 530 226 556Z', '#e9d6b0', 5), shape('M226 420L262 452L256 474L220 440Z', gold, 4), shape('M52 530L24 560M600 530L628 560', wood, 8)));

/** An old tree with a wide crown. Its lights are separate, so that they can be lit one by one. */
export function oldTree(dice: Dice): string {
  const mass = (x: number, y: number, rx: number, ry: number, fill: string, light: string) => {
    const n = 15, at = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, k = 0.9 + dice() * 0.16; return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k] as const; });
    let d = `M${r(at[0]![0])} ${r(at[0]![1])}`;
    at.forEach(([px, py], i) => { const [qx, qy] = at[(i + 1) % n]!, mx = (px + qx) / 2 - x, my = (py + qy) / 2 - y; d += `Q${r(x + mx * 1.28)} ${r(y + my * 1.28)} ${r(qx)} ${r(qy)}`; });
    return shape(`${d}Z`, fill, 5) + cuts([x - rx * 0.6, y - ry * 0.5, x - rx * 0.8, y + ry * 0.3], [x + rx * 0.3, y - ry * 0.75, x + rx * 0.1, y - ry * 0.1], 7, 4.5, light, 12);
  };
  return picture(800, 900,
    part('far', [400, 900], -3, mass(210, 360, 180, 150, '#1e4f55', '#3f8277'), mass(600, 350, 180, 150, '#1e4f55', '#3f8277'), mass(400, 200, 220, 160, '#1e4f55', '#3f8277')),
    part('trunk', [400, 900], 0,
      shape('M300 896C350 850 356 760 340 660C320 580 250 540 190 480L214 460C280 500 340 520 366 560C372 500 350 430 352 380L392 376C394 440 404 500 418 548C446 500 520 470 580 420L604 444C550 500 480 560 458 640C440 740 450 840 520 896C480 884 452 880 430 896C400 876 372 884 350 898C332 888 316 890 300 896Z', bark),
      flat('M418 548C446 500 520 470 580 420L604 444C550 500 480 560 458 640C440 740 450 840 520 896C480 884 452 880 430 896C410 800 414 640 418 548Z', '#3a2530'), cuts([364, 600, 352, 860], [410, 590, 410, 870], 4, 5, ink, 8), cuts([212, 478, 330, 600], [230, 474, 350, 580], 2, 4, ink),
      shape('M378 690C366 712 372 744 392 752C410 742 414 708 402 690C394 682 384 682 378 690Z', ink, 4)),
    part('near', [400, 900], 2, mass(160, 300, 130, 96, '#2f7467', '#7cb58d'), mass(640, 290, 132, 98, '#286259', '#62a184'), mass(330, 150, 170, 104, '#348070', '#8cc294'), mass(520, 170, 130, 92, '#2c6b60', '#6fae8a')));
}

/** One light in the tree: `lit` for a path taken, otherwise a closed bud. */
export const lantern = (lit: boolean) => lit
  ? picture(90, 130, line('M45 2L45 22', ink, 5), shape('M28 20L62 20L68 34L22 34Z', '#7a4a2a', 5), shape('M20 34L70 34L78 96L12 96Z', '#ffcf5e', 5), flat('M45 42C58 62 60 78 45 92C30 78 34 62 45 42Z', '#fff8dc'), line('M34 36L30 94M56 36L60 94', '#b06a1c', 4), shape('M8 94L82 94L74 108L16 108Z', '#7a4a2a', 5), line('M45 108L45 124', red, 6))
  : picture(90, 130, line('M45 2L45 26', ink, 5), shape('M45 24C70 42 72 78 45 104C18 78 20 42 45 24Z', '#6f9c7c', 6), cuts([38, 44, 36, 86], [54, 44, 54, 86], 3, 3, '#2c5f55'));

/** A post at the edge of the camp, with an arm for a lamp. */
export const post = (): string => picture(300, 560, line('M96 120L216 62', ink, 20) + line('M96 120L216 62', '#7a5330', 11), shape('M70 34L106 22L116 540L64 540Z', '#8a5a32', 7), flat('M92 28L106 22L116 540L98 540Z', '#5f3b22'), cuts([78, 80, 74, 500], [88, 60, 88, 510], 5, 3, '#4a2c1c'), shape('M52 548C54 520 78 528 90 510C104 528 132 522 134 548Z', '#2c3a4e', 5), line('M214 30L214 78', ink, 7));
/** The notice board. Notices are pinned to it as cards of their own. */
export const board = () => picture(620, 640,
  part('posts', [310, 640], -1, shape('M84 60L120 60L124 636L78 636Z', wood), shape('M500 60L536 60L542 636L496 636Z', wood), cuts([92, 470, 90, 620], [110, 470, 112, 624], 3, 4, ink), cuts([508, 470, 506, 620], [528, 470, 530, 624], 3, 4, ink), shape('M60 636C66 606 90 612 98 596C112 612 138 608 144 636ZM476 636C484 604 506 614 516 598C532 612 556 610 562 636Z', '#3f6a45', 5)),
  part('planks', [310, 640], 0, ...[0, 1, 2, 3].map(i => shape(`M${44 + (i % 2) * 8} ${118 + i * 86}L${574 - (i % 2) * 6} ${114 + i * 86}L${578 - (i % 3) * 7} ${198 + i * 86}L${40 + (i % 3) * 7} ${202 + i * 86}Z`, ['#a8713f', '#96623a', '#a26c3d', '#8b5934'][i]!, 5) + cuts([70, 136 + i * 86, 250, 136 + i * 86], [330, 180 + i * 86, 540, 178 + i * 86], 4, 3, '#5e3a25', 4)), ...[0, 1, 2, 3].map(i => dot(62, 158 + i * 86, 6, ink) + dot(556, 156 + i * 86, 6, ink))),
  part('roof', [310, 640], 3, shape('M310 6L612 104L596 132L310 52L24 132L8 104Z', red), flat('M310 6L612 104L596 132L310 52Z', '#7c1f3c'), ...[0, 1, 2, 3, 4].map(i => line(`M${60 + i * 50} ${92 - i * 16}L${70 + i * 48} ${116 - i * 14}M${560 - i * 50} ${92 - i * 16}L${550 - i * 48} ${116 - i * 14}`, ink, 4)), line('M8 104L310 6L612 104L596 132L310 52L24 132Z', ink, 6), shape('M310 -14L326 14L310 40L294 14Z', gold, 5)));

/** A notice small enough for the board, with the first foe on it and a seal in the ink of its offer. */
export function notice(kind: string, seal: string, seed: number): string {
  const who = figureOf(kind).draw(inksOf('enemy')).replace(/data-part="[^"]*"/g, '').replace(/viewBox="[^"]*" width="\d+" height="\d+"/, 'viewBox="-30 -40 480 470" x="16" y="44" width="128" height="124"'), k = seed * 3;
  return picture(160, 220, shape(`M6 ${8 + k}L60 4L112 9L154 5L157 120L152 214L${96 - k} 209L40 217L5 211L9 100Z`, paper, 4), flat('M16 44L144 44L144 168L16 168Z', '#d8a07c'), flat('M16 128L144 120L144 168L16 168Z', '#8a5b6e'), who, line('M30 24L130 24', ink, 7), line('M30 184L100 184M30 198L84 198', '#8a7a78', 5), shape('M108 176C118 166 140 168 146 180C152 196 142 210 128 210C112 210 102 192 108 176Z', seal, 4), shape('M80 -6L90 4L82 18L72 8Z', '#c3ccd2', 4));
}

export const chest = (lining: string) => picture(420, 340,
  part('lid', [210, 170], -2, shape('M44 176C40 90 60 34 84 20L336 20C362 34 382 90 376 176Z', '#6d4128'), shape('M70 164C68 100 82 56 100 44L320 44C340 56 354 100 350 164Z', lining, 5), cuts([110, 60, 92, 150], [310, 60, 328, 150], 9, 5, ink, 0), line('M210 20L210 46', gold, 16)),
  part('goods', [210, 200], -1, shape('M70 196C86 150 120 166 138 140C160 116 190 150 212 128C240 104 262 150 290 138C316 130 344 158 352 198Z', gold, 5), dot(132, 168, 15, '#ffe08a'), dot(250, 156, 17, '#ffe08a'), dot(306, 174, 13, '#ffe08a'), shape('M168 190L176 92L190 78L202 94L204 190Z', '#c3ccd2', 5), shape('M156 142L216 138L218 152L158 156Z', wood, 5)),
  part('box', [210, 330], 1, shape('M30 176L390 176L376 330L44 330Z', wood), flat('M210 176L390 176L376 330L210 330Z', '#6d4128'), cuts([60, 200, 64, 316], [360, 200, 352, 316], 11, 4.5, ink), shape('M30 168L390 168L388 196L32 196Z', gold, 5), shape('M80 196L112 196L116 330L88 330ZM308 196L340 196L332 330L304 330Z', gold, 5), shape('M182 180L238 180L234 236L210 252L186 236Z', '#c3ccd2', 5), flat('M204 202C204 194 216 194 216 202L220 224L200 224Z', ink)));

/** The gate out of the camp, its doors open. Behind it the land lies in the light of day: a road, a lookout with its flag, and far
 *  off the white of the page where nobody has been. The first card is that view. */
export const gateway = () => picture(600, 640,
  part('view', [300, 640], -2, '<defs><clipPath id="gate"><path d="M104 168L496 168L496 632L104 632Z"/></clipPath></defs><g clip-path="url(#gate)">', flat('M104 168L496 168L496 632L104 632Z', '#ffd98c'), dot(408, 262, 46, '#fff4cf'), cuts([120, 212, 250, 208], [140, 262, 330, 256], 4, 4, '#f4b868'),
    flat('M104 352C170 306 236 330 300 300C372 270 440 318 496 292L496 440L104 440Z', '#f5eddc'), ...[[150, 356], [204, 350], [258, 344], [312, 332], [366, 322], [420, 330], [474, 326]].map(([x, y]) => line(`M${x! - 27} ${y! + 10}L${x} ${y! - 8}L${x! + 27} ${y! + 10}L${x! + 27} ${y! + 32}`, '#a9a4b0', 3)),
    flat('M104 412C176 372 252 404 320 380C394 356 452 388 496 372L496 520L104 520Z', '#a9bf63'), flat('M330 392C372 382 420 404 496 392L496 420C430 428 372 416 330 392Z', '#2f88b0'), line('M370 400q9 -7 18 0t18 0t18 0', '#9ad8e6', 3), flat('M104 486C190 440 292 480 364 456C426 438 464 458 496 450L496 632L104 632Z', '#7fa24a'), cuts([126, 512, 112, 556], [480, 484, 470, 540], 15, 4, '#55793a', 6),
    flat('M214 632C236 560 330 540 322 494C316 460 252 452 268 420C276 404 290 396 300 388L308 390C300 402 292 412 292 424C292 448 372 458 374 498C378 552 356 590 372 632Z', '#f0d9a4'), line('M250 620C270 566 346 548 340 500M300 452C286 444 278 432 282 420', '#c49a5e', 4),
    line('M184 470L184 352', '#4f2e2b', 12), shape('M148 372C140 344 164 330 184 334C206 328 230 344 220 372C204 386 164 386 148 372Z', '#2f7f5e', 5), shape('M166 338L202 338L200 322L168 322Z', '#e0a860', 4), line('M184 322L184 278', ink, 5), shape('M186 280C204 274 214 290 234 282L226 298L234 312C212 318 202 304 186 310Z', '#e8432e', 4), '</g>'),
  part('posts', [300, 640], 0, shape('M70 150L112 146L116 636L62 636Z', wood), shape('M488 146L530 150L538 636L484 636Z', wood), cuts([80, 176, 78, 620], [100, 176, 104, 624], 3, 4.5, ink), cuts([500, 176, 498, 620], [520, 176, 524, 624], 3, 4.5, ink), shape('M44 636C50 604 78 612 88 594C104 612 130 608 138 636ZM462 636C470 606 494 612 506 596C524 612 550 608 558 636Z', '#3f6a45', 5)),
  // The doors stand open towards the fire.
  part('doors', [300, 640], 1, shape('M104 176L38 212L30 640L104 632Z', '#a8713f'), shape('M496 176L562 212L570 640L496 632Z', '#96623a'), line('M82 190L78 634M58 204L54 636', '#5e3a25', 5), line('M518 190L522 634M542 204L546 636', '#5e3a25', 5), shape('M106 250L34 272L34 292L106 272ZM106 536L32 544L32 564L106 558Z', '#4c5466', 5), shape('M494 250L566 272L566 292L494 272ZM494 536L568 544L568 564L494 558Z', '#4c5466', 5)),
  part('lintel', [300, 640], 3, shape('M24 112L576 104L584 164L18 170Z', '#a8713f'), cuts([50, 124, 260, 122], [70, 154, 300, 152], 4, 4, '#5e3a25'), cuts([330, 120, 548, 118], [350, 152, 556, 150], 4, 4, '#5e3a25'), shape('M8 108L300 24L592 100L580 124L300 56L22 132Z', teal), flat('M300 24L592 100L580 124L300 56Z', deep), line('M8 108L300 24L592 100L580 124L300 56L22 132Z', ink, 6), shape('M300 4L318 32L300 60L282 32Z', gold, 5)));

/** A stand for what the hero wears, with room for three cloths. */
export const rack = () => picture(460, 520, shape('M218 40L242 40L248 500L212 500Z', wood), shape('M150 516L214 470L246 470L310 516L270 516L230 496L190 516Z', '#6d4128'), shape('M26 84L434 76L436 100L26 108Z', wood), cuts([222, 130, 220, 460], [236, 130, 240, 460], 3, 4, ink), cuts([50, 90, 190, 88], [260, 96, 420, 92], 3, 3, ink), dot(26, 96, 15, gold), dot(434, 88, 15, gold), shape('M230 6L246 30L230 50L214 30Z', gold, 5));
/** A cloth with the picture of an item on it. */
export const cloth = (item: string | null, fill: string, edge: string) => picture(130, 210,
  shape('M14 8L116 8L120 168L66 202L10 168Z', fill, 5), line('M24 20L106 20L109 162L66 188L21 162Z', edge, 4), ...[26, 62, 98].map(x => shape(`M${x - 7} -4L${x + 7} -4L${x + 7} 18L${x - 7} 18Z`, '#6d4128', 4)),
  item ? item.replace(/<svg [^>]*>/, '<svg x="22" y="44" width="88" height="96" viewBox="-20 -40 400 400">').replace(/ data-part="[^"]*"/g, '') : cuts([44, 70, 44, 130], [88, 70, 88, 130], 4, 2.6, edge));

export const logs = () => picture(360, 130, shape('M24 96L286 40L300 66L40 124Z', '#6d4128'), shape('M336 96L74 40L60 66L320 124Z', wood), cuts([70, 66, 180, 88], [66, 78, 176, 102], 3, 4, ink), cuts([180, 74, 290, 54], [190, 90, 292, 66], 3, 4, ink), `<ellipse cx="327" cy="110" rx="12" ry="17" fill="#d9a468" stroke="${ink}" stroke-width="5"/><ellipse cx="33" cy="110" rx="12" ry="17" fill="#d9a468" stroke="${ink}" stroke-width="5"/>`, line('M150 60L210 78M130 92L190 74', '#ff8a2b', 6));
export const seat = () => picture(300, 110, shape('M30 20L262 14C286 18 290 92 264 98L32 104C8 92 8 30 30 20Z', bark), cuts([50, 34, 130, 32], [56, 88, 140, 86], 5, 4.5, ink), cuts([160, 32, 236, 30], [150, 86, 240, 84], 5, 4.5, ink), `<ellipse cx="264" cy="56" rx="22" ry="42" fill="#d9a468" stroke="${ink}" stroke-width="5"/><ellipse cx="264" cy="56" rx="11" ry="22" fill="none" stroke="${wood}" stroke-width="4"/>`);
export const boulder = (dice: Dice) => { const k = dice() * 16; return picture(200, 120, shape(`M8 118L22 ${60 - k / 2}L64 ${22 + k}L126 14L176 56L194 118Z`, '#7f8396', 6), flat(`M126 14L176 56L194 118L116 118L130 66Z`, '#4f546a'), cuts([40, 66, 40, 112], [104, 44, 104, 110], 5, 3.5, ink)); };
/** The wall of a stronghold and its gate, shut for the night. */
export const walls = () => { const merlons = (x: number, y: number, n: number) => Array.from({ length: n }, (_, i) => shape(`M${x + i * 44} ${y}L${x + i * 44} ${y - 30}L${x + i * 44 + 28} ${y - 30}L${x + i * 44 + 28} ${y}Z`, '#8d8aa3', 5)).join(''); return picture(660, 400,
  merlons(66, 170, 12), shape('M60 170L600 170L606 394L54 394Z', '#8d8aa3', 6), flat('M420 170L600 170L606 394L420 394Z', '#6f6b87'), cuts([90, 200, 88, 372], [200, 200, 200, 372], 6, 5, '#55516e'), cuts([450, 200, 450, 372], [574, 200, 580, 372], 6, 5, '#4a4663'),
  ...[30, 540].map(x => merlons(x + 1, 84, 2) + shape(`M${x} 84L${x + 90} 84L${x + 96} 396L${x - 6} 396Z`, '#9b98b0', 6) + flat(`M${x + 32} 140C${x + 32} 118 ${x + 58} 118 ${x + 58} 140L${x + 58} 176L${x + 32} 176Z`, '#ffd27a')),
  shape('M260 396L260 268C262 206 398 206 400 268L400 396Z', '#7a4a2e', 7), cuts([284, 260, 284, 388], [376, 260, 376, 388], 5, 5, '#4a2c20'), line('M330 228L330 394M262 300L398 300M262 358L398 358', '#4c5466', 8), dot(314, 330, 7, gold), dot(346, 330, 7, gold),
  line('M330 140L330 78', ink, 7), shape('M332 80C356 70 370 92 398 82L386 102L400 120C372 128 358 108 332 116Z', red, 5)); };
export const signpost = () => picture(330, 430, shape('M132 20L160 20L166 424L126 424Z', wood), cuts([138, 190, 136, 410], [152, 190, 156, 410], 3, 4, ink), shape('M52 66L246 54L312 96L250 146L56 150L74 108Z', paper), flat('M68 132L250 128L292 102L250 146L56 150Z', '#cfb78c'), line('M104 102L222 98M196 78L228 98L200 120', red, 11), shape('M110 426C112 396 134 404 144 386C158 402 186 398 190 426Z', '#3f6a45', 5), shape('M146 -4L160 14L146 30L132 14Z', gold, 5));
export const pennon = (i: number) => { const [fill, dark] = [[teal, deep], [gold, '#8f5b0e'], [red, '#5c1230'], [paper, '#b99c62']][i % 4]!; return picture(90, 120, shape('M8 6L82 6L74 64L45 114L16 64Z', fill!, 5), flat('M45 6L82 6L74 64L45 114Z', dark!), cuts([22, 20, 30, 74], [38, 20, 40, 92], 3, 2.6, dark!)); };
export const crow = () => picture(150, 120, part('tail', [60, 70], -1, shape('M70 66L6 92L14 106L40 102L84 84Z', ink, 4)), part('body', [80, 100], 0, shape('M40 78C52 40 86 26 112 32C134 38 138 56 124 76C106 98 62 102 40 78Z', '#2b2748', 5), cuts([58, 64, 92, 88], [84, 46, 116, 70], 4, 3, '#6a64a0'), line('M82 94L80 116M98 92L100 116', ink, 5)), part('head', [112, 40], 1, shape('M98 36C98 14 126 8 136 24L150 34L134 40C126 52 100 52 98 36Z', '#2b2748', 5), dot(124, 27, 4, gold)));
/** A point not yet spent. */
export const spark = () => picture(120, 120, shape('M60 4L74 46L116 60L74 74L60 116L46 74L4 60L46 46Z', '#ffe08a', 5, '#8f5b0e'), flat('M60 22L69 51L98 60L69 69L60 98Z', '#fffbe8'));

/** The book of wild creatures, propped open on a stump at the edge of the camp, at the page of `kind`. */
export function fieldBook(kind: string): string {
  const beast = figureOf(kind).draw(inksOf('enemy')).replace(/data-part="[^"]*"/g, '').replace(/viewBox="[^"]*" width="\d+" height="\d+"/, 'viewBox="-20 -40 600 570" x="58" y="58" width="122" height="116"');
  return picture(380, 340,
    part('stump', [190, 340], -1,
      shape('M62 214C66 256 60 288 30 316C22 330 42 338 62 328C84 318 96 322 112 334C132 342 152 326 178 334C206 342 228 324 254 334C274 340 292 318 320 328C342 336 358 326 348 314C320 288 312 256 318 214Z', bark), flat('M212 216L318 214C312 256 320 288 348 314C358 326 342 336 320 328C292 318 274 340 254 334C240 328 228 328 216 332C226 290 222 250 212 216Z', '#3a2530'), cuts([82, 244, 72, 312], [176, 248, 176, 326], 6, 5, ink, 5), cuts([228, 248, 232, 322], [300, 244, 312, 306], 5, 5, '#7a5148', -4),
      `<ellipse cx="190" cy="212" rx="132" ry="34" fill="#d9a468" stroke="${ink}" stroke-width="6"/><ellipse cx="190" cy="212" rx="96" ry="22" fill="none" stroke="${wood}" stroke-width="4"/><ellipse cx="190" cy="212" rx="54" ry="11" fill="none" stroke="${wood}" stroke-width="4"/>`, shape('M44 322C50 300 68 306 74 292C86 306 104 304 108 326ZM286 328C292 308 308 314 316 300C326 314 342 312 346 328Z', '#3f6a45', 5)),
    part('book', [190, 216], 1,
      shape('M190 46C156 24 96 22 34 38L22 204C90 190 152 196 190 222C228 196 290 190 358 204L346 38C284 22 224 24 190 46Z', '#5c1230'),
      shape('M190 54C158 36 104 32 48 46L38 190C96 178 154 184 190 208Z', paper, 5), shape('M190 54C222 36 276 32 332 46L342 190C284 178 226 184 190 208Z', '#f0dfba', 5), flat('M190 54C178 48 166 44 154 42L152 190C166 194 180 200 190 208C200 200 214 194 228 190L226 42C214 44 202 48 190 54Z', 'rgba(90,50,40,.28)'), line('M190 54L190 208', ink, 5),
      beast, line('M216 70C250 58 288 56 316 62', red, 9), line('M216 92C250 82 284 80 318 84M216 110C250 100 284 98 300 100', '#8a7a78', 6),
      // A print of its foot, drawn from life.
      flat('M250 168C244 146 250 128 262 120C270 134 270 156 264 170ZM290 168C296 146 290 128 278 120C270 134 270 156 276 170Z', '#5b3b33'), shape('M176 40L196 46L194 250L184 236L172 246Z', gold, 5)));
}
/** Cloven prints, passing by to the right. */
export const tracks = () => picture(520, 220, ...[[30, 186, 58], [96, 150, 66], [168, 156, 60], [226, 112, 62], [300, 116, 56], [356, 74, 58], [430, 72, 52], [480, 30, 54]].map(([x, y, a], i) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${1 - i * 0.03})">${flat('M-3 16C-16 14 -18 -6 -5 -20C1 -10 1 4 -3 16ZM5 16C18 14 20 -6 7 -20C1 -10 1 4 5 16Z', '#2c2130')}</g>`));
