import { cuts, dot, flat, line, part, picture, plainInks, shape } from './draw.ts';
import { figureOf, inksOf } from './figures.ts';

type Dice = () => number;
const ink = '#1b1830', r = Math.round;

/** The trodden ground where a legion falls in, 100 units to a step: a sheet 1480 x 1080 with a printed place for everyone. Places are
 *  given from the middle of the sheet, in the order in which they are led; `posts` are those of commanders, and `turn` is the way the
 *  line runs, in radians. */
export function paradeGround(dice: Dice, places: readonly (readonly [x: number, y: number])[], hero: readonly [number, number], posts: readonly (readonly [x: number, y: number])[], turn: number): string {
  const n = 40, W = 1480, H = 1080, rim = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, k = 1 - dice() * 0.05, c = Math.cos(a), s = Math.sin(a), box = Math.min(1 / Math.max(Math.abs(c), 1e-6), 1 / Math.max(Math.abs(s), 1e-6)), q = (1 + (box - 1) * 0.72) * k; return `${i ? 'L' : 'M'}${r(W / 2 + c * W * 0.485 * q)} ${r(H / 2 + s * H * 0.48 * q)}`; }).join('') + 'Z';
  let marks = '';
  for (let i = 0; i < 90; i++) { const a = dice() * 6.283, k = Math.sqrt(dice()) * 0.93, x = r(W / 2 + Math.cos(a) * W * 0.5 * k), y = r(H / 2 + Math.sin(a) * H * 0.48 * k); marks += i % 4 === 0 ? cuts([x - 8, y - 9, x - 2, y + 4], [x + 8, y - 10, x + 2, y + 4], 4, 2.4, '#8f9150') : i % 4 === 1 ? shape(`M${x - 7} ${y}C${x - 6} ${y - 8} ${x + 6} ${y - 9} ${x + 9} ${y}C${x + 6} ${y + 4} ${x - 4} ${y + 4} ${x - 7} ${y}Z`, '#cdb58a', 2.5, '#9c8054') : line(`M${x} ${y}q13 -5 28 0`, '#c9a971', 3); }
  const hex = (x: number, y: number, k: number) => `${Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + (i * Math.PI) / 3 + turn; return `${i ? 'L' : 'M'}${r(x + Math.cos(a) * k)} ${r(y + Math.sin(a) * k)}`; }).join('')}Z`;
  const star = (x: number, y: number, k: number, fill: string) => flat(`M${x} ${y - k}L${x + k * 0.22} ${y - k * 0.22}L${x + k} ${y}L${x + k * 0.22} ${y + k * 0.22}L${x} ${y + k}L${x - k * 0.22} ${y + k * 0.22}L${x - k} ${y}L${x - k * 0.22} ${y - k * 0.22}Z`, fill);
  const X = (x: number) => x * 100 + W / 2, Y = (y: number) => y * 100 + H / 2;
  return picture(W, H, shape(rim, '#ecdcb2', 6, '#8c6b3f'), marks,
    ...places.map(([x, y]) => flat(hex(X(x), Y(y), 92), '#e0c98f') + line(hex(X(x), Y(y), 92), '#a98745', 5) + line(hex(X(x), Y(y), 78), '#c9a866', 3)),
    ...posts.map(([x, y]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="74" fill="#e2cc93" stroke="#a98745" stroke-width="4"/><circle cx="${X(x)}" cy="${Y(y)}" r="61" fill="none" stroke="#1f8c7c" stroke-width="3"/>` + star(X(x), Y(y), 52, '#cfae63')),
    `<circle cx="${X(hero[0])}" cy="${Y(hero[1])}" r="116" fill="#d9bd7c" stroke="#a98745" stroke-width="5"/><circle cx="${X(hero[0])}" cy="${Y(hero[1])}" r="98" fill="none" stroke="#a52a48" stroke-width="4"/>`, star(X(hero[0]), Y(hero[1]), 92, '#c9953a'), star(X(hero[0]), Y(hero[1]), 40, '#a52a48'));
}

/** A small tent with the faces of who rests in it; with nobody, the pegs and the cord of one that could stand there. */
export function restingTent(kinds: readonly string[], pennon: string): string {
  if (!kinds.length) return picture(200, 170, line('M28 148L100 40L172 148Z', '#fdf5e3', 5).replace('/>', ' stroke-dasharray="13 11"/>'), line('M100 70L100 128M71 99L129 99', '#fdf5e3', 11), line('M28 148L20 162M172 148L180 162', '#fdf5e3', 6));
  const peek = kinds.slice(0, 3), face = (kind: string, x: number, y: number, k: number) => { const art = figureOf(kind), [fx, fy, size] = art.face; return (art.bare ?? art.draw)(inksOf('warband')).replace(/ data-part="[^"]*"/g, '').replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `x="${x}" y="${y}" width="${k}" height="${k}" viewBox="${fx} ${fy} ${size} ${size}"`); };
  return picture(200, 170,
    part('tent', [100, 170], 0, line('M100 34L100 8', ink, 7), line('M100 34L100 8', '#8a5a32', 3), shape('M102 6C122 0 132 16 150 8L142 20L152 32C132 36 122 24 102 28Z', pennon, 4),
      shape('M100 30C80 78 46 124 8 152L24 162L176 162L192 152C154 124 120 78 100 30Z', plainInks.paper, 5), flat('M100 30C120 78 154 124 192 152L176 162L132 162C126 112 112 66 100 30Z', '#cfc4b8'), flat('M100 30C90 72 66 126 42 162L68 162C82 116 94 72 100 30ZM100 30C112 74 134 126 160 162L132 162C118 116 106 72 100 30Z', pennon),
      flat('M100 62C86 104 70 138 62 162L138 162C130 138 114 104 100 62Z', '#3a2530'), ...peek.map((k, i) => face(k, [62, 88, 76][i]! + (peek.length === 1 ? 10 : 0), [104, 106, 76][i]!, peek.length === 1 ? 56 : 50)),
      line('M100 30C80 78 46 124 8 152L24 162L176 162L192 152C154 124 120 78 100 30', ink, 5), cuts([78, 84, 34, 148], [88, 96, 60, 152], 3, 3, '#a0917e'), cuts([122, 84, 166, 148], [112, 96, 140, 152], 3, 3, '#8a7c70')));
}

/** One of the bodies who ask nothing, as a peg on a board: 12 x 16. */
export const pegAt = (x: number, y: number, fill: string, edge = ink): string => `<path d="M${x + 6} ${y + 1}a3.4 3.4 0 0 1 2.1 6.1C${x + 11} ${y + 9} ${x + 11.5} ${y + 12} ${x + 11.5} ${y + 15}H${x + 0.5}C${x + 0.5} ${y + 12} ${x + 1} ${y + 9} ${x + 3.9} ${y + 7.1}A3.4 3.4 0 0 1 ${x + 6} ${y + 1}Z" fill="${fill}" stroke="${edge}" stroke-width="1.3"/>`;
export const pin = (x: number, y: number, fill: string): string => dot(x, y, 3, fill);
