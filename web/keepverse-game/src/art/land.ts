import { tent } from './camp.ts';
import { cuts, dot, flat, line, picture, shape } from './draw.ts';
import type { FigureArt } from './figures.ts';
import { groundIds, groundOf, type GroundArt, type Prop } from './grounds.ts';
import type { PlaceMood } from './places.ts';

/** The land as one walks over it. It is seen from higher up than a field, so that its drawings are plainer and its colours fuller. */
type Dice = () => number;
const ink = '#1b1830', r = Math.round;
const hex = 'M100 3L184 51.5L184 148.5L100 197L16 148.5L16 51.5Z', inner = 'M100 9L179 54.5L179 145.5L100 191L21 145.5L21 54.5Z';
const plate = (fill: string, edge: string, ...marks: string[]) => picture(200, 200, flat(hex, fill), line(inner, edge, 3), ...marks);
const strewn = (dice: Dice, count: number, make: (x: number, y: number) => string, far = 64) => Array.from({ length: count }, () => { const a = dice() * 6.283, d = Math.sqrt(dice()) * far; return make(r(100 + Math.cos(a) * d), r(100 + Math.sin(a) * d)); }).join('');
const pick = <T>(dice: Dice, of: readonly T[]): T => of[Math.floor(dice() * of.length)]!;
const grass = (colour: string) => (x: number, y: number) => cuts([x - 12, y - 11, x - 3, y + 5], [x + 12, y - 12, x + 3, y + 5], 4, 3.6, colour);
const flower = (x: number, y: number) => dot(x, y, 5.5, '#fffaf0') + dot(x, y, 2.4, '#d98a2b');

const own: Record<string, GroundArt> = {
  'ground.open': {
    lift: 0.1, chip: '#d8cf8c',
    tile: d => plate(pick(d, ['#cdd086', '#c6cb7d', '#d5d592', '#c9cc80']), '#a5ac5f', strewn(d, 5, grass('#8f9f4c')), d() < 0.5 ? strewn(d, 2, flower) : line(`M36 ${r(110 + d() * 20)}C76 ${r(92 + d() * 20)} 122 132 164 ${r(104 + d() * 16)}`, '#b3b366', 5)),
    props: [{ count: 1, size: 0.42, spread: 0.9, sway: 0.06, margin: 1.5, draw: d => picture(200, 130, cuts([34, 30, 84, 130], [170, 24, 116, 130], 6, 9, '#6f8a3e'), d() < 0.5 ? flower(60, 26) + flower(146, 30) : '') }],
  },
  'ground.brush': { ...groundOf('ground.brush'), tile: d => plate(pick(d, ['#86a24c', '#7f9c48', '#8ea953']), '#5b7a33', strewn(d, 9, grass('#4b6a30'))) },
  // A gate that has grown shut has to be found from the very top: nothing else on the page is so dark.
  'ground.bramble': { ...groundOf('ground.bramble'), tile: d => plate(pick(d, ['#5f4757', '#594152']), '#33222f', strewn(d, 9, (x, y) => line(`M${x - 14} ${y + 5}Q${x} ${y - 14} ${x + 14} ${y + 4}`, '#35232f', 5)), strewn(d, 4, (x, y) => dot(x, y, 5, '#d2456a'))) },
  'ground.ash': { ...groundOf('ground.ash'), tile: d => plate(pick(d, ['#8f8993', '#979099', '#88828d']), '#5f5863', strewn(d, 6, (x, y) => shape(`M${x - 12} ${y + 4}C${x - 9} ${y - 7} ${x + 9} ${y - 8} ${x + 13} ${y + 3}C${x + 7} ${y + 7} ${x - 7} ${y + 8} ${x - 12} ${y + 4}Z`, '#bdb7bd', 2, '#6d6671')), strewn(d, 5, (x, y) => line(`M${x - 8} ${y}L${x + 7} ${y - 5}`, '#2f2833', 5))) },
  'ground.water': { ...groundOf('ground.water'), tile: d => plate(pick(d, ['#2f88b0', '#2b80a8']), '#1f6a90', ...[56, 88, 120, 150].map((y, i) => line(`M${40 + (i % 2) * 14} ${y}q13 -13 26 0t26 0t26 0t26 0`, i % 2 ? '#7cc8dc' : '#1d6188', 5))) },
  'ground.stone': { ...groundOf('ground.stone'), tile: d => plate(pick(d, ['#a7a099', '#9d978f']), '#7d766e', strewn(d, 7, (x, y) => shape(`M${x - 11} ${y}L${x - 5} ${y - 10}L${x + 8} ${y - 7}L${x + 12} ${y + 3}Z`, '#7f8091', 3))) },
};

// ---- the three ways of knowing something, for any drawing, also for one nobody has thought of yet
const parts = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, k: number): string => { const [x, y] = [parts(a), parts(b)]; return `#${x.map((v, i) => r(v + (y[i]! - v) * k).toString(16).padStart(2, '0')).join('')}`; };
const light = (c: string): number => { const [red, green, blue] = parts(c); return (red! * 0.3 + green! * 0.59 + blue! * 0.11) / 255; };
const inked = (svg: string, to: (c: string) => string): string => svg.replace(/#[0-9a-f]{6}\b/gi, to);
/** As it is remembered: the ink has gone brown and the colours are nearly gone. */
export const faded = (svg: string, left = 0.16): string => inked(svg, c => mix(mix('#7a5c40', '#ecd9ae', Math.min(1, light(c) * 1.16)), c, left));
/** As somebody told of it: a pencil drawing. */
export const pencilled = (svg: string): string => inked(svg, c => mix('#77737f', '#f6f0e2', Math.min(1, light(c) ** 0.55 * 1.05)));

/** Ground that was seen on another day. It lies lower, and what stands on it does not move. */
const THEN = ' then';
export const remembered = (ground: string): string => ground + THEN;
const asNow = (id: string): GroundArt => own[id] ?? groundOf(id);
const old = (id: string, { light: _, ...art } = asNow(id)): GroundArt => ({
  // A fire that is only remembered lights nothing. So much colour is left that a meadow is no desert, and water no thicket.
  ...art, lift: art.lift - 0.03, tile: d => faded(art.tile(d), id === 'ground.open' ? 0.3 : id === 'ground.water' ? 0.42 : 0.34), paper: '#e2cda0', chip: '#cdb68a',
  // Small things and waves are only printed on it.
  props: id === 'ground.water' ? [] : art.props.filter(p => p.size > 0.45).map((p): Prop => ({ ...p, draw: d => faded(p.draw(d)), size: p.size * 0.72, sway: 0, glow: 0 })),
});
const book = new Map<string, GroundArt>(groundIds.flatMap(id => [[id, asNow(id)], [remembered(id), old(id)]]));
export const landIds: readonly string[] = [...book.keys()];
export const landOf = (id: string): GroundArt => book.get(id) ?? book.get(id.endsWith(THEN) ? remembered('ground.open') : 'ground.open')!;
export const isRemembered = (id: string): boolean => id.endsWith(THEN);

// ---- things
const tusk = (x: number, y: number, turn: number, size: number) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${shape('M-34 8C-20 22 14 20 30 -4C38 -16 38 -30 32 -40C26 -22 12 -10 -8 -8C-22 -8 -32 -4 -34 8Z', '#fff6df', 7)}${line('M-24 10C-8 16 12 10 24 -6', '#c9ab7c', 5)}</g>`;
/** A standing stone that boars rub against: one side worn smooth, bristles in every crack, and their tusks round its foot. */
const rubbingStone = (full: boolean) => picture(360, 380,
  `<ellipse cx="180" cy="346" rx="158" ry="32" fill="#8a5f3c"/><ellipse cx="180" cy="342" rx="120" ry="20" fill="#6d4630"/>`,
  shape('M92 352L78 210L98 104L146 34L206 18L254 66L272 190L276 352Z', '#8d93a6', 9), flat('M206 18L254 66L272 190L276 352L214 352L226 200L204 92Z', '#5b6178'),
  shape('M90 322L84 226C118 206 172 210 206 232L208 326C170 338 124 336 90 322Z', '#ecd7ac', 6), cuts([98, 244, 196, 254], [100, 308, 200, 312], 5, 5, '#b98c58', 4),
  line('M112 196L106 176M132 194L130 170M154 194L156 172M176 200L182 180M196 210L206 192', ink, 6), shape('M98 104L146 34L206 18L222 36C196 40 192 62 168 62C150 64 150 92 126 92C112 92 112 108 98 104Z', '#6f8f4a', 7), cuts([112, 126, 106, 168], [172, 84, 168, 158], 5, 6, ink, 4),
  ...(full ? [tusk(50, 322, -12, 1.5), tusk(136, 338, 14, 1.35), tusk(222, 336, -22, 1.5), tusk(318, 316, 24, 1.42)] : [line('M40 350C62 340 84 344 96 356M262 358C286 346 306 348 322 340', '#5b3b2a', 7)]));
/** The one tree that is climbed: a bare trunk with footholds cut into it, and above its crown a lookout with a flag nobody can miss. */
const lookout = () => picture(340, 700, `<ellipse cx="170" cy="680" rx="104" ry="18" fill="#6d4630"/>`,
  shape('M132 682L148 470L142 300L154 150L190 150L200 300L194 470L214 682L176 668Z', '#7a4a34', 9), flat('M174 150L190 150L200 300L194 470L214 682L176 668Z', '#4f2e2b'),
  // Footholds: pale new wood in dark bark, so that they are read as steps.
  ...[622, 560, 498, 436].map((y, i) => shape(`M${i % 2 ? 168 : 140} ${y}L${i % 2 ? 206 : 178} ${y - 5}L${i % 2 ? 204 : 176} ${y + 17}L${i % 2 ? 170 : 142} ${y + 21}Z`, '#f2cf8e', 6)),
  shape('M34 344C6 300 40 262 74 268C70 224 126 202 156 226C178 196 236 204 246 240C292 236 328 282 304 322C318 364 268 392 238 374C214 404 156 404 136 378C104 398 50 388 34 344Z', '#2f7f5e', 9), flat('M246 240C292 236 328 282 304 322C318 364 268 392 238 374C214 404 180 400 168 392C230 370 262 310 246 240Z', '#1f5b4b'), cuts([70, 290, 58, 346], [214, 250, 190, 330], 8, 6, '#7cc08d', 8),
  shape('M84 206L256 206L240 236L100 236Z', '#c98a4b', 8), shape('M92 206L92 158L248 158L248 206Z', '#e0a860', 8), line('M130 160L130 206M170 160L170 206M210 160L210 206', ink, 6),
  line('M170 158L170 22', ink, 15), line('M170 158L170 22', '#a5713f', 8), shape('M176 26C214 10 244 46 322 24L296 64L322 106C258 124 214 88 176 104Z', '#e8432e', 8), cuts([194, 40, 192, 92], [286, 44, 282, 96], 6, 5, '#8c1c22'), dot(170, 18, 12, '#ffd35c'));
/** A dam of stakes and clay across a stream; `full` while it holds the water back. */
const dam = (full: boolean) => { const stake = (x: number, top: number, lean = 0) => shape(`M${x - 13} 300L${x - 12 + lean} ${top + 22}L${x + lean} ${top}L${x + 12 + lean} ${top + 22}L${x + 13} 300Z`, '#a8713f', 7) + cuts([x - 5 + lean, top + 34, x - 6, 280], [x + 4 + lean, top + 34, x + 4, 280], 2, 4, ink); return picture(460, 320, ...(full
  ? [flat('M14 196C90 168 150 190 230 176C310 164 380 186 446 170L452 262L10 268Z', '#2f88b0'), line('M40 204q16 -13 32 0t32 0M300 190q16 -13 32 0t32 0t32 0', '#9ad8e6', 6), stake(54, 120), stake(112, 92), stake(172, 110), stake(232, 84), stake(292, 104), stake(350, 90), stake(408, 118), shape('M26 214C110 196 350 190 436 208L440 246C340 230 120 236 24 252Z', '#8a5f3c', 7), shape('M30 262C120 246 340 242 434 256L438 300L26 304Z', '#6d4630', 7), cuts([60, 222, 90, 236], [400, 214, 420, 230], 9, 4, '#4f2e2b'), line('M206 246C204 270 208 286 204 302M262 244C264 268 258 286 264 300', '#7cc8dc', 8)]
  : [flat('M10 300C110 262 340 262 450 300Z', '#c49a5e'), stake(54, 128), stake(112, 150, -18), shape('M150 300L196 232L214 246L178 300Z', '#a8713f', 7), shape('M262 300L330 214L350 230L296 300Z', '#a8713f', 7), stake(408, 122, 10), shape('M26 262C60 250 104 254 132 268L128 302L24 304Z', '#6d4630', 7), shape('M350 264C380 250 420 252 440 262L440 302L346 302Z', '#6d4630', 7), line('M150 292C190 282 262 282 330 292M170 306C220 298 270 298 316 306', '#9a6c3c', 6)])); };
/** A pool of pitch; `full` until it has burnt out. */
const pitchPool = (full: boolean) => picture(460, 300, `<ellipse cx="230" cy="216" rx="214" ry="76" fill="#6d4630"/><ellipse cx="230" cy="210" rx="196" ry="64" fill="${full ? '#1b1626' : '#57505c'}" stroke="${ink}" stroke-width="8"/>`, ...(full
  ? [flat('M70 196C110 166 200 152 268 158C200 166 130 184 104 214C88 212 76 206 70 196Z', '#4f4470'), flat('M300 236C340 234 378 224 394 208C392 232 352 250 306 250Z', '#3a3153'), ...[[186, 216, 24], [284, 196, 17], [240, 244, 13]].map(([x, y, s]) => shape(`M${x! - s!} ${y}C${x! - s!} ${y! - s! * 1.3} ${x! + s!} ${y! - s! * 1.3} ${x! + s!} ${y}C${x! + s! * 0.6} ${y! + s! * 0.4} ${x! - s! * 0.6} ${y! + s! * 0.4} ${x! - s!} ${y}Z`, '#2c2440', 6) + line(`M${x! - s! * 0.4} ${y! - s! * 0.5}q${s! * 0.3} ${-s! * 0.3} ${s! * 0.6} 0`, '#a79cc8', 4))]
  : [line('M92 212L150 196L204 222L262 194L318 224L372 204M204 222L214 256M262 194L250 168', ink, 7), shape('M150 180C130 150 168 132 150 100C186 118 184 150 170 180Z', '#a9a3ab', 5), shape('M290 176C274 140 310 126 296 92C330 112 330 148 312 176Z', '#c9c3c8', 5)]),
  // A torch somebody left: it says what this is good for.
  line('M392 226L412 60', ink, 17), line('M392 226L412 60', '#a5713f', 9), full ? shape('M400 66C388 44 404 32 410 8C432 30 436 50 424 68Z', '#4a3a30', 6) : shape('M402 66L406 44L414 52L422 40L424 68Z', '#2f2833', 6));
/** One pale cap on its stem, as wide as a shield; `bitten` after somebody liked it. */
const cap = (x: number, y: number, size: number, lean = 0, bitten = false) => `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${size})">${shape('M-15 0C-10 -24 -12 -46 -16 -66L16 -66C13 -44 14 -22 20 0C8 8 -6 8 -15 0Z', '#f4efe2', 6)}${cuts([-4, -58, -2, -6], [8, -58, 12, -8], 2, 3, '#a9a3b4')}${bitten
  ? shape('M-66 -62C-64 -108 -34 -132 -8 -134L2 -112L-12 -98L8 -86L-2 -70L14 -54C-16 -46 -52 -50 -66 -62Z', '#cfd6ef', 7)
  : shape('M-68 -60C-68 -112 -32 -138 0 -138C32 -138 68 -112 68 -60C40 -44 -40 -44 -68 -60Z', '#e6ecfb', 7) + flat('M20 -134C48 -126 68 -102 68 -60C52 -50 24 -48 0 -48C40 -68 46 -106 20 -134Z', '#9fabd8') + flat('M-58 -62C-30 -54 30 -54 58 -62C40 -50 -40 -50 -58 -62Z', '#6f79ad') + dot(-30, -96, 9, '#ffffff') + dot(2, -114, 7, '#ffffff') + dot(10, -82, 8, '#ffffff')}</g>`;
const moonRing = `<ellipse cx="230" cy="262" rx="206" ry="60" fill="#5d7c4a"/><ellipse cx="230" cy="258" rx="150" ry="36" fill="#87a35c"/>`;
const moonCap = () => picture(460, 330, moonRing, cap(150, 222, 0.66, -6), cap(302, 220, 0.7, 5), cap(226, 212, 0.6), cap(84, 272, 0.94, -8), cap(378, 270, 0.98, 8), cap(172, 302, 1.16, -3), cap(296, 306, 1.24, 4));
const moonEaten = () => picture(460, 330, `<ellipse cx="230" cy="262" rx="206" ry="60" fill="#5a3f33"/><ellipse cx="230" cy="256" rx="160" ry="38" fill="#7a5844"/>`, cuts([60, 262, 96, 284], [380, 240, 420, 262], 9, 6, '#3c2822', 8), cap(146, 232, 0.6, 24, true), cap(318, 262, 0.9, -38, true), cap(118, 286, 0.86, -56, true),
  ...[[196, 262], [250, 284], [366, 282], [214, 300]].map(([x, y]) => flat(`M${x! - 20} ${y}C${x! - 16} ${y! - 14} ${x! + 4} ${y! - 16} ${x! + 22} ${y! - 3}ZM${x! - 20} ${y! + 4}L${x! + 22} ${y! + 1}C${x! + 6} ${y! + 15} ${x! - 14} ${y! + 15} ${x! - 20} ${y! + 4}Z`, '#2c1b1a')));
const moonCut = () => picture(460, 330, moonRing, ...[[150, 226], [302, 224], [226, 214], [72, 262], [390, 260], [172, 296], [296, 298]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="17" ry="9" fill="#f4efe2" stroke="${ink}" stroke-width="6"/>${line(`M${x! - 12} ${y! + 6}L${x! - 14} ${y! + 18}M${x! + 12} ${y! + 6}L${x! + 14} ${y! + 18}`, ink, 6)}`), cuts([44, 292, 52, 316], [420, 286, 412, 312], 9, 5, '#47633a', 4));
/** The hole a star makes, with the earth it has thrown up; `inside` lies at its bottom, before the near rim. */
const crater = (...inside: string[]) => picture(460, 330, shape('M20 236L58 196L92 206L122 168L168 184L206 156L250 176L296 154L332 182L372 170L402 206L440 222L446 276C360 322 100 322 16 276Z', '#8a5f3c', 8), `<ellipse cx="230" cy="240" rx="164" ry="52" fill="#2b1a26"/><ellipse cx="230" cy="252" rx="130" ry="36" fill="#4a2f33"/>`, ...inside,
  shape('M16 262C60 250 78 282 128 284C176 294 290 296 338 284C380 280 404 250 446 260L440 286C350 324 104 324 20 286Z', '#a9774a', 7), cuts([60, 280, 84, 298], [392, 278, 372, 298], 9, 4.5, '#5b3b2a', 4));
const star = (hot: boolean) => shape('M152 250L146 196L176 150L222 124L282 136L316 182L312 246L270 268L192 268Z', hot ? '#4b5a8f' : '#4a4658', 9) + flat('M222 124L282 136L316 182L312 246L270 268L232 268C262 220 262 166 222 124Z', hot ? '#2c3566' : '#2e2b3c') + line('M176 150L214 184L196 226L232 262M214 184L262 170L296 196M262 170L256 136', hot ? '#8fe0ff' : '#6d6980', hot ? 11 : 6) + (hot ? line('M176 150L214 184L196 226L232 262M214 184L262 170L296 196', '#f2fdff', 4) : '');
const fallenStar = () => crater(flat('M104 244C110 140 160 84 230 84C300 84 350 140 356 244Z', '#8fe0ff').replace('/>', ' opacity=".28"/>'), star(true)).replace('</svg>', line('M104 130C92 106 96 82 112 64M138 92C130 74 134 56 146 44M356 130C368 106 364 82 348 64M322 92C330 74 326 56 314 44', '#8fe0ff', 9) + flat('M230 6L240 38L272 48L240 58L230 90L220 58L188 48L220 38Z', '#f2fdff') + line('M230 6L240 38L272 48L240 58L230 90L220 58L188 48L220 38Z', ink, 6) + '</svg>');
/** What was in it is gone, and who took it has left hair and a hollow. */
const coldStar = () => crater(star(false), flat('M168 146C196 168 262 170 296 152L282 134L222 122Z', '#77738a'), cuts([120, 222, 148, 232], [126, 250, 158, 254], 4, 5, '#d9b98c', 6), cuts([326, 214, 348, 226], [322, 246, 346, 254], 4, 5, '#d9b98c', -6));
const starHole = () => crater(shape('M170 262L186 236L206 262ZM232 270L246 246L268 268ZM290 256L300 236L318 254Z', '#4a4658', 5), line('M340 236L398 120', ink, 18), line('M340 236L398 120', '#a5713f', 9), shape('M356 108C382 92 418 104 436 132C412 126 388 124 366 130Z', '#c3ccd2', 6));
/** Half dead: leaves on one side, and all of its weight over the way. */
const oak = () => picture(460, 640, `<ellipse cx="170" cy="618" rx="120" ry="18" fill="#6d4630"/>`, shape('M104 622C132 560 126 470 138 396C146 340 186 290 236 250L268 274C226 318 204 364 204 424C204 498 210 566 244 622L204 606L170 626L140 604Z', '#6d4630', 9), flat('M196 300L236 250L268 274C226 318 204 364 204 424C204 498 210 566 244 622L204 606C178 520 176 380 196 300Z', '#432b2a'),
  shape('M142 400C104 372 84 322 86 262L66 222L92 236L96 196L112 240C118 296 138 334 166 350Z', '#6d4630', 8), line('M88 262L58 250M104 222L124 196', ink, 9), shape('M222 262C236 214 246 168 236 110L262 74L262 122L292 96L272 148C276 196 274 236 262 276Z', '#6d4630', 8),
  shape('M236 268C226 222 268 190 304 202C316 162 382 158 400 196C444 196 460 250 430 278C440 318 394 344 362 326C338 356 282 346 274 314C250 314 236 292 236 268Z', '#5f8a3c', 9), flat('M400 196C444 196 460 250 430 278C440 318 394 344 362 326C338 356 300 350 286 334C350 326 400 276 400 196Z', '#3d6231'), cuts([262, 250, 252, 290], [392, 220, 380, 296], 8, 6, '#a9c46c', 8),
  cuts([146, 430, 142, 560], [186, 420, 188, 580], 4, 6, ink, 4), shape('M150 470C160 452 182 456 186 474C188 498 176 512 162 510C150 506 144 490 150 470Z', '#2b1d22', 6));
const oakDown = () => picture(460, 320, `<ellipse cx="230" cy="276" rx="214" ry="30" fill="#6d4630"/>`, shape('M18 214L52 196L44 232L64 262L30 270C12 256 8 232 18 214Z', '#432b2a', 7), shape('M44 200C120 176 200 190 268 176L286 226C210 246 130 262 56 262C40 244 36 222 44 200Z', '#6d4630', 9), flat('M52 236C130 236 210 222 278 204L286 226C210 246 130 262 56 262Z', '#432b2a'), cuts([78, 206, 120, 200], [84, 250, 130, 244], 4, 5, ink),
  shape('M176 190C172 160 152 142 128 130L160 136L166 112L180 142C194 156 202 172 204 188Z', '#6d4630', 7), shape('M252 196C240 150 282 116 320 130C336 92 400 92 412 132C452 138 464 190 436 214C442 254 396 276 366 258C338 286 284 274 280 242C262 234 252 216 252 196Z', '#5f8a3c', 9), flat('M412 132C452 138 464 190 436 214C442 254 396 276 366 258C338 286 300 278 288 262C360 256 410 210 412 132Z', '#3d6231'), cuts([278, 190, 270, 226], [400, 158, 390, 226], 8, 6, '#a9c46c', 7));
/** Four rows somebody has planted; `full` until they are cut. */
const herbs = (full: boolean) => picture(460, 300, `<ellipse cx="230" cy="220" rx="214" ry="66" fill="#6d4630"/><ellipse cx="230" cy="214" rx="194" ry="54" fill="#8a5f3c"/>`, line('M60 206C150 186 310 186 400 206M44 236C150 214 310 214 416 236', '#5b3b2a', 7),
  ...[[96, 200], [168, 188], [240, 186], [312, 190], [376, 204], [76, 240], [150, 232], [230, 230], [310, 234], [390, 246]].map(([x, y], i) => (full
    ? shape(`M${x} ${y}C${x! - 40} ${y! - 18} ${x! - 38} ${y! - 52} ${x! - 20} ${y! - 66}C${x! - 14} ${y! - 46} ${x! - 6} ${y! - 34} ${x} ${y! - 26}C${x! + 2} ${y! - 52} ${x! + 12} ${y! - 76} ${x! + 30} ${y! - 78}C${x! + 42} ${y! - 46} ${x! + 30} ${y! - 14} ${x} ${y}Z`, i % 2 ? '#4f9a63' : '#7cb05c', 6) + (i % 3 ? '' : dot(x! - 20, y! - 68, 11, ink) + dot(x! - 20, y! - 68, 7, '#c79bd9'))
    : line(`M${x! - 10} ${y}L${x! - 14} ${y! - 16}M${x} ${y}L${x} ${y! - 20}M${x! + 10} ${y}L${x! + 15} ${y! - 15}`, '#4f7a4a', 6))), shape('M20 176L32 172L36 262L22 264Z', '#a8713f', 5), shape('M424 172L436 176L438 264L424 262Z', '#a8713f', 5));
/** A rock with a red line in it; `full` while the line is there. */
const ore = (full: boolean) => picture(460, 420, `<ellipse cx="230" cy="392" rx="206" ry="22" fill="#6d4630"/>`, shape('M28 392L52 246L116 196L150 92L230 40L304 84L338 176L404 238L434 392Z', '#8d8b98', 9), flat('M230 40L304 84L338 176L404 238L434 392L268 392C312 300 306 150 230 40Z', '#5b5967'), cuts([78, 260, 66, 372], [150, 130, 132, 220], 5, 6, '#c9c6cf', 4),
  full ? line('M118 300L176 262L204 286L262 212L300 236L344 196', ink, 40) + line('M118 300L176 262L204 286L262 212L300 236L344 196', '#c8452e', 25) + line('M124 292L176 256L206 278L262 206L302 228', '#ff9a5c', 7) + [[150, 274], [236, 244], [318, 214]].map(([x, y]) => shape(`M${x} ${y! - 20}L${x! + 7} ${y! - 6}L${x! + 20} ${y}L${x! + 7} ${y! + 6}L${x} ${y! + 20}L${x! - 7} ${y! + 6}L${x! - 20} ${y}L${x! - 7} ${y! - 6}Z`, '#ffe08a', 4)).join('')
    : shape('M112 312L150 244L214 232L262 190L330 196L352 262L312 322L206 346L140 342Z', '#2b2733', 8) + cuts([150, 262, 168, 320], [300, 216, 312, 290], 6, 5, '#5b5967'), shape('M40 392L64 350L108 346L130 392Z', full ? '#8d8b98' : '#6e6c7a', 7), shape('M330 392L352 358L396 364L412 392Z', '#6e6c7a', 7));
/** White plates where the water has been; `full` until they are scraped off. */
const salt = (full: boolean) => picture(460, 280, `<ellipse cx="230" cy="206" rx="214" ry="62" fill="#b99c62"/><ellipse cx="230" cy="202" rx="196" ry="50" fill="${full ? '#dfe6ee' : '#cdb684'}"/>`, ...(full
  ? [shape('M70 196L112 150L176 160L190 206L128 226Z', '#ffffff', 7), flat('M112 150L176 160L190 206L128 226Z', '#cfdbe8'), shape('M196 176L236 120L306 132L318 188L252 206Z', '#ffffff', 7), flat('M236 120L306 132L318 188L252 206Z', '#cfdbe8'), shape('M310 206L342 164L396 176L398 216L350 232Z', '#ffffff', 7), flat('M342 164L396 176L398 216L350 232Z', '#cfdbe8'), line('M150 236L176 246L214 238M262 238L300 246', '#8fa3ba', 5)]
  : [cuts([80, 186, 150, 214], [300, 176, 380, 206], 9, 5, '#8f7443', 8), line('M312 210L372 96', ink, 17), line('M312 210L372 96', '#a5713f', 9), shape('M350 92L372 70L410 92L396 118Z', '#c3ccd2', 6)]));
/** A wagon on three wheels; `full` while its cover is still tied down. */
const wagon = (full: boolean) => { const wheel = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#a5713f" stroke="${ink}" stroke-width="8"/><circle cx="${x}" cy="${y}" r="${r - 15}" fill="#6d4630"/>${line(`M${x - r + 8} ${y}L${x + r - 8} ${y}M${x} ${y - r + 8}L${x} ${y + r - 8}`, '#d9b98c', 7)}${dot(x, y, 10, ink)}`; return picture(480, 400, `<ellipse cx="240" cy="372" rx="210" ry="20" fill="#6d4630"/>`, wheel(360, 268, 40), shape('M58 234L410 190L424 262L76 312Z', '#a8713f', 9), line('M66 262L418 216M72 288L421 240', '#5b3b2a', 6),
  full ? shape('M76 236C84 130 150 88 236 82C330 74 392 110 404 192Z', '#e9dcc0', 9) + flat('M236 82C330 74 392 110 404 192L270 210C288 160 276 112 236 82Z', '#b9a27a') + line('M150 110C168 148 170 190 164 226M246 84C268 126 272 170 268 212M330 94C350 126 354 160 350 200', '#8f2440', 8)
    : line('M84 234C90 140 150 96 180 100M196 220C196 140 226 96 262 92M318 204C322 140 342 112 370 120', '#8f7443', 9) + shape('M96 236L150 226L156 262L102 270Z', '#6d4630', 6),
  wheel(138, 312, 54), shape('M404 262L452 352L436 360L392 274Z', '#a8713f', 7), shape('M300 372C300 340 356 336 366 366Z', '#a5713f', 7)); };
/** Every thing in every state it can be in, as the land names it. */
const things: Record<string, Record<string, () => string>> = {
  'thing.rubbing-stone': { 'Tusks lie around it': () => rubbingStone(true), Bare: () => rubbingStone(false) },
  'thing.lookout': { 'It can be climbed': lookout },
  'thing.dam': { 'It holds': () => dam(true), Broken: () => dam(false) },
  'thing.pitch-pool': { Still: () => pitchPool(true), 'Burnt out': () => pitchPool(false) },
  'thing.herb-bed': { 'In leaf': () => herbs(true), Cut: () => herbs(false) },
  'thing.ore-vein': { 'It glitters': () => ore(true), Spent: () => ore(false) },
  'thing.salt-crust': { White: () => salt(true), 'Scraped off': () => salt(false) },
  'thing.lost-wagon': { 'Still loaded': () => wagon(true), Empty: () => wagon(false) },
  'thing.old-oak': { 'It leans': oak, Felled: oakDown },
  'thing.moon-cap': { 'Full grown': moonCap, Eaten: moonEaten, Cut: moonCut },
  'thing.fallen-star': { 'Still warm': fallenStar, Cold: coldStar, 'A hole in the ground': starHole },
};
/** How much taller than a figure a thing stands. */
const tall: Record<string, number> = { 'thing.lookout': 1.75, 'thing.old-oak': 1.5 };
export const tallOf = (id: string): number => tall[id] ?? 1;
/** A thing of the land, as it is. One without a drawing is a mistake in the content or here, so it is said aloud. */
export function thingPicture(id: string, state: string | null): string {
  const draw = things[id]?.[state ?? ''];
  if (!draw) throw new Error(`There is no drawing for '${id}' in the state '${state}'.`);
  return draw();
}

const flag = () => picture(200, 380, `<ellipse cx="62" cy="364" rx="44" ry="12" fill="#6d4630"/>`, line('M62 362L62 24', ink, 17), line('M62 362L62 24', '#a5713f', 9), shape('M68 32C106 18 130 52 184 34L164 78L186 122C138 140 108 106 68 122Z', '#1f8c7c', 8), cuts([84, 46, 82, 108], [150, 56, 148, 112], 6, 4, '#0e4c4b'), dot(62, 22, 12, '#e6ab2f'));
/** What stands on the page beside creatures: it is cut, lit and pointed at as they are. */
export const standing = (draw: () => string): FigureArt => ({ draw, size: 1, hover: 0, poses: { rest: {} }, face: [0, 0, 300], sway: {}, wears: {}, grand: 1, veils: [] });
export const thingArt = (id: string, state: string | null): FigureArt => standing(() => thingPicture(id, state));
export const campArt = standing(tent), goalArt = standing(flag);

// ---- light from morning to night
type Light = Omit<PlaceMood, 'name' | 'far' | 'heaven' | 'window'>;
const day: Light = { sun: '#fff0d4', power: 3.3, from: [-9, 15, 8], sky: '#c6d8fb', ground: '#8d7148', fill: 1.35, rim: '#a8c4ff', shade: '#4a4268', candle: 1.2 };
export const hoursOfLand: Readonly<Record<'morning' | 'evening' | 'night', Light>> = {
  morning: day,
  evening: { ...day, sun: '#ffd8a2', power: 3.2, from: [-15, 9, 6], sky: '#cdcce8', ground: '#8d6a45', fill: 1.3, shade: '#46385f', candle: 1.8 },
  night: { ...day, sun: '#8ea4ff', power: 1.1, from: [7, 14, 8], sky: '#5566c0', ground: '#33264a', fill: 0.75, rim: '#7c9bff', shade: '#12123a', candle: 3 },
};
/** The light between two hours, `k` of the way. */
export function between(a: Light, b: Light, k: number): Light {
  const n = (x: number, y: number) => x + (y - x) * k, c = (x: string, y: string) => mix(x, y, k);
  return { ...a, sun: c(a.sun, b.sun), power: n(a.power, b.power), from: [n(a.from[0], b.from[0]), n(a.from[1], b.from[1]), n(a.from[2], b.from[2])], sky: c(a.sky, b.sky), ground: c(a.ground, b.ground), fill: n(a.fill, b.fill), rim: c(a.rim, b.rim), shade: c(a.shade, b.shade), candle: n(a.candle, b.candle) };
}

// ---- signs for the edge of the page, 64 x 64
const I = 'currentColor', P = 'var(--cut, #fdf5e3)', sign = (...content: string[]) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${content.join('')}</svg>`, bar = (d: string, w = 6) => line(d, I, w);
const signs = {
  effort: sign(flat('M18 4L40 4L40 30C44 38 60 38 60 50L60 56L14 56L14 40Z', I), flat('M12 58L62 58L62 63L12 63Z', I), cuts([22, 12, 36, 12], [22, 28, 36, 28], 3, 2, P)),
  night: sign(flat('M40 4C22 6 10 18 10 34C10 50 24 62 40 60C48 59 54 55 58 49C40 52 28 42 28 28C28 18 32 10 40 4Z', I), dot(50, 20, 4, I)),
  camp: sign(flat('M30 6L36 6L62 58L2 58Z', I), flat('M32 26L42 58L22 58Z', P), bar('M33 8L33 2', 4)),
  sight: sign(flat('M2 32C14 14 50 14 62 32C50 50 14 50 2 32Z', I), dot(32, 32, 11, P), dot(32, 32, 6, I)),
  told: sign(flat('M6 8L58 8L58 42L34 42L20 58L20 42L6 42Z', I), cuts([14, 18, 50, 18], [14, 32, 42, 32], 3, 2.4, P)),
  creep: sign(flat('M6 50C10 34 24 28 38 30C40 20 52 18 58 26C62 32 60 40 52 42L50 54L42 54L42 46L24 48L22 56L14 56L14 50Z', I), dot(51, 29, 2.6, P), bar('M4 60L60 60', 4)),
  climb: sign(bar('M20 62L20 4M44 62L44 4M20 16L44 16M20 30L44 30M20 44L44 44M20 58L44 58', 6)),
  fire: sign(flat('M32 62C14 62 6 48 12 34C16 24 26 20 24 4C38 12 42 22 40 32C46 30 48 24 46 18C58 30 60 62 32 62Z', I), flat('M32 58C24 58 22 50 26 44C30 40 32 36 32 30C40 38 42 58 32 58Z', P)),
  again: sign(flat('M8 26L34 26L34 12L60 34L34 56L34 42L8 42Z', I)),
  halt: sign(flat('M14 12L26 12L26 52L14 52ZM38 12L50 12L50 52L38 52Z', I)),
  page: sign(flat('M4 12L22 6L42 14L60 8L60 52L42 58L22 50L4 56Z', I), line('M22 10L22 48M42 16L42 54', P, 3)),
  bag: sign(flat('M14 24L50 24L58 58L6 58Z', I), bar('M22 26C22 4 42 4 42 26', 5), flat('M26 34L38 34L38 42L26 42Z', P)),
  rise: sign(bar('M32 10L32 54M10 32L54 32', 9)), sink: sign(bar('M10 32L54 32', 9)),
  hero: sign(flat('M32 4C48 4 54 16 54 30L54 44L42 60L38 40L46 32L46 26L34 24L34 62L30 62L30 24L18 26L18 32L26 40L22 60L10 44L10 30C10 16 16 4 32 4Z', I)),
  tree: sign(flat('M32 2C44 2 50 10 48 18C58 20 62 30 54 38C48 46 40 44 36 42L36 54L44 62L20 62L28 54L28 42C24 44 16 46 10 38C2 30 6 20 16 18C14 10 20 2 32 2Z', I)),
  book: sign(flat('M4 12C14 6 24 8 30 14L30 58C24 52 14 50 4 54ZM60 12C50 6 40 8 34 14L34 58C40 52 50 50 60 54Z', I), cuts([10, 20, 24, 22], [10, 40, 24, 42], 3, 2, P)),
  next: sign(flat('M16 8L50 32L16 56L24 32Z', I)),
  dry: sign(dot(32, 22, 12, I), bar('M32 2L32 4M12 22L14 22M50 22L52 22M17 8L19 10M47 8L45 10', 5), bar('M4 46q7 -8 14 0t14 0t14 0t14 0M12 60q7 -8 14 0t14 0t14 0', 5)),
  wet: sign(flat('M16 40C4 40 2 24 14 22C14 6 38 2 44 16C58 14 64 30 54 38C52 40 50 40 48 40Z', I), bar('M16 48L12 60M32 48L28 60M48 48L44 60', 6)),
  // How somebody out there takes to us: each is a shape of its own, so that none needs a colour.
  eager: sign(flat('M32 60C8 42 2 30 4 18C8 2 26 2 32 16C38 2 56 2 60 18C62 30 56 42 32 60Z', I)),
  open: sign('<circle cx="32" cy="32" r="21" fill="none" stroke="currentColor" stroke-width="10"/>'),
  wary: sign(flat('M8 2C20 8 26 18 28 26L36 26C38 18 44 8 56 2C60 18 54 32 48 36C50 50 42 62 32 62C22 62 14 50 16 36C10 32 4 18 8 2Z', I), dot(24, 42, 4, P), dot(40, 42, 4, P)),
  hostile: sign(flat('M2 6L62 6L62 20L54 38L46 20L39 32L32 20L25 32L18 20L10 38L2 20Z', I), flat('M4 60L60 60L60 52L52 40L45 52L38 42L32 52L26 42L19 52L12 40L4 52Z', I)),
  omen: sign(flat('M2 52L16 36C18 20 30 10 42 12C46 4 58 6 58 16L64 21L56 25C55 42 44 50 32 50L30 62L24 62L25 50L18 49Z', I), dot(50, 16, 3, P)),
  fortune: sign(flat('M32 1L40 24L63 32L40 40L32 63L24 40L1 32L24 24Z', I)),
  home: sign(flat('M2 58C2 24 16 8 32 8C48 8 62 24 62 58Z', I), flat('M20 58C20 40 25 32 32 32C39 32 44 40 44 58Z', P)),
  track: sign('<path transform="translate(0 -2) scale(.58)" d="M6 30C-2 20 2 5 18 6C36 8 54 20 64 30ZM6 34L64 34C54 44 36 56 18 58C2 59 -2 44 6 34Z" fill="currentColor"/><path transform="translate(26 29) scale(.58)" d="M6 30C-2 20 2 5 18 6C36 8 54 20 64 30ZM6 34L64 34C54 44 36 56 18 58C2 59 -2 44 6 34Z" fill="currentColor"/>'),
  day: sign(dot(32, 32, 13, I), bar('M32 4L32 12M32 52L32 60M4 32L12 32M52 32L60 32M12 12L18 18M46 46L52 52M52 12L46 18M12 52L18 46', 5)),
} as const;
export type LandSign = keyof typeof signs;
export const landSign = (name: LandSign): string => signs[name];
