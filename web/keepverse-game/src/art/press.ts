import { cuts, dot, flat, line, picture, shape } from './draw.ts';
import { figureOf } from './figures.ts';

const INK = '#1b1830', OAK = '#8a5a32', DARK = '#5f3b22', BRASS = '#dc9f35', IRON = '#56506e';
type Dice = () => number;
const grain = (x1: number, y1: number, x2: number, y2: number, n = 5) => cuts([x1, y1, x2, y1 + 4], [x1 + 12, y2, x2 - 8, y2 - 4], n, 2.2, DARK, 3);
const bolt = (x: number, y: number) => dot(x, y, 11, INK) + dot(x, y, 7.5, BRASS) + dot(x - 2, y - 2.5, 2.4, '#ffe7a0');

/** The frame of the bookbinder's press: two posts, the beam the screw runs through, and the bed. 1200 wide, the bed's top at 760 of 900. */
export const pressFrame = (): string => picture(1200, 900,
  shape('M150 130L236 130L246 790L140 790Z', OAK, 9), flat('M204 130L236 130L246 790L212 790Z', DARK), cuts([164, 170, 158, 740], [188, 190, 186, 760], 4, 3, DARK),
  shape('M964 130L1050 130L1060 790L954 790Z', OAK, 9), flat('M1018 130L1050 130L1060 790L1026 790Z', DARK), cuts([978, 170, 972, 740], [1002, 190, 1000, 760], 4, 3, DARK),
  shape('M92 60C300 34 900 34 1108 60L1120 176C900 156 300 156 80 176Z', '#9a6a3c', 9), flat('M84 140C300 122 900 122 1116 140L1120 176C900 156 300 156 80 176Z', DARK), grain(130, 78, 1070, 128, 5),
  shape('M520 36L680 36L692 190L508 190Z', IRON, 8), flat('M620 36L680 36L692 190L632 190Z', '#38334e'), bolt(540, 64), bolt(660, 64), bolt(534, 164), bolt(666, 164), bolt(192, 120), bolt(1008, 120),
  shape('M60 772L1140 772L1176 884L24 884Z', '#9a6a3c', 9), flat('M44 836L1158 836L1176 884L24 884Z', DARK), grain(100, 790, 1100, 826, 4), bolt(96, 812), bolt(1104, 812));
/** What comes down: oak as thick as an arm, bound in iron. */
export const pressPlate = (): string => picture(780, 130,
  shape('M14 22L766 22L772 112L8 112Z', '#a87442', 8), flat('M10 82L770 82L772 112L8 112Z', DARK), grain(40, 36, 740, 72, 4),
  shape('M96 12L150 12L154 122L92 122Z', IRON, 6), shape('M630 12L684 12L688 122L626 122Z', IRON, 6), bolt(122, 34), bolt(122, 98), bolt(657, 34), bolt(657, 98), shape('M330 4L450 4L460 40L320 40Z', IRON, 7));
/** The screw: as long as the plate has to go. */
export const pressScrew = (): string => picture(90, 560, shape('M20 4L70 4L70 556L20 556Z', '#c3ccd2', 7), flat('M50 4L70 4L70 556L50 556Z', '#63717f'), ...Array.from({ length: 21 }, (_, i) => line(`M14 ${28 + i * 26}L76 ${14 + i * 26}`, INK, 9) + line(`M16 ${27 + i * 26}L74 ${14 + i * 26}`, '#8b96a3', 4)));
/** The bar one turns it with. */
export const pressBar = (): string => picture(560, 80, line('M50 40L510 40', INK, 30), line('M50 40L510 40', BRASS, 17), line('M60 35L500 35', '#ffe7a0', 4), ...[44, 516].map(x => dot(x, 40, 33, INK) + dot(x, 40, 25, BRASS) + dot(x - 8, 32, 7, '#ffe7a0')), shape('M240 10L320 10L326 70L234 70Z', IRON, 7), bolt(280, 40));
/** A sheet of vellum, ready to be printed on. */
export function vellum(dice: Dice): string {
  const edge = Array.from({ length: 44 }, (_, i) => { const u = (i / 44) * 4, side = Math.floor(u), k = u - side, j = (dice() - 0.5) * 9, [x, y] = [[20 + 660 * k, 18 + j], [682 + j, 20 + 460 * k], [680 - 660 * k, 482 + j], [18 + j, 480 - 460 * k]][side]!; return `${i ? 'L' : 'M'}${x!.toFixed(1)} ${y!.toFixed(1)}`; }).join('');
  return picture(700, 500, shape(`${edge}Z`, '#f6e9c8', 4, '#a5834f'), ...Array.from({ length: 26 }, () => { const x = 50 + dice() * 600, y = 40 + dice() * 420; return line(`M${x.toFixed(0)} ${y.toFixed(0)}q${(6 + dice() * 14).toFixed(0)} ${(dice() * 6 - 3).toFixed(0)} ${(16 + dice() * 20).toFixed(0)} 0`, '#dcc698', 2); }));
}
/** Somebody as a print: one ink, and the paper shows through. `mark` is their outline alone, for whom one has not met. */
export function inkedOf(kind: string, ink: string, mark = false): string {
  const art = figureOf(kind), [x, y, size] = art.whole ?? [-30, -70, 580], inks = mark ? { ink, paper: ink, cloth: ink, deep: ink, metal: ink, metalDeep: ink, wood: ink, skin: ink, gold: ink, accent: ink } : { ink, paper: 'none', cloth: `${ink}55`, deep: `${ink}99`, metal: `${ink}22`, metalDeep: `${ink}66`, wood: `${ink}66`, skin: `${ink}18`, gold: `${ink}33`, accent: `${ink}88` };
  const svg = art.draw(inks).replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="${x} ${y} ${size} ${size}" width="480" height="480"`).replaceAll(INK, ink);
  // What a figure paints in colours of its own is brought to the one ink by a filter.
  const [r, g, b] = [1, 3, 5].map(i => parseInt(ink.slice(i, i + 2), 16) / 255), values = mark ? `0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} 0 0 0 1 0` : `0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} -.3 -.54 -.18 1.06 0`;
  return svg.replace(/^(<svg[^>]*>)/, `$1<filter id="one" color-interpolation-filters="sRGB" x="-20%" y="-20%" width="140%" height="140%"><feColorMatrix type="matrix" values="${values}"/></filter><g filter="url(#one)">`).replace(/<\/svg>$/, '</g></svg>');
}
/** A star of gold leaf, as the press leaves it. */
export const foil = (): string => picture(120, 120, shape('M60 6L75 42L114 46L84 71L94 110L60 89L26 110L36 71L6 46L45 42Z', '#f2c14a', 6, '#8f5b0e'), flat('M60 22L70 48L97 51L76 68L83 95L60 81Z', '#ffe9a0'));
/** The place where a star will be. */
export const noFoil = (): string => picture(120, 120, `<path d="M60 10L74 44L110 48L82 71L91 107L60 87L29 107L38 71L10 48L46 44Z" fill="rgba(27,24,48,.16)" stroke="#8f7a55" stroke-width="5" stroke-dasharray="9 8" stroke-linejoin="round"/>`);
