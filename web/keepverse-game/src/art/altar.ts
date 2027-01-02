import { cuts, dot, flat, line, part, picture, shape, type Inks } from './draw.ts';
import { figureOf, inksOf } from './figures.ts';

type Dice = () => number;
const ink = '#1b1830', wood = '#7a4f34', woodLight = '#a9774a', bark = '#4a2f2a', gold = '#e6ab2f', red = '#8c2740', deep = '#5c1230', r = Math.round;

/** How rare somebody is, as light and as a seal. The colour comes first and the face after it, so the order has to be told from
 *  the seal too, for eyes that do not tell colours: every rung has one ray more. */
export interface RungArt { rank: number; ink: string; /** The light behind the linen: its heart, what it gives, and where it ends. */ light: readonly [string, string, string]; /** Rays, 0 to 1. */ rays: number }
const rungs: Record<string, RungArt> = {
  Chaff: { rank: 1, ink: '#9a7844', light: ['#fff0c4', '#f0b95e', '#8a4a34'], rays: 0 },
  Sprout: { rank: 2, ink: '#6f8f3c', light: ['#fbffd6', '#bcd063', '#4f6130'], rays: 0 },
  Grafted: { rank: 3, ink: '#4a8a4e', light: ['#efffda', '#86c86a', '#2a5a3c'], rays: 0.1 },
  Cultivated: { rank: 4, ink: '#1f8f7c', light: ['#e6fff4', '#58d0b0', '#0f5450'], rays: 0.16 },
  Fused: { rank: 5, ink: '#2f7fbd', light: ['#e6f8ff', '#62b8ee', '#174a7a'], rays: 0.24 },
  Chimeric: { rank: 6, ink: '#5f58cc', light: ['#ece9ff', '#8f8af2', '#2e2a7c'], rays: 0.32 },
  Heirloom: { rank: 7, ink: '#9a45bb', light: ['#fdeaff', '#c77df2', '#4a1f74'], rays: 0.45 },
  Firstseed: { rank: 8, ink: '#cf3f72', light: ['#fff0f4', '#ff86aa', '#7c1a46'], rays: 0.6 },
  Sunwoven: { rank: 9, ink: '#d98a12', light: ['#ffffff', '#ffdf7a', '#d85a1c'], rays: 1 },
  Almanac: { rank: 10, ink: '#3d3a5c', light: ['#ffffff', '#e8f4ff', '#8a7bff'], rays: 1 },
};
export const rungArtOf = (id: string): RungArt => rungs[id] ?? rungs.Chaff!;
/** A seal with as many rays as its rung has steps. */
export function rungSeal(id: string): string {
  const { rank, ink: of, light } = rungArtOf(id), xy = (a: number, k: number) => `${r(50 + Math.sin(a) * k)} ${r(50 - Math.cos(a) * k)}`;
  return picture(100, 100, ...Array.from({ length: rank }, (_, i) => { const a = (i / rank) * 6.2832, w = Math.min(0.34, 2 / rank); return shape(`M${xy(a - w, 27)}L${xy(a, 48)}L${xy(a + w, 27)}Z`, of, 4); }), `<circle cx="50" cy="50" r="27" fill="${of}" stroke="${ink}" stroke-width="5"/><circle cx="50" cy="50" r="17" fill="${light[1]}"/><circle cx="45" cy="45" r="6" fill="${light[0]}"/>`);
}

/** One soul: a small flame that leans. */
export const soul = (fill = '#9fe6d6', core = '#f2fff9'): string => picture(64, 64, flat('M34 2C38 16 54 24 54 42C54 54 44 62 32 62C20 62 10 54 10 42C10 32 18 28 20 18C26 22 28 26 28 32C34 26 36 14 34 2Z', fill), flat('M33 30C36 38 43 40 43 48C43 54 38 58 32 58C26 58 21 54 21 48C21 42 25 40 26 36C29 38 31 38 33 30Z', core));

/** The gate where the dead are set down: two posts, a roof, a beam to hang a sheet from. The opening is 640 wide and 424 high, from
 *  (130, 176). The bell hangs apart, so that it can ring. */
export const GATE = { width: 900, height: 620, left: 130, right: 770, top: 176, floor: 600 } as const;
export function lychgate(dice: Dice): string {
  // Tiles along one slope, the lower row first, so that each lies over the one below it.
  const tiles = (way: 1 | -1, tone: readonly [string, string, string]) => {
    const at = (u: number, v: number) => `${r(450 + way * (u * (412 - 26 * v)))} ${r(4 + u * 146 + v * (48 - 14 * u))}`;
    let out = '';
    for (const [v1, v2] of [[0.52, 1.06], [-0.04, 0.6]] as const) for (let i = 0; i < 13; i++) { const a = (i + (v1 > 0 ? 0 : 0.5)) / 13, b = Math.min(1.02, a + 1 / 13); if (a < 1) out += shape(`M${at(a, v1)}L${at(b, v1)}L${at(b, v2)}Q${at((a + b) / 2, v2 + 0.16)} ${at(a, v2)}Z`, tone[Math.floor(dice() * 3)]!, 4); }
    return out;
  };
  const post = (x: number) => shape(`M${x - 30} 150L${x + 30} 150L${x + 34} 604L${x - 34} 604Z`, wood, 6) + flat(`M${x + 6} 153L${x + 27} 153L${x + 31} 601L${x + 8} 601Z`, bark) + cuts([x - 20, 190, x - 22, 360], [x + 2, 180, x + 2, 420], 3, 4, ink, 3) + cuts([x - 22, 400, x - 24, 590], [x + 4, 440, x + 4, 590], 3, 4, ink, -3)
    + shape(`M${x - 42} 560L${x + 42} 560L${x + 48} 606L${x - 48} 606Z`, '#6b6880', 6) + cuts([x - 30, 570, x - 32, 598], [x + 24, 570, x + 30, 598], 5, 3.5, '#3b3850') + shape(`M${x - 40} 236L${x + 40} 236L${x + 40} 254L${x - 40} 254Z`, gold, 5);
  const brace = (x: number, way: 1 | -1) => shape(`M${x} 300C${x + 20 * way} 250 ${x + 50 * way} 214 ${x + 104 * way} 190L${x + 104 * way} 172L${x + 70 * way} 172C${x + 30 * way} 196 ${x + 8 * way} 236 ${x} 268Z`, woodLight, 5) + cuts([x + 12 * way, 262, x + 40 * way, 214], [x + 24 * way, 256, x + 76 * way, 196], 2, 4, bark);
  return picture(GATE.width, GATE.height,
    part('posts', [450, 620], 0, post(100), post(800), brace(130, 1), brace(770, -1)),
    part('roof', [450, 620], 1.2,
      // The gable is open, and the bell hangs in it.
      shape('M450 6L862 150L838 182L450 52L62 182L38 150Z', red, 6), tiles(-1, [red, '#a33a50', '#96304a']), tiles(1, [deep, '#7a2038', '#6c1a35']),
      shape('M450 58L704 148L196 148Z', '#2a1a2c', 6), cuts([300, 142, 440, 74], [600, 142, 462, 74], 6, 4, '#4a3040'),
      shape('M36 140L864 140L864 182L36 182Z', wood, 6), flat('M39 164L861 164L861 179L39 179Z', bark), cuts([70, 148, 190, 148], [690, 156, 830, 156], 6, 3.5, ink),
      // Carved along the beam: a row of those who went through.
      ...Array.from({ length: 11 }, (_, i) => { const x = 110 + i * 68; return dot(x, 152, 6, gold) + flat(`M${x - 8} 172C${x - 8} 158 ${x + 8} 158 ${x + 8} 172Z`, gold); }),
      shape('M436 -12L464 -12L458 22L442 22Z', gold, 5), dot(450, -18, 9, gold)),
  );
}
export const bell = (): string => picture(120, 130, line('M60 0L60 24', ink, 9), shape('M60 14C92 18 90 60 98 92L110 106L10 106L22 92C30 60 28 18 60 14Z', gold, 6), flat('M60 14C92 18 90 60 98 92L110 106L62 106Z', '#b07a1c'), line('M24 88L96 88', ink, 4), cuts([40, 34, 34, 82], [54, 28, 52, 84], 3, 3.6, '#fff0b8'), shape('M50 108C50 124 70 124 70 108Z', bark, 5));

/** The step under the gate, and the ground before it: pale stone worn by feet. */
export function threshold(dice: Dice): string {
  const n = 36, rim = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, k = 1 - dice() * 0.06; return `${i ? 'L' : 'M'}${r(600 + Math.cos(a) * 585 * k)} ${r(300 + Math.sin(a) * 285 * k)}`; }).join('') + 'Z';
  let marks = '';
  for (let row = 0; row < 7; row++) for (let i = 0; i < 9; i++) { const y = 70 + row * 68, x = 120 + i * 112 + (row % 2) * 56; if (Math.hypot((x - 560) / 540, (y - 270) / 250) < 0.94) { const w = 46 + dice() * 9, t = 26 + dice() * 6; marks += shape(`M${r(x - w)} ${r(y - t)}L${r(x + w - dice() * 8)} ${r(y - t + dice() * 6)}L${r(x + w)} ${r(y + t)}L${r(x - w + dice() * 8)} ${r(y + t - dice() * 5)}Z`, ['#6d6a86', '#7b7894', '#625f7c'][Math.floor(dice() * 3)]!, 4, '#3d3a58'); } }
  for (let i = 0; i < 26; i++) { const a = dice() * 6.283, k = 0.86 + dice() * 0.1, x = 600 + Math.cos(a) * 560 * k, y = 300 + Math.sin(a) * 272 * k; marks += cuts([x - 8, y - 9, x - 2, y + 4], [x + 8, y - 10, x + 2, y + 4], 3, 2.6, '#6f9a86'); }
  return picture(1200, 600, shape(rim, '#3f4866', 6, '#22243f'), marks);
}

/** A stone for somebody, a little crooked, sometimes with a light before it. */
export function grave(dice: Dice, lit: boolean): string {
  const lean = (dice() - 0.5) * 9, tall = 110 + dice() * 40;
  return picture(150, 200, `<g transform="rotate(${lean.toFixed(1)} 75 196)">`, shape(`M26 196L22 ${r(196 - tall + 30)}C26 ${r(196 - tall - 8)} 124 ${r(196 - tall - 8)} 128 ${r(196 - tall + 30)}L124 196Z`, '#5f6284', 6), flat(`M78 ${r(196 - tall + 4)}C110 ${r(196 - tall + 2)} 126 ${r(196 - tall + 14)} 126 ${r(196 - tall + 30)}L122 193L84 193Z`, '#43456a'), line(`M50 ${r(196 - tall + 46)}L98 ${r(196 - tall + 46)}M56 ${r(196 - tall + 62)}L92 ${r(196 - tall + 62)}`, ink, 5), '</g>',
    lit ? shape('M104 196L104 172L124 172L124 196Z', '#fbf1da', 4) + flat('M114 146C122 156 124 162 120 168C116 173 110 172 108 167C106 160 112 156 114 146Z', '#ffc04d') : '');
}

/** The inks of what is cut into stone. */
const cutInto: Inks = { ink: '#2b2b47', paper: '#9fa3c4', cloth: '#777b9f', deep: '#565a80', metal: '#8d91b5', metalDeep: '#565a80', wood: '#6a6e94', skin: '#a9adcc', gold: '#9296ba', accent: '#6a6e94' };
/** A face as a stone holds it, in a square of 176 at `x`, `y`. */
const carved = (kind: string, x: number, y: number): string => {
  const art = figureOf(kind), [fx, fy, size] = art.face;
  return (art.bare ?? art.draw)(cutInto).replace(/ data-part="[^"]*"/g, '').replaceAll('#1b1830', cutInto.ink).replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `x="${x}" y="${y}" width="176" height="176" viewBox="${fx} ${fy} ${size} ${size}"`);
};
/** A stone for somebody with a name: their face is cut into it. */
export function headstone(dice: Dice, kind: string): string {
  const lean = (dice() - 0.5) * 7, moss = (mx: number, my: number, k: number) => cuts([mx - 14 * k, my - 7, mx - 4, my + 6], [mx + 14 * k, my - 8, mx + 4, my + 6], 4, 3.4, '#6f9a6a'), face = carved(kind, 62, 66);
  return picture(300, 400, `<g transform="rotate(${lean.toFixed(1)} 150 392)">`, shape('M34 392L30 150C34 60 86 18 150 16C214 18 266 60 270 150L266 392Z', '#9a9ec2', 7), flat('M168 20C226 30 262 70 264 150L260 388L196 388C206 260 206 120 168 20Z', '#7579a3'), cuts([52, 250, 50, 372], [92, 300, 90, 376], 4, 4, '#4a4d72'),
    '<defs><clipPath id="oval"><ellipse cx="150" cy="154" rx="84" ry="92"/></clipPath><filter id="cut" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".2 .36 .1 0 .1  .2 .37 .1 0 .11  .24 .42 .12 0 .2  0 0 0 1 0"/></filter></defs><ellipse cx="150" cy="154" rx="90" ry="98" fill="#565a80" stroke="#2b2b47" stroke-width="6"/>', `<g clip-path="url(#oval)"><g filter="url(#cut)">${face}</g></g>`, '<ellipse cx="150" cy="154" rx="84" ry="92" fill="none" stroke="#a9adcc" stroke-width="4"/>',
    line('M88 282L212 282M104 306L196 306M118 330L182 330', '#3b3e62', 7), moss(58, 378, 1.6), moss(236, 372, 1.4), moss(70, 60, 1), '</g>');
}
/** For a stack nobody came back from: one low, broad stone, with three of their heads cut in it. */
export function broadStone(dice: Dice, kind: string): string {
  const moss = (x: number, y: number, k: number) => cuts([x - 16 * k, y - 8, x - 4, y + 7], [x + 16 * k, y - 9, x + 4, y + 7], 4, 4, '#6f9a6a'), lean = (dice() - 0.5) * 3;
  const heads = [108, 260, 412].map((x, i) => { const y = i === 1 ? 124 : 142; return `<ellipse cx="${x}" cy="${y}" rx="60" ry="64" fill="#565a80" stroke="#2b2b47" stroke-width="6"/><clipPath id="in${i}"><ellipse cx="${x}" cy="${y}" rx="55" ry="59"/></clipPath><g clip-path="url(#in${i})"><g filter="url(#cut)">${carved(kind, x - 88, y - 88)}</g></g>`; }).join('');
  return picture(520, 320, `<g transform="rotate(${lean.toFixed(1)} 260 312)">`, shape('M18 312L24 128C38 66 118 40 260 32C402 38 482 66 496 128L502 312Z', '#9a9ec2', 8), flat('M330 38C426 50 476 80 490 134L496 308L424 308C438 200 422 90 330 38Z', '#7579a3'), cuts([44, 220, 42, 296], [60, 232, 58, 300], 3, 4, '#4a4d72'),
    '<defs><filter id="cut" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".2 .36 .1 0 .1  .2 .37 .1 0 .11  .24 .42 .12 0 .2  0 0 0 1 0"/></filter></defs>', heads,
    line('M112 232L408 232M146 260L374 260M184 286L336 286', '#3b3e62', 8), moss(60, 298, 1.7), moss(462, 294, 1.5), moss(72, 96, 1), moss(442, 84, 0.9), '</g>');
}
/** A small light that somebody has set down. */
export const graveLight = (): string => picture(60, 110, shape('M18 108L20 52L42 52L44 108Z', '#fbf1da', 5), line('M31 52L31 42', ink, 4), flat('M31 6C42 20 46 30 40 40C35 48 25 47 22 39C19 29 27 22 31 6Z', '#ffc04d'), flat('M31 22C36 30 37 35 34 40C31 43 28 42 27 38C26 33 30 29 31 22Z', '#fff6d0'));

/** The hill behind the camp, with a way up between stones and small lights. */
export function knoll(): string {
  const way = [[214, 392], [262, 340], [196, 288], [236, 236], [208, 186], [222, 140]] as const;
  let stones = '';
  for (const [x, y, k] of [[96, 268, 0.34], [330, 250, 0.36], [138, 206, 0.28], [300, 190, 0.28], [64, 340, 0.42], [366, 334, 0.42]] as const) stones += shape(`M${x - 44 * k} ${y}L${x - 46 * k} ${y - 84 * k}C${x - 40 * k} ${y - 128 * k} ${x + 40 * k} ${y - 128 * k} ${x + 46 * k} ${y - 84 * k}L${x + 44 * k} ${y}Z`, '#5b5686', 4);
  return picture(440, 400, shape('M4 400C30 300 90 250 124 180C150 124 176 106 222 104C270 106 292 126 318 184C350 252 410 300 436 400Z', '#413a6e', 6), cuts([60, 330, 120, 236], [150, 300, 180, 150], 6, 5, '#2c2752', 8), cuts([300, 300, 290, 190], [400, 380, 340, 250], 6, 5, '#2c2752', -8),
    line(`M${way.map(([x, y]) => `${x} ${y}`).join('L')}`, '#2c2752', 22), line(`M${way.map(([x, y]) => `${x} ${y}`).join('L')}`, '#a99bc4', 12), stones, ...way.slice(0, 5).map(([x, y], n) => flat(`M${x + (n % 2 ? 26 : -26)} ${y - 18}q9 12 0 18q-9 -6 0 -18Z`, '#ffd27a')));
}

/** The camp's own small gate, with the sheet lit from behind and those who wait there. */
export function farGate(dice: Dice, kinds: readonly string[]): { gate: string; sheet: string } {
  const some = kinds.slice(0, 4), wide = 600 / Math.max(3, some.length);
  const shades = some.map((k, i) => { const art = figureOf(k), [x, y, size] = art.whole ?? [-60, -70, 580], tall = Math.min(330, 230 * art.grand); return art.draw(inksOf('warband')).replace(/ data-part="[^"]*"/g, '').replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `x="${r(450 + (i - (some.length - 1) / 2) * wide - tall / 2)}" y="${r(596 - tall)}" width="${r(tall)}" height="${r(tall)}" viewBox="${x} ${y} ${size} ${size}"`); }).join('');
  return { gate: lychgate(dice), sheet: picture(GATE.width, GATE.height,
    '<defs><radialGradient id="lamp" cx=".5" cy=".6" r=".75"><stop offset="0" stop-color="#fff6d6"/><stop offset=".45" stop-color="#f5c069"/><stop offset="1" stop-color="#8a4a34"/></radialGradient><filter id="dark" x="-5%" y="-5%" width="110%" height="110%"><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .09  0 0 0 0 .13  0 0 0 .9 0"/><feGaussianBlur stdDeviation="3"/></filter></defs>',
    `<path d="M${GATE.left - 20} ${GATE.top - 8}L${GATE.right + 20} ${GATE.top - 8}L${GATE.right + 14} 604Q450 616 ${GATE.left - 14} 604Z" fill="url(#lamp)"/>`, `<g filter="url(#dark)">${shades}</g>`) };
}
