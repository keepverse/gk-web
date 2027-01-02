import { cuts, flat, line, picture, shape } from './draw.ts';

/** The road a band marches on with all it has. Each function is one picture; the screen says where it goes. */
type Dice = () => number;
const r = Math.round;
const tuft = (x: number, y: number, k: number, ink: string) => cuts([x - 9 * k, y - 13 * k, x - 3 * k, y + 4 * k], [x + 9 * k, y - 14 * k, x + 3 * k, y + 4 * k], 4, 2.6 * k, ink);

/** The road and the grass beside it, as one sheet lying on the page: 2000 x 620. */
export function marchRoad(dice: Dice): string {
  const n = 46, rim = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, c = Math.cos(a), s = Math.sin(a), box = Math.min(1 / Math.max(Math.abs(c), 1e-6), 1 / Math.max(Math.abs(s), 1e-6)), k = (1 + (box - 1) * 0.86) * (1 - dice() * 0.035); return `${i ? 'L' : 'M'}${r(1000 + c * 980 * k)} ${r(310 + s * 296 * k)}`; }).join('') + 'Z';
  const edge = (y: number, way: 1 | -1) => Array.from({ length: 21 }, (_, i) => `${i ? 'L' : ''}${way > 0 ? i * 100 : 2000 - i * 100} ${r(y + Math.sin(i * 1.3) * 9 + (dice() - 0.5) * 12)}`).join('');
  let marks = '';
  for (let i = 0; i < 90; i++) { const x = r(60 + dice() * 1880), up = dice() < 0.5; marks += tuft(x, r(up ? 40 + dice() * 110 : 500 + dice() * 90), 0.8 + dice() * 0.5, dice() < 0.5 ? '#3f7a4a' : '#a7c069'); }
  for (let i = 0; i < 60; i++) { const x = r(60 + dice() * 1880), y = r(205 + dice() * 245); marks += i % 3 ? line(`M${x} ${y}q16 -6 36 0`, '#b98f55', 3.4) : shape(`M${x - 8} ${y}C${x - 7} ${y - 9} ${x + 7} ${y - 10} ${x + 11} ${y}C${x + 7} ${y + 5} ${x - 5} ${y + 5} ${x - 8} ${y}Z`, '#cdb58a', 2.6, '#8a6a42'); }
  return picture(2000, 620, `<defs><clipPath id="road"><path d="${rim}"/></clipPath></defs>`, shape(rim, '#7ea557', 6, '#35593f'), `<g clip-path="url(#road)">${shape(`M${edge(178, 1)}L${edge(470, -1)}Z`, '#e3c58d', 5, '#8c6b3f')}${line(`M${edge(270, 1)}`, '#c9a366', 7)}${line(`M${edge(384, 1)}`, '#c9a366', 7)}${marks}</g>`, line(rim, '#35593f', 6));
}

/** The rise behind the road, on which those walk who lead: 2000 x 230, level in the middle. */
export function marchHill(dice: Dice): string {
  const top = 'M0 224L60 176C190 132 330 62 470 34C640 8 820 16 1000 14C1180 16 1360 8 1530 34C1670 62 1810 132 1940 176L2000 224Z';
  let marks = '';
  for (let i = 0; i < 46; i++) { const x = 90 + dice() * 1820, high = 30 + Math.abs(x - 1000) ** 2 / 5200, y = Math.min(214, high + 18 + dice() * (190 - high)); marks += tuft(r(x), r(y), 0.9 + dice() * 0.6, dice() < 0.55 ? '#2f6b45' : '#8fb962'); }
  return picture(2000, 230, shape(top, '#5f9350', 6, '#2b4f3a'), flat('M0 224L60 190C190 156 330 116 470 104C640 92 820 108 1000 104C1180 108 1360 92 1530 104C1670 116 1810 156 1940 190L2000 224Z', '#4b7f48'), line('M480 42C660 18 830 26 1000 24C1170 26 1340 18 1520 42', '#a9cf73', 6), marks);
}

/** A cloth spread beside the road, for what is put down: 420 x 200. */
export const spread = () => picture(420, 200, shape('M26 70L120 20L302 12L398 58L384 150L286 188L96 184L14 134Z', '#b9785a', 6, '#4a2c2a'), flat('M302 12L398 58L384 150L286 188L240 186C300 140 320 70 302 12Z', '#8f5240'), line('M52 76L130 38L292 30L372 66L360 140L278 172L106 168L42 128Z', '#f0d9a8', 6), cuts([70, 80, 74, 140], [350, 74, 340, 136], 14, 3.6, '#8f5240'), ...[[26, 70], [398, 58], [14, 134], [384, 150]].map(([x, y]) => shape(`M${x! - 14} ${y! - 4}C${x! - 8} ${y! - 16} ${x! + 10} ${y! - 14} ${x! + 14} ${y}C${x! + 10} ${y! + 12} ${x! - 10} ${y! + 12} ${x! - 14} ${y! - 4}Z`, '#a9a3b4', 4)));
