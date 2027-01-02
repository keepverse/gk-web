import { cuts, dot, flat, line, picture, plainInks as c, shape } from './draw.ts';
import { figureOf, type Place } from './figures.ts';
import { goodPicture } from './goods.ts';

/** What somebody has on the back, in three sizes: a roll, a sack, and a frame taller than the one under it. */
export type PackSize = 0 | 1 | 2;
/** Where a good sits in the picture of a pack: x, y, size, and before (1) or behind (-1) it. The first is for what there is most of. */
type Spot = readonly [x: number, y: number, size: number, turn: number, z: 1 | -1];

/** A rolled blanket, its end to the reader. */
const roll = (x: number, y: number, long: number) => shape(`M${x} ${y - 36}L${x + long} ${y - 38}C${x + long + 30} ${y - 34} ${x + long + 30} ${y + 34} ${x + long} ${y + 38}L${x} ${y + 36}Z`, c.cloth, 7) + flat(`M${x} ${y + 4}L${x + long + 21} ${y + 2}C${x + long + 19} ${y + 24} ${x + long + 10} ${y + 36} ${x + long} ${y + 35}L${x} ${y + 33}Z`, c.deep)
  + cuts([x + 34, y - 30, x + 34, y + 4], [x + long - 8, y - 32, x + long - 6, y + 2], 5, 4, c.deep, 2) + line(`M${x + long * 0.34} ${y - 37}C${x + long * 0.34 + 12} ${y - 12} ${x + long * 0.34 + 12} ${y + 12} ${x + long * 0.34} ${y + 37}M${x + long * 0.8} ${y - 38}C${x + long * 0.8 + 12} ${y - 12} ${x + long * 0.8 + 12} ${y + 12} ${x + long * 0.8} ${y + 38}`, c.ink, 15)
  + line(`M${x + long * 0.34} ${y - 37}C${x + long * 0.34 + 12} ${y - 12} ${x + long * 0.34 + 12} ${y + 12} ${x + long * 0.34} ${y + 37}M${x + long * 0.8} ${y - 38}C${x + long * 0.8 + 12} ${y - 12} ${x + long * 0.8 + 12} ${y + 12} ${x + long * 0.8} ${y + 38}`, '#b9783c', 7)
  + `<ellipse cx="${x}" cy="${y}" rx="24" ry="36" fill="${c.paper}" stroke="${c.ink}" stroke-width="7"/>` + line(`M${x} ${y - 22}C${x + 17} ${y - 20} ${x + 18} ${y + 14} ${x} ${y + 20}C${x - 14} ${y + 14} ${x - 13} ${y - 10} ${x + 1} ${y - 10}C${x + 9} ${y - 6} ${x + 7} ${y + 6} ${x} ${y + 7}`, c.cloth, 6);
/** A sack with a flap and a pocket; its back is on the right. */
const sack = (y: number) => shape(`M62 ${y + 34}C60 ${y + 8} 84 ${y} 116 ${y}L210 ${y}C236 ${y + 2} 244 ${y + 20} 244 ${y + 44}L250 ${y + 176}C250 ${y + 206} 232 ${y + 218} 206 ${y + 218}L92 ${y + 218}C60 ${y + 218} 44 ${y + 200} 46 ${y + 168}Z`, '#cfa062', 8) + flat(`M168 ${y + 2}L210 ${y + 4}C232 ${y + 4} 240 ${y + 20} 240 ${y + 44}L246 ${y + 176}C246 ${y + 204} 230 ${y + 214} 206 ${y + 214}L150 ${y + 214}C190 ${y + 170} 196 ${y + 80} 168 ${y + 2}Z`, '#9c6f3b')
  + cuts([66, y + 92, 60, y + 190], [150, y + 92, 146, y + 204], 8, 4.6, '#8a5f30', 4) + shape(`M52 ${y + 52}C52 ${y + 10} 80 ${y - 6} 116 ${y - 6}L212 ${y - 6}C238 ${y - 4} 248 ${y + 16} 248 ${y + 46}L246 ${y + 70}C186 ${y + 96} 108 ${y + 96} 50 ${y + 72}Z`, '#a5683a', 7) + flat(`M172 ${y - 3}L212 ${y - 3}C236 ${y} 244 ${y + 18} 244 ${y + 46}L243 ${y + 67}C226 ${y + 75} 206 ${y + 81} 186 ${y + 84}C194 ${y + 50} 188 ${y + 20} 172 ${y - 3}Z`, '#7a4826') + cuts([78, y + 10, 70, y + 66], [156, y + 6, 156, y + 76], 6, 3.8, '#7a4826', 4)
  + [92, 192].map(x => line(`M${x} ${y + 70}L${x} ${y + 134}`, c.ink, 19) + line(`M${x} ${y + 70}L${x} ${y + 134}`, '#7a4826', 10) + shape(`M${x - 14} ${y + 96}L${x + 14} ${y + 96}L${x + 14} ${y + 120}L${x - 14} ${y + 120}Z`, c.gold, 5)).join('');
const pole = (d: string) => line(d, c.ink, 22) + line(d, '#a46b3a', 12) + line(d, '#c48d55', 4);

const packs: readonly { picture: string; spots: readonly Spot[] }[] = [
  { picture: picture(300, 560, line('M150 372L150 414', c.ink, 6), roll(82, 340, 140)), spots: [[146, 426, 0.4, 6, 1], [92, 412, 0.34, -12, -1]] },
  { picture: picture(300, 560, sack(262), roll(84, 222, 138)), spots: [[78, 436, 0.47, -9, 1], [150, 246, 0.44, 12, -1], [74, 268, 0.4, -16, -1]] },
  { picture: picture(300, 560, pole('M74 498L58 22'), pole('M232 498L240 14'), pole('M40 200L256 192'), pole('M46 96L256 88'), shape('M62 196L236 190L234 274L66 276Z', '#e8d2a0', 6) + cuts([78, 204, 78, 266], [222, 200, 222, 264], 7, 3.6, '#b9985e') + line('M62 236L236 232', '#b9985e', 4), sack(268), roll(82, 62, 142), dot(58, 20, 10, c.gold), dot(240, 12, 10, c.gold)),
    spots: [[104, 158, 0.56, -8, 1], [198, 148, 0.52, 10, 1], [64, 444, 0.5, -12, 1], [30, 288, 0.44, -20, 1], [150, 14, 0.46, 14, -1]] },
];
/** Where a water skin hangs, at the side of each pack. */
const sides: readonly Spot[] = [[112, 420, 0.4, 7, 1], [66, 424, 0.46, 8, 1], [238, 452, 0.54, -7, 1]];
const skins = new Set(['good.water', 'good.skin']);
export const packPicture = (size: PackSize): string => packs[size]!.picture;
/** What lies where on a pack, the most first: a skin hangs at the side, everything else goes round the loops until every one holds something,
 *  or, on the roll that is all a light back has, once. */
export function packLoad(size: PackSize, goods: readonly string[]): readonly { id: string; spot: Spot }[] {
  const skin = goods.find(g => skins.has(g)), rest = goods.filter(g => !skins.has(g)), spots = packs[size]!.spots, many = size === 0 || goods.length > 1 ? Math.min(spots.length, rest.length) : spots.length;
  return [...(rest.length ? spots.slice(0, many).map((spot, i) => ({ id: rest[i % rest.length]!, spot })) : []), ...(skin ? [{ id: skin, spot: sides[size]! }] : [])];
}
/** The point of a pack that rests against the back of whoever bears it. */
export const packStrap: readonly [number, number] = [240, 350];

/** Where on a figure that point lies. Most wear it between the shoulders; a beast has it tied over the rump. */
export function packPlace(kind: string): Place { return figureOf(kind).wears.pack ?? [152, 330, 0.88, -3.2]; }

/** The size of a pack by the id of the level of burden it makes; a back that is not weighed down has none. */
const sizes: Record<string, PackSize> = { 'burden.laden': 1, 'burden.heavy': 2 };
export const packSizeOf = (level: string | null): PackSize => (level === null ? 0 : sizes[level] ?? 1);

const inside = (svg: string) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, ''), lay = (good: string, x: number, y: number, k: number, turn: number) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k}) translate(-120 -120)">${inside(goodPicture(good))}</g>`;
/** A pack with what is in it, as one picture. What there is most of comes first and is seen most. */
export function packedPicture(size: PackSize, goods: readonly string[]): string {
  const load = packLoad(size, goods), at = (side: 1 | -1) => load.map(({ id, spot: [x, y, k, turn, z] }) => (z === side ? lay(id, x, y, k, turn) : '')).join('');
  return picture(300, 560, at(-1), inside(packs[size]!.picture), at(1));
}

const flag = (ink: string) => line('M40 262L26 40', c.ink, 13) + line('M40 262L26 40', '#a46b3a', 6) + shape('M28 44C52 30 66 52 96 40L84 62L98 84C70 92 54 72 31 86Z', ink, 5);
/** A pack that lies on the ground, 340 x 306, with the pennon of whoever put it there. */
export function pilePicture(goods: readonly string[], ink: string): string {
  const good = (i: number, x: number, y: number, k: number, turn: number) => (goods.length ? lay(goods[i % goods.length]!, x, y, k, turn) : '');
  return picture(340, 306, good(1, 132, 62, 0.5, -14), good(2, 232, 64, 0.5, 12), flag(ink), `<g transform="translate(34 56) scale(.98)">${sack(8)}</g>`, good(0, 84, 234, 0.5, -10), good(0, 276, 238, 0.5, 12));
}
