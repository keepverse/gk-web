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
/** Something nobody has drawn yet: a heap under a flag that asks. */
const unknown = () => picture(300, 380, line('M150 352L150 40', ink, 16), line('M150 352L150 40', '#a5713f', 8), shape('M156 44L276 62L250 112L276 160L156 152Z', '#e6ab2f', 8), line('M190 84C192 66 226 66 224 90C222 104 206 104 206 118', ink, 10), dot(206, 136, 6.5, ink),
  shape('M44 356L66 300L112 282L134 246L186 250L206 290L244 306L262 356Z', '#9a9aa8', 9), flat('M186 250L206 290L244 306L262 356L190 356L176 300Z', '#666a7e'), cuts([78, 306, 72, 346], [146, 262, 148, 346], 5, 6, ink));
const things: Record<string, (full: boolean) => string> = { 'thing.rubbing-stone': rubbingStone, 'thing.lookout': lookout, 'thing.dam': dam, 'thing.pitch-pool': pitchPool };
/** How much taller than a figure a thing stands. */
const tall: Record<string, number> = { 'thing.lookout': 1.75 };
export const tallOf = (id: string): number => tall[id] ?? 1;
/** A thing of the land. `full` while something can still be done with it. */
export const thingPicture = (id: string, full: boolean): string => (things[id] ?? unknown)(full);

const flag = () => picture(200, 380, `<ellipse cx="62" cy="364" rx="44" ry="12" fill="#6d4630"/>`, line('M62 362L62 24', ink, 17), line('M62 362L62 24', '#a5713f', 9), shape('M68 32C106 18 130 52 184 34L164 78L186 122C138 140 108 106 68 122Z', '#1f8c7c', 8), cuts([84, 46, 82, 108], [150, 56, 148, 112], 6, 4, '#0e4c4b'), dot(62, 22, 12, '#e6ab2f'));
/** What stands on the page beside creatures: it is cut, lit and pointed at as they are. */
const standing = (draw: () => string): FigureArt => ({ draw, size: 1, hover: 0, poses: { rest: {} }, face: [0, 0, 300], sway: {}, wears: {}, grand: 1, veils: [] });
export const thingArt = (id: string, full: boolean): FigureArt => standing(() => thingPicture(id, full));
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
  day: sign(dot(32, 32, 13, I), bar('M32 4L32 12M32 52L32 60M4 32L12 32M52 32L60 32M12 12L18 18M46 46L52 52M52 12L46 18M12 52L18 46', 5)),
} as const;
export type LandSign = keyof typeof signs;
export const landSign = (name: LandSign): string => signs[name];
