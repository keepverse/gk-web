import { cuts, dot, flat, line, picture, shape } from './draw.ts';
import { nodeEmblem, type NodeRank } from './nodes.ts';

type Dice = () => number;
type Point = readonly [number, number];
const r = (v: number) => Math.round(v * 10) / 10;
const INK = '#1b1830', CREAM = '#fdf5e3';

/** What grows on one arm of the tree: its inks, its wood, its leaf and its flower. */
export interface ArmArt { ink: string; light: string; deep: string; wood: string; woodDeep: string; grain: string; grows: 'oak' | 'vine' | 'staff' | 'willow' | 'curl' | 'graft' }

const arms: Record<string, ArmArt> = {
  might: { ink: '#cf4a28', light: '#f6a04e', deep: '#74211a', wood: '#7b4630', woodDeep: '#43232a', grain: '#b87950', grows: 'oak' },
  vigour: { ink: '#3f8f4d', light: '#a6cf62', deep: '#1c4a38', wood: '#86503a', woodDeep: '#4a2830', grain: '#c98c5c', grows: 'vine' },
  command: { ink: '#2c74b5', light: '#8cc6e6', deep: '#183a68', wood: '#a47a48', woodDeep: '#5d3f31', grain: '#dcb777', grows: 'staff' },
  finesse: { ink: '#dd9f22', light: '#ffe08a', deep: '#80500f', wood: '#8d6a45', woodDeep: '#4f3830', grain: '#c9a26a', grows: 'willow' },
  wits: { ink: '#7c55dc', light: '#cdb4ff', deep: '#35216f', wood: '#5f4468', woodDeep: '#332445', grain: '#a184b4', grows: 'curl' },
};
/** What joins two arms, and everything this table does not know. */
const graft: ArmArt = { ink: '#1f8f8a', light: '#8fe0cd', deep: '#0f4750', wood: '#6d4f45', woodDeep: '#3a2a35', grain: '#a98568', grows: 'graft' };
export const armArtOf = (arm: string | null): ArmArt => (arm === null ? graft : (arms[arm] ?? graft));

const join = (points: readonly Point[], soft: boolean): string => {
  if (!soft) return points.map(([x, y]) => `L${r(x)} ${r(y)}`).join('');
  let d = `L${r(points[0]![0])} ${r(points[0]![1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)]!, b = points[i]!, c = points[i + 1]!, e = points[Math.min(points.length - 1, i + 2)]!;
    d += `C${r(b[0] + (c[0] - a[0]) / 6)} ${r(b[1] + (c[1] - a[1]) / 6)} ${r(c[0] - (e[0] - b[0]) / 6)} ${r(c[1] - (e[1] - b[1]) / 6)} ${r(c[0])} ${r(c[1])}`;
  }
  return d;
};

export interface Bough { picture: string; /** The middle of the wood, from (0, 0) to (length, 0), y down. */ spine: Point[]; /** Where the start is in the picture. */ root: Point; width: number; height: number }

/** One length of wood lying along x. `from` and `to` are its thickness at both ends. */
export function bough(art: ArmArt, length: number, from: number, to: number, dice: Dice): Bough {
  const pad = 60, height = 260, mid = height / 2, n = art.grows === 'oak' ? 9 : 16, side = dice() < 0.5 ? -1 : 1;
  const sweep = { oak: 7, vine: 12, staff: 2, willow: 16, curl: 20, graft: 15 }[art.grows];
  const spine: Point[] = [], up: Point[] = [], down: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, hold = Math.sin(Math.PI * t);
    const y = side * (art.grows === 'curl' || art.grows === 'graft' ? Math.sin(t * Math.PI * 2) * sweep : hold * sweep) + (art.grows === 'oak' ? (dice() - 0.5) * 13 * hold : 0);
    const swell = art.grows === 'vine' ? 1 + 0.16 * Math.sin(t * 16) : art.grows === 'oak' ? 0.92 + dice() * 0.3 : art.grows === 'staff' ? (i % 5 === 2 ? 1.28 : 1) : 1;
    const half = ((from + (to - from) * t) * swell) / 2;
    spine.push([t * length, y]);
    up.push([pad + t * length, mid + y - half]); down.push([pad + t * length, mid + y + half]);
  }
  const soft = art.grows !== 'oak', at = (t: number) => { const p = spine[Math.round(t * n)]!; return [pad + p[0], mid + p[1]] as const; };
  const outline = (a: readonly Point[], b: readonly Point[]) => `M${join(a, soft).slice(1)}${join([...b].reverse(), soft)}Z`;
  const half = (from + to) / 4;
  let under = '', over = '';
  const twig = (t: number, way: number, far: number) => {
    const [x, y] = at(t), tip: Point = [x + far * 0.62, y + way * far];
    under += line(`M${r(x)} ${r(y)}Q${r(x + far * 0.12)} ${r(y + way * far * 0.7)} ${r(tip[0])} ${r(tip[1])}`, INK, 15) + line(`M${r(x)} ${r(y)}Q${r(x + far * 0.12)} ${r(y + way * far * 0.7)} ${r(tip[0])} ${r(tip[1])}`, art.wood, 7);
    return tip;
  };
  if (art.grows === 'oak') for (const [t, way] of [[0.32, -1], [0.68, 1]] as const) { const [x, y] = at(t); under += shape(`M${r(x - 14)} ${r(y)}L${r(x + 20)} ${r(y + way * (half + 30))}L${r(x + 26)} ${r(y)}Z`, art.wood, 5); over += `<ellipse cx="${r(x + 30)}" cy="${r(y)}" rx="11" ry="7" fill="${art.woodDeep}"/><ellipse cx="${r(x + 30)}" cy="${r(y)}" rx="5" ry="3" fill="${art.wood}"/>`; }
  if (art.grows === 'vine') for (const [t, way] of [[0.38, 1], [0.66, -1]] as const) { const [x, y] = twig(t, way, 42); under += shape(`M${r(x)} ${r(y)}m-12 0a12 12 0 1 0 24 0a12 12 0 1 0 -24 0`, '#d8435a', 5) + dot(x - 4, y - 4, 3.4, '#ffd9c8'); }
  if (art.grows === 'staff') for (const t of [0.34, 0.66]) { const [x, y] = at(t); over += shape(`M${r(x - 10)} ${r(y - half - 7)}L${r(x + 10)} ${r(y - half - 7)}L${r(x + 10)} ${r(y + half + 7)}L${r(x - 10)} ${r(y + half + 7)}Z`, art.light, 4) + line(`M${r(x - 9)} ${r(y - half)}L${r(x + 9)} ${r(y + half)}M${r(x - 9)} ${r(y + half)}L${r(x + 9)} ${r(y - half)}`, art.ink, 3.4); }
  if (art.grows === 'willow') for (const [t, way] of [[0.3, 1], [0.55, -1], [0.78, 1]] as const) { const [x, y] = twig(t, way, 34); under += shape(`M${r(x)} ${r(y)}q26 ${r(-way * 14)} 50 ${r(way * 8)}q-28 ${r(way * 14)} -50 ${r(-way * 8)}Z`, art.ink, 4); }
  if (art.grows === 'curl') for (const [t, way] of [[0.3, -1], [0.64, 1]] as const) { const [x, y] = at(t), d = `M${r(x)} ${r(y)}C${r(x + 30)} ${r(y + way * 14)} ${r(x + 50)} ${r(y + way * 62)} ${r(x + 16)} ${r(y + way * 62)}C${r(x - 4)} ${r(y + way * 60)} ${r(x + 2)} ${r(y + way * 36)} ${r(x + 20)} ${r(y + way * 44)}`; under += line(d, INK, 15) + line(d, art.wood, 7); }
  const body = shape(outline(up, down), art.wood, 6);
  // Light falls from the upper left: the lower edge is dark, the upper one is cut with light.
  const shade = flat(outline(spine.map(([x, y], i) => [pad + x, mid + y + (down[i]![1] - mid - y) * 0.3] as const), down.map(([x, y]) => [x, y - 2] as const)), art.woodDeep);
  let marks = '';
  for (let i = 0; i < n; i += soft ? 2 : 1) { const [x, y] = [pad + spine[i]![0], mid + spine[i]![1]], step = length / n * (soft ? 2 : 1); marks += cuts([x + step * 0.1, y - half * 0.62, x + step * 0.95, y - half * 0.5], [x + step * 0.3, y - half * 0.1, x + step * 1.05, y - half * 0.05], 2, 1.7, art.grain); }
  const second = art.grows === 'graft' ? line(`M${spine.map(([x, y]) => `${r(pad + x)} ${r(mid - y)}`).join('L')}`, INK, to + 8) + line(`M${spine.map(([x, y]) => `${r(pad + x)} ${r(mid - y)}`).join('L')}`, art.ink, to - 2) : '';
  return { picture: picture(r(length + pad * 2), height, under, second, body, shade, marks, over), spine, root: [pad, mid], width: length + pad * 2, height };
}

/** One leaf of an arm, its stalk at (0, 0) and its tip up. */
function leaf(art: ArmArt, fill: string, vein: string, size: number): string {
  const s = (v: number) => r(v * size);
  const p = (...v: number[]) => v.map(s).join(' ');
  switch (art.grows) {
    case 'oak': return shape(`M0 0C${p(-10, -6, -22, -12, -14, -24)}C${p(-34, -26, -32, -44, -18, -46)}C${p(-32, -56, -24, -70, -12, -66)}C${p(-14, -80, -4, -88, 0, -92)}C${p(4, -88, 14, -80, 12, -66)}C${p(24, -70, 32, -56, 18, -46)}C${p(32, -44, 34, -26, 14, -24)}C${p(22, -12, 10, -6, 0, 0)}Z`, fill, 4) + line(`M0 0L${p(0, -76)}M${p(0, -30)}L${p(-13, -40)}M${p(0, -30)}L${p(13, -40)}M${p(0, -50)}L${p(-10, -60)}M${p(0, -50)}L${p(10, -60)}`, vein, 2.6);
    case 'vine': return shape(`M0 0C${p(-34, -12, -36, -52, 0, -76)}C${p(36, -52, 34, -12, 0, 0)}Z`, fill, 4) + line(`M0 0L${p(0, -60)}M${p(0, -18)}L${p(-15, -32)}M${p(0, -18)}L${p(15, -32)}M${p(0, -36)}L${p(-12, -48)}M${p(0, -36)}L${p(12, -48)}`, vein, 2.6);
    case 'staff': return shape(`M0 0C${p(-20, -20, -20, -60, 0, -94)}C${p(20, -60, 20, -20, 0, 0)}Z`, fill, 4) + flat(`M0 ${s(-8)}C${p(14, -26, 14, -58, 0, -84)}Z`, vein);
    case 'willow': return shape(`M0 0C${p(-14, -24, -12, -70, 4, -108)}C${p(14, -70, 14, -24, 0, 0)}Z`, fill, 4) + line(`M0 ${s(-6)}C${p(-2, -40, 0, -70, 3, -92)}`, vein, 2.6);
    case 'curl': return shape(`M0 0C${p(-26, -14, -28, -44, -8, -66)}C${p(-4, -54, 0, -50, 4, -58)}C${p(0, -80, 14, -92, 26, -92)}C${p(20, -78, 28, -60, 22, -38)}C${p(18, -18, 10, -6, 0, 0)}Z`, fill, 4) + line(`M0 ${s(-4)}C${p(-2, -26, 4, -44, 14, -66)}`, vein, 2.6);
    default: return shape(`M0 0C${p(-26, -8, -30, -36, -10, -48)}C${p(-16, -64, -6, -76, 0, -82)}C${p(6, -76, 16, -64, 10, -48)}C${p(30, -36, 26, -8, 0, 0)}Z`, fill, 4) + line(`M0 0L${p(0, -66)}M${p(0, -22)}L${p(-14, -32)}M${p(0, -22)}L${p(14, -32)}`, vein, 2.6);
  }
}

/** A fan of leaves, thrown outwards from the middle of the bottom edge. */
export function spray(art: ArmArt, count: number, dice: Dice): string {
  let out = '', stalks = '';
  for (let i = 0; i < count; i++) {
    const k = count === 1 ? 0.5 : i / (count - 1), a = -96 + k * 192 + (dice() - 0.5) * 16, far = 66 + dice() * 54 + (i % 2) * 26, rad = ((a - 90) * Math.PI) / 180;
    const x = 200 + Math.cos(rad) * far, y = 230 + Math.sin(rad) * far * 0.9, dark = i % 2 === 0;
    stalks += line(`M200 230Q${r(200 + Math.cos(rad) * far * 0.5)} ${r(230 + Math.sin(rad) * far * 0.3)} ${r(x)} ${r(y)}`, art.woodDeep, 6);
    const one = `<g transform="translate(${r(x)} ${r(y)}) rotate(${r(a + (dice() - 0.5) * 20)})">${leaf(art, dark ? art.deep : art.ink, dark ? art.ink : art.light, 1.12 + dice() * 0.34)}</g>`;
    out = dark ? one + out : out + one;
  }
  return picture(400, 300, stalks, out);
}

const petals = (count: number, near: number, far: number, wide: number, fill: string, vein: string, from = 0) => Array.from({ length: count }, (_, i) => {
  const a = from + (i * 360) / count;
  return `<g transform="translate(150 150) rotate(${r(a)})">${shape(`M0 ${-near}C${-wide} ${-near - (far - near) * 0.35} ${-wide * 0.9} ${-far + 8} 0 ${-far}C${wide * 0.9} ${-far + 8} ${wide} ${-near - (far - near) * 0.35} 0 ${-near}Z`, fill, 4)}${line(`M0 ${-near - 8}L0 ${-far + 20}`, vein, 3)}</g>`;
}).join('');

/** The flower that opens behind an owned node, back row and front row. Drawn 300 x 300 around its middle. */
export function bloom(art: ArmArt, rank: NodeRank): readonly [back: string, front: string] {
  if (rank === 'crown') return [picture(300, 300, petals(12, 60, 146, 24, art.deep, art.ink)), picture(300, 300, petals(12, 60, 124, 21, art.light, art.ink, 15))];
  if (rank === 'gift') return [picture(300, 300, petals(5, 40, 98, 24, art.deep, art.ink, 36)), picture(300, 300, petals(5, 40, 84, 22, art.ink, art.light))];
  return [picture(300, 300, petals(8, 50, 122, 26, art.deep, art.ink, 22.5)), picture(300, 300, petals(8, 50, 104, 24, art.light, art.ink))];
}

export const medalSize: Record<NodeRank, number> = { seed: 72, gift: 58, turn: 74, crown: 88 };
export type NodeLook = 'closed' | 'open' | 'owned';

/** The round piece that carries an emblem. Its edge says how much it changes: plain, scalloped or rayed. Drawn 300 x 300. */
export function medal(id: string, rank: NodeRank, art: ArmArt, look: NodeLook): string {
  const size = medalSize[rank], owned = look === 'owned', closed = look === 'closed';
  const face = owned ? art.ink : closed ? '#e6d8b8' : CREAM, rim = closed ? '#b9a47c' : '#e3a72c', rimDeep = closed ? '#7d6a52' : '#8f5b0e', ink = owned ? CREAM : closed ? '#54495c' : art.deep, cut = owned ? art.ink : face;
  const wave = (count: number, out: number, inn: number, sharp: boolean) => {
    let d = '';
    for (let i = 0; i < count * 2; i++) { const a = (i * Math.PI) / count - Math.PI / 2, far = i % 2 ? inn : out, b = a - Math.PI / count / 2, mid = (out + inn) / 2 + (i % 2 ? 4 : 4); d += i === 0 ? `M${r(150 + Math.cos(a) * far)} ${r(150 + Math.sin(a) * far)}` : sharp ? `L${r(150 + Math.cos(a) * far)} ${r(150 + Math.sin(a) * far)}` : `Q${r(150 + Math.cos(b) * mid)} ${r(150 + Math.sin(b) * mid)} ${r(150 + Math.cos(a) * far)} ${r(150 + Math.sin(a) * far)}`; }
    return `${d}Z`;
  };
  const edge = rank === 'crown' ? shape(wave(16, size + 22, size + 2, true), rim, 5) + `<circle cx="150" cy="150" r="${size + 1}" fill="${rimDeep}"/>` : rank === 'turn' ? shape(wave(8, size + 9, size - 1, false), rim, 5) : `<circle cx="150" cy="150" r="${size + 3}" fill="${rim}" stroke="${INK}" stroke-width="5"/>`;
  const inner = size - (rank === 'gift' ? 6 : 9);
  const disc = `<circle cx="150" cy="150" r="${inner}" fill="${face}" stroke="${INK}" stroke-width="4"/>` + (rank === 'crown' || rank === 'turn' ? `<circle cx="150" cy="150" r="${inner - 6}" fill="none" stroke="${owned ? art.light : rim}" stroke-width="2.5"/>` : '');
  const shade = owned ? `<path d="M${150 - inner * 0.72} ${150 + inner * 0.62}A${inner} ${inner} 0 0 0 ${150 + inner * 0.94} ${150 - inner * 0.2}A${inner * 1.25} ${inner * 1.25} 0 0 1 ${150 - inner * 0.72} ${150 + inner * 0.62}Z" fill="${art.deep}" opacity=".55"/>` : '';
  const scale = (inner * (rank === 'gift' ? 1.34 : 1.3)) / 64;
  return picture(300, 300, edge, disc, shade, `<g transform="translate(150 150) scale(${scale.toFixed(3)}) translate(-32 -32)">${nodeEmblem(id, ink, cut)}</g>`);
}

/** The old trunk with its roots in the gutter of the book. 620 x 1260, the fork at (310, 60). */
export function trunk(dice: Dice): string {
  const wood = '#74452f', deep = '#3d2230', light = '#bd7f50';
  const left = 'M262 40C276 200 236 330 246 470C254 640 226 800 196 930C172 1030 110 1096 20 1150C84 1146 116 1156 92 1206C140 1160 196 1150 232 1168C226 1206 236 1232 222 1256';
  const right = 'L300 1256C292 1222 306 1196 334 1186C366 1206 372 1232 380 1256C392 1214 404 1190 430 1166C476 1150 528 1164 590 1214C566 1160 556 1132 606 1130C520 1094 452 1030 432 930C404 800 378 640 380 470C384 330 352 200 364 40Z';
  let bark = '';
  for (let i = 0; i < 6; i++) { const x = 262 + i * 17; bark += cuts([x, 110, x - 6 - (3 - i) * 4, 470], [x + 9, 180, x + 4 - (3 - i) * 4, 560], 2, 4, i < 3 ? light : deep, (dice() - 0.5) * 20); bark += cuts([x - 10, 520, x - 22 + i * 4, 900], [x + 8, 600, x - 14 + i * 10, 960], 2, 5, i < 3 ? light : deep, (dice() - 0.5) * 24); }
  return picture(620, 1260, shape(left + right, wood, 8),
    flat('M330 46C350 200 336 330 338 470C340 660 356 820 378 950C396 1030 470 1094 600 1130C520 1094 452 1030 432 930C404 800 378 640 380 470C384 330 352 200 362 46Z', deep), bark,
    cuts([216, 960, 60, 1138], [262, 980, 210, 1150], 7, 5, light, -12), cuts([330, 1000, 340, 1176], [404, 980, 560, 1124], 7, 5, deep, 12),
    // A hollow, long grown over.
    shape('M282 640C270 680 276 740 304 758C332 742 338 684 322 642C310 622 294 622 282 640Z', deep, 6), flat('M290 660C284 692 290 726 304 740C318 724 322 690 314 660C306 646 296 648 290 660Z', '#150f22'), cuts([268, 640, 262, 760], [276, 620, 272, 770], 2, 4, light, 8));
}

/** A mass of far leaves, one colour, with light cut out of it. 600 x 420. */
export function crown(fill: string, light: string, dice: Dice): string {
  const n = 15, pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, far = 0.84 + dice() * 0.2; return [300 + Math.cos(a) * 262 * far, 210 + Math.sin(a) * 176 * far] as const; });
  let d = `M${r(pts[0]![0])} ${r(pts[0]![1])}`, marks = '';
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % n]!, mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, l = Math.hypot(mx - 300, my - 210) || 1, out = 46 + dice() * 18;
    d += `Q${r(mx + ((mx - 300) / l) * out)} ${r(my + ((my - 210) / l) * out)} ${r(q[0])} ${r(q[1])}`;
    marks += cuts([mx - 26, my + 4, mx - 8, my - 16], [mx + 6, my + 10, mx + 22, my - 10], 4, 3.4, light, 6);
  });
  for (let i = 0; i < 9; i++) { const x = 130 + dice() * 340, y = 110 + dice() * 190; marks += cuts([x, y, x + 20, y - 16], [x + 30, y + 8, x + 50, y - 8], 4, 3, light, 6); }
  return picture(600, 420, flat(`${d}Z`, fill), marks);
}

/** A sheet of night with a hole torn in it; several, one behind another, make a deep window. 1000 x 640. */
export function skyRing(fill: string, light: string, hole: number, dice: Dice): string {
  const n = 22;
  let d = '', rim = '';
  const at = (i: number) => { const a = (-i / n) * Math.PI * 2, far = hole * (0.95 + dice() * 0.1); return [500 + Math.cos(a) * far * 1.5, 300 + Math.sin(a) * far] as const; };
  const pts = Array.from({ length: n }, (_, i) => at(i));
  pts.forEach((p, i) => { const q = pts[(i + 1) % n]!, mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; d += `${i ? '' : `M${r(p[0])} ${r(p[1])}`}Q${r(mx + (500 - mx) * 0.17)} ${r(my + (300 - my) * 0.17)} ${r(q[0])} ${r(q[1])}`; rim += cuts([mx + (mx - 500) * 0.06, my + (my - 300) * 0.06, mx + (mx - 500) * 0.14, my + (my - 300) * 0.16], [mx + (mx - 500) * 0.06 + 14, my + (my - 300) * 0.06 + 5, mx + (mx - 500) * 0.16 + 12, my + (my - 300) * 0.18], 3, 1.6, light); });
  return picture(1000, 640, flat(`M0 0L1000 0L1000 640L0 640Z${d}Z`, fill), rim);
}

/** A paper star for a thread. */
export const nightStar = (fill: string) => picture(120, 120, shape('M60 6L70 46L112 56L72 70L62 114L50 70L8 60L48 48Z', fill, 4, '#8f5b0e'));
