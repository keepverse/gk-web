import { cuts, dot, flat, line, picture, shape } from './draw.ts';
import { groundOf } from './grounds.ts';

/** Drawings for the contract board: grounds in small, twists as emblems, and what pins, stamps and lights a notice. */
type Dice = () => number;
const ink = '#1b1830', paper = '#fbf1da', gold = '#e6ab2f', red = '#b22f4d', wood = '#8a5a32';
const r = Math.round;

/** One picture inside another. */
const inset = (svg: string, x: number, y: number, w: number, h: number) => svg.replace(/width="[\d.]+" height="[\d.]+"/, `x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" preserveAspectRatio="xMidYMax meet"`);

/** A piece of a battlefield, seen from the side: the printed ground and what stands on it. Any ground works. */
export function vignette(ground: string, dice: Dice): string {
  const art = groundOf(ground), patch = `M14 128C20 104 84 92 160 92C236 92 300 104 306 128C300 146 236 154 160 154C84 154 20 146 14 128Z`;
  const waves = art.props.length > 2, tall = (size: number) => 118 * Math.min(1, size);
  const stand = art.props.flatMap((p, i) => waves
    ? [inset(p.draw(dice), 26 + i * 4, 78 + i * 19, 270, 63)]
    : Array.from({ length: p.count === 1 && p.behind ? 1 : p.behind || p.size > 0.6 ? 2 : 3 }, (_, k) => { const h = tall(p.size), back = p.behind || p.size > 0.6, n = p.count === 1 && p.behind ? 1 : back ? 2 : 3, x = 160 + (k - (n - 1) / 2) * (back ? 108 : 92) + (dice() - 0.5) * 24; return inset(p.draw(dice), x - h * 0.55, (back ? 124 : 146) - h, h * 1.1, h); }));
  return picture(320, 160, shape(patch, art.chip, 5), flat('M30 130C60 142 110 147 160 147C236 147 290 140 304 130C296 145 236 153 160 153C90 153 40 146 30 130Z', 'rgba(27,24,48,.35)'), waves ? `<clipPath id="pool"><path d="M18 128C24 60 84 60 160 60C236 60 296 60 302 128C296 143 236 151 160 151C84 151 24 143 18 128Z"/></clipPath><g clip-path="url(#pool)">${stand.join('')}</g>` : stand.join(''));
}

const seal = (fill: string, edge: string, ...content: string[]) => picture(120, 120, shape(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.283, k = i % 2 ? 50 : 57; return `${i ? 'L' : 'M'}${r(60 + Math.cos(a) * k)} ${r(60 + Math.sin(a) * k)}`; }).join('') + 'Z', edge, 4), `<circle cx="60" cy="60" r="44" fill="${fill}" stroke="${ink}" stroke-width="3.500"/>`, ...content);
const hood = (x: number, fill: string) => shape(`M${x - 17} 92C${x - 19} 70 ${x - 15} 58 ${x - 9} 52C${x - 14} 38 ${x - 4} 26 ${x + 4} 26C${x + 14} 30 ${x + 15} 44 ${x + 9} 52C${x + 17} 60 ${x + 19} 72 ${x + 17} 92Z`, fill, 3.5);

/** A twist as an emblem: one thing that says what will be different. */
const twists: Record<string, string> = {
  // The stub of a candle inside a closing ring of fire.
  'twist.short-candle': seal('#3a2530', '#ea4f24', ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283, x = r(60 + Math.cos(a) * 36), y = r(60 + Math.sin(a) * 36); return flat(`M${x - 5} ${y + 5}C${x - 6} ${y - 2} ${x - 1} ${y - 4} ${x} ${y - 10}C${x + 5} ${y - 3} ${x + 6} ${y + 1} ${x + 5} ${y + 5}Z`, i % 2 ? '#ff9a2e' : '#ffd35c'); }), shape('M48 88L48 64C48 58 72 58 72 64L72 88Z', paper, 3.5), shape('M48 66C52 66 52 76 56 76C60 76 58 68 63 68L72 66', paper, 3), shape('M60 60C50 54 52 44 60 32C68 44 70 54 60 60Z', '#ffc247', 3)),
  'twist.second-bell': seal('#4d5a86', gold, shape('M60 26C78 28 80 50 82 66L92 78L28 78L38 66C40 50 42 28 60 26Z', gold, 4), flat('M60 26C78 28 80 50 82 66L92 78L66 78C70 60 68 40 60 26Z', '#a8741a'), shape('M52 80C52 92 68 92 68 80Z', '#8f5b0e', 3.5), dot(60, 24, 5, ink), line('M26 44C20 52 20 60 24 68M94 44C100 52 100 60 96 68', paper, 4)),
  'twist.shared-blood': seal(paper, red, shape('M42 30C52 46 60 54 60 66C60 78 52 84 42 84C32 84 24 78 24 66C24 54 32 46 42 30Z', red, 3.5), shape('M78 30C88 46 96 54 96 66C96 78 88 84 78 84C68 84 60 78 60 66C60 54 68 46 78 30Z', '#d9647c', 3.5), line('M38 66C48 54 54 78 62 66S78 56 84 66', paper, 4), cuts([32, 58, 32, 72], [36, 56, 36, 76], 2, 1.6, '#5c1230')),
  'twist.still-air': seal('#8fb7c4', '#53647a', shape('M38 24L82 24L82 32L78 32C78 48 68 54 64 60C68 66 78 72 78 88L82 88L82 96L38 96L38 88L42 88C42 72 52 66 56 60C52 54 42 48 42 32L38 32Z', wood, 3.5), flat('M48 34L72 34C72 46 64 52 60 57C56 52 48 46 48 34Z', paper), flat('M48 86C48 74 56 68 60 63C64 68 72 74 72 86Z', paper), flat('M51 40L69 40C67 47 63 51 60 55C57 51 53 47 51 40Z', gold), line('M30 78L90 42', ink, 9), line('M30 78L90 42', red, 4)),
  'twist.your-shadow': seal('#cdbfe0', '#33206e', hood(74, ink), flat('M78 38C82 42 82 48 77 52L72 46Z', '#ea4f24'), hood(46, '#1f8c7c'), flat('M50 34C56 38 56 46 50 51C44 46 44 38 50 34Z', '#f0cfa4'), cuts([38, 62, 36, 88], [50, 62, 50, 88], 3, 2, '#0e4c4b')),
};
export const twistArtOf = (id: string): string => twists[id] ?? seal(paper, red, line('M46 46C46 30 76 30 74 48C72 60 60 60 60 72', red, 8), dot(60, 88, 5, red));
export const twistIds = Object.keys(twists);

/** What holds a notice: a tack, a nail with a ribbon, a dagger. */
export const tack = () => picture(60, 60, shape('M30 8C44 8 52 18 52 30C52 42 42 52 30 52C18 52 8 42 8 30C8 18 16 8 30 8Z', '#1f8c7c', 4), flat('M18 22C22 14 34 12 40 18C32 18 24 22 20 30Z', '#bfe8dc'), flat('M44 22C50 32 44 46 30 48C40 42 44 34 44 22Z', '#0e4c4b'));
export const nail = () => picture(60, 60, shape('M30 6L50 16L54 36L40 52L18 51L7 34L12 15Z', gold, 4), flat('M30 6L50 16L54 36L40 52L32 30Z', '#a8741a'), flat('M30 12L18 19L16 30L30 28Z', '#ffe08a'));
export const dagger = () => picture(120, 260, shape('M52 118L68 118L74 226L61 256L48 228Z', '#c3ccd2', 5), flat('M61 118L68 118L74 226L61 256Z', '#63717f'), shape('M14 100C34 110 88 110 106 98L110 116C90 126 32 128 12 118Z', gold, 5), shape('M50 38L70 38L70 104L50 104Z', '#5c1230', 5), line('M50 54L70 48M50 70L70 64M50 86L70 80', gold, 5), shape('M60 6C74 6 80 16 80 26C80 36 72 44 60 44C48 44 40 36 40 26C40 16 46 6 60 6Z', gold, 5), dot(60, 25, 8, red));

/** The seal pressed on a notice that is taken. */
export const takenSeal = (fill: string, dark: string) => picture(240, 240, shape('M122 12C150 8 168 26 190 38C214 50 226 74 224 100C236 126 226 150 212 170C202 198 180 214 152 218C128 232 100 230 78 216C50 212 30 190 26 164C10 140 12 112 26 90C30 60 50 40 78 32C92 20 106 14 122 12Z', fill, 6), `<circle cx="121" cy="120" r="72" fill="${dark}" stroke="${ink}" stroke-width="5"/><circle cx="121" cy="120" r="62" fill="${fill}"/>`, shape('M121 66L134 106L175 120L134 134L121 176L108 134L67 120L108 106Z', dark, 4), flat('M44 92C50 66 70 48 96 42C78 56 62 74 58 98Z', 'rgba(255,255,255,.4)'));

/** The planks of the board from close by. */
export function planks(dice: Dice): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    const y = i * 120, fill = ['#8d5c37', '#7e5030', '#89583a', '#77492d', '#865535', '#7a4c30'][i]!;
    out += flat(`M0 ${y}L1600 ${y + 2}L1600 ${y + 117}L0 ${y + 115}Z`, fill) + line(`M0 ${y + 117}L1600 ${y + 119}`, '#2a1620', 5) + line(`M0 ${y + 3}L1600 ${y + 5}`, '#b07a4c', 2.5);
    for (let k = 0; k < 5; k++) { const x = k * 330 + dice() * 120, w = 180 + dice() * 120; out += cuts([x, y + 24, x + w, y + 22 + dice() * 10], [x + 40, y + 96, x + w + 30, y + 94], 4, 2.2, '#5a3622', 5); }
    const kx = 150 + dice() * 1300; out += `<ellipse cx="${r(kx)}" cy="${y + 60}" rx="26" ry="13" fill="#5a3622"/><ellipse cx="${r(kx)}" cy="${y + 60}" rx="15" ry="7" fill="#3c2219"/>` + line(`M${r(kx - 60)} ${y + 60}C${r(kx - 30)} ${y + 34} ${r(kx + 30)} ${y + 34} ${r(kx + 60)} ${y + 60}C${r(kx + 30)} ${y + 86} ${r(kx - 30)} ${y + 86} ${r(kx - 60)} ${y + 60}`, '#5a3622', 3);
    for (const x of [26, 1574]) out += dot(x, y + 34, 7, '#2a1620') + dot(x, y + 84, 7, '#2a1620') + dot(x - 2, y + 32, 2.5, '#c3a27c') + dot(x - 2, y + 82, 2.5, '#c3a27c');
  }
  return picture(1600, 720, out).replace('<svg', '<svg preserveAspectRatio="xMidYMid slice"');
}
/** The edge of the roof over the board, in shingles. */
export function eave(dice: Dice): string {
  let out = '';
  for (let row = 0; row < 2; row++) for (let i = -1; i < 21; i++) { const x = i * 80 + (row ? 0 : 40), y = row * 40 - 14, d = dice() * 6; out += shape(`M${x} ${y}L${x + 78} ${y}L${x + 76} ${r(y + 52 + d)}L${x + 40} ${r(y + 64 + d)}L${x + 3} ${r(y + 52 - d)}Z`, [['#8c2440', '#7c1f3c', '#9a2c49'], ['#b22f4d', '#a52a48', '#bf3b58']][row]![Math.floor(dice() * 3)]!, 5) + cuts([x + 16, y + 10, x + 16, y + 42], [x + 62, y + 10, x + 60, y + 40], 4, 2.2, '#5c1230'); }
  return picture(1600, 110, out).replace('<svg', '<svg preserveAspectRatio="xMidYMax slice"');
}
