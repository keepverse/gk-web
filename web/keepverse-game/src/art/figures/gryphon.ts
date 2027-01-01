import { cuts, dot, flat, line, part, picture, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';
import { held, nocked } from './held.ts';

/** One long feather from a root, at an angle in degrees, with a quill and barbs. */
export function feather(x: number, y: number, angle: number, length: number, width: number, fill: string, ink: string): string {
  const w = width, l = length;
  return `<g transform="translate(${x} ${y}) rotate(${angle})">${shape(`M0 ${-w * 0.35}C${l * 0.3} ${-w} ${l * 0.8} ${-w} ${l} ${-w * 0.1}C${l * 0.9} ${w * 0.7} ${l * 0.4} ${w * 0.8} 0 ${w * 0.35}Z`, fill, 5)}${cuts([l * 0.25, 0, l * 0.45, -w * 0.6], [l * 0.8, 0, l * 0.93, -w * 0.4], 4, 2, ink)}${line(`M${l * 0.1} 0L${l * 0.9} 0`, ink, 3)}</g>`;
}

/** A raised wing: long flight feathers, a shorter row over them, and the arm on top. */
function wing(c: Inks, back: boolean): string {
  const [far, near] = back ? [c.deep, c.deep] : [c.cloth, c.paper];
  let out = '';
  for (let i = 0; i < 8; i++) out += feather(214 - i * 7, 226 - i * 17, 178 + i * 11.5, 150 + i * 13, 21, far, c.ink);
  for (let i = 0; i < 6; i++) out += feather(216 - i * 7, 216 - i * 20, 184 + i * 14, 84 + i * 5, 17, near, back ? c.ink : c.metalDeep);
  return out + shape('M236 262C210 250 196 190 180 128C172 96 186 78 200 92C214 130 232 176 254 224Z', back ? c.deep : c.cloth) + cuts([192, 110, 214, 196], [200, 104, 236, 224], 3, 3, back ? c.ink : c.deep);
}

/** A cloth over its back, and the same in plates: an animal has no coat of its own. */
export const caparison = (c: Inks) => shape('M116 288C150 258 204 250 248 262L256 350C238 372 224 372 212 356C200 376 184 376 172 358C160 376 144 374 134 356C122 364 112 356 106 340C100 318 104 300 116 288Z', c.cloth) + flat('M196 255C216 254 234 257 248 262L256 350C238 372 224 372 212 356L204 364C210 330 208 290 196 255Z', c.deep)
  + cuts([130, 290, 124, 338], [186, 272, 184, 350], 5, 4.5, c.deep, 4) + line('M108 330C114 346 124 350 134 340C144 360 160 362 172 342C184 362 200 362 212 340C224 358 240 356 254 334', c.gold, 7);
export const barding = (c: Inks) => shape('M112 290C150 256 206 248 250 262L258 352C210 368 150 366 118 350C102 334 100 306 112 290Z', c.metal) + flat('M118 350C150 366 210 368 258 352L254 322C208 338 146 336 104 322C106 334 110 342 118 350Z', c.metalDeep) + line('M158 264C148 292 148 330 156 360M204 256C200 288 202 330 208 364', c.ink, 5)
  + cuts([126, 292, 122, 322], [148, 280, 144, 322], 3, 3.6, c.metalDeep) + cuts([170, 276, 168, 322], [194, 270, 194, 322], 3, 3.6, c.metalDeep) + cuts([216, 268, 218, 320], [240, 270, 244, 314], 3, 3.6, c.metalDeep) + line('M112 300C150 268 206 260 248 274', c.gold, 6) + [[136, 346], [180, 354], [232, 350]].map(([x, y]) => dot(x!, y!, 4.5, c.gold)).join('');

const talon = (c: Inks, x: number, y: number) => shape(`M${x - 24} ${y - 22}C${x - 8} ${y - 34} ${x + 18} ${y - 32} ${x + 26} ${y - 16}L${x + 38} ${y - 8}L${x + 26} ${y}L${x + 36} ${y + 10}L${x + 20} ${y + 14}L${x + 22} ${y + 28}L${x + 4} ${y + 22}C${x - 16} ${y + 24} ${x - 30} ${y + 4} ${x - 24} ${y - 22}Z`, c.gold, 5) + line(`M${x + 2} ${y - 12}L${x + 26} ${y - 12}M${x + 4} ${y + 4}L${x + 24} ${y + 4}`, c.ink, 3.5);
/** A foreleg bent up like the beast on a coat of arms, from the shoulder to a talon that holds. */
const foreleg = (c: Inks, fill: string) => shape('M-26 -14C-12 -36 22 -34 30 -8L44 26L92 4L106 30L46 62C14 70 -18 40 -26 -14Z', fill) + cuts([-10, -14, 12, 42], [10, -18, 34, 44], 3, 4, c.ink, 4) + shape('M60 16L86 4L100 32L74 46Z', c.wood, 5) + line('M66 30L94 18', c.gold, 5);

/** Half eagle, half lion. It never touches the page, so both forelegs are free: it holds a weapon like the beast on a coat of arms. */
export const gryphon = (weapon?: Held | null) => (c: Inks) => picture(480, 520,
  part('wing2', [236, 250], -3, '<g transform="translate(70 26) rotate(34 236 250)">', wing(c, true), '</g>'),
  part('tail', [128, 316], -2,
    line('M136 320C84 322 54 296 52 250C50 222 62 206 78 202', c.ink, 22), line('M136 320C84 322 54 296 52 250C50 222 62 206 78 202', c.wood, 11), shape('M66 214C58 184 76 164 108 158C102 180 110 194 100 212C92 224 76 226 66 214Z', c.cloth, 5)),
  part('legs', [220, 340], -1,
    shape('M112 330C118 380 96 396 100 430L112 456L82 470C78 480 88 486 104 482L150 478C146 440 152 420 176 388L180 340Z', c.wood), weapon !== undefined ? '' : shape('M288 338L330 334C338 372 356 390 352 424L384 446C390 458 380 462 370 458L364 470L352 458L340 468L330 436C322 410 300 384 288 338Z', c.gold),
    cuts([126, 350, 118, 420], [158, 352, 136, 430], 3, 4, c.ink), weapon !== undefined ? '' : cuts([306, 350, 334, 420], [320, 350, 344, 410], 2, 3, c.ink)),
  part('body', [226, 320], 0,
    shape('M104 306C112 262 168 246 222 250C262 230 308 222 332 250C352 284 344 330 314 356C262 374 176 378 132 364C108 352 98 330 104 306Z', c.wood), flat('M132 364C176 378 262 374 314 356C332 340 342 318 342 296C300 340 190 352 108 334C112 348 120 358 132 364Z', c.ink),
    cuts([140, 282, 132, 330], [210, 266, 206, 338], 6, 4, c.ink, -6), cuts([240, 262, 262, 340], [318, 254, 326, 316], 6, 4.5, c.paper, -8)),
  part('head', [312, 268], 1,
    shape('M262 282C262 222 286 196 304 166C300 142 316 116 352 114C396 114 412 140 430 158C444 172 444 192 434 208C426 190 412 186 394 190C386 226 372 262 344 296C312 310 276 304 262 282Z', c.paper),
    shape('M386 142C412 138 434 150 442 174C446 194 440 206 434 212C426 192 412 186 392 190C380 176 378 156 386 142Z', c.gold, 5), flat('M352 148L380 142L378 156L360 160Z', c.ink), dot(368, 151, 4, c.accent),
    shape('M318 128C300 106 280 104 262 110C280 120 290 134 298 152Z', c.cloth, 5), shape('M330 118C318 90 300 80 280 80C296 96 302 112 310 132Z', c.cloth, 5),
    cuts([318, 176, 276, 284], [376, 200, 336, 292], 7, 4, c.ink, 8)),
  part('wing', [224, 256], 2, wing(c, false)),
  weapon === undefined ? '' : weapon?.way === 'bow'
    // It shoots downwards, as one does from above.
    ? part('bow', [322, 326], 2.4, '<g transform="translate(300 326) rotate(19)">', shape('M0 -12C10 -32 40 -32 50 -14L128 0L128 27L40 32C14 28 -8 10 0 -12Z', '#bd8420'), cuts([18, -14, 24, 18], [40, -16, 46, 22], 3, 4, c.ink, 3), shape('M88 -10L112 -6L112 32L88 32Z', c.wood, 5), held(weapon, c, 150, 14, 3, { pull: [-112, 4], size: 0.92 }), talon(c, 150, 14), '</g>')
      + part('draw', [264, 334], 3, '<g transform="translate(300 326) rotate(19)">', nocked(c, 46, 166, 18), shape('M-66 0C-54 -24 -20 -26 -10 -4L-14 38L22 8L40 28L-6 82C-34 96 -62 76 -66 44Z', c.gold), cuts([-52, 4, -48, 66], [-32, 0, -26, 62], 3, 4, c.ink, 4), shape('M-4 24L16 6L36 30L16 48Z', c.wood, 5), `<g transform="translate(40 18) scale(.8)">${talon(c, 0, 0)}</g>`, '</g>')
    : part('arm', [312, 322], 2.4, `<g transform="translate(312 322)">${held(weapon, c, 124, 4, 12, { size: 0.88 })}${foreleg(c, c.gold)}${talon(c, 124, 4)}</g>`),
);
