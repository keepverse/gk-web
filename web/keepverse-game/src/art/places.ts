import { cuts, flat, line, picture, shape } from './draw.ts';
import { cloud, keep, moon, pine, ridge } from './scenery.ts';

type Dice = () => number;
const r = Math.round;

/** The painted sky at the very back, cut with a scalloped top like a theatre. */
const heaven = (dice: Dice, top: string, low: string, stars: boolean) => { let d = 'M0 400L0 90'; for (let i = 0; i < 10; i++) d += `Q${i * 100 + 50} ${r(20 - dice() * 30)} ${i * 100 + 100} 90`; return picture(1000, 400, `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="0.75" stop-color="${low}"/></linearGradient></defs>`, flat(`${d}L1000 400Z`, 'url(#s)'),
  stars ? Array.from({ length: 46 }, () => { const x = r(20 + dice() * 960), y = r(70 + dice() * 200), s = 2 + dice() * 5; return flat(`M${x} ${r(y - s)}L${r(x + s * 0.3)} ${r(y - s * 0.3)}L${r(x + s)} ${y}L${r(x + s * 0.3)} ${r(y + s * 0.3)}L${x} ${r(y + s)}L${r(x - s * 0.3)} ${r(y + s * 0.3)}L${r(x - s)} ${y}L${r(x - s * 0.3)} ${r(y - s * 0.3)}Z`, '#fff3c9'); }).join('') : cuts([40, 150, 300, 146], [520, 260, 960, 268], 7, 2.4, '#fff6e0')); };
const mill = (fill: string, light: string, window: string) => picture(360, 420,
  flat('M118 420L140 170L220 170L246 420Z', fill), flat('M128 176L180 96L232 176Z', light), cuts([150, 190, 142, 410], [212, 190, 224, 410], 6, 4, light), flat('M168 250C168 234 192 234 192 250L192 284L168 284ZM160 420L160 356C160 334 200 334 200 356L200 420Z', window),
  ...[24, 114, 204, 294].map(a => `<g transform="translate(180 168) rotate(${a})">${line('M0 0L150 0', fill, 9)}${shape('M34 6L148 6L148 40L34 32Z', '#f2e4c8', 4, fill)}${line('M62 8L62 34M90 8L90 36M118 8L118 38M36 20L148 24', fill, 3)}</g>`), `<circle cx="180" cy="168" r="11" fill="${fill}"/>`);
const cottage = (fill: string, light: string, window: string) => picture(330, 250,
  flat('M40 250L40 138L290 138L290 250Z', light), line('M40 190L290 190M100 138L100 250M176 138L176 250M240 138L240 250M40 190L100 138M240 138L290 190', fill, 8), flat('M14 146L74 38L262 30L320 146Z', fill), cuts([84, 48, 40, 136], [250, 42, 292, 136], 12, 3.4, light), flat('M212 46L212 4L242 4L242 46Z', fill), flat('M118 206L160 206L160 236L118 236ZM192 250L192 202L226 202L226 250Z', window), line('M139 206L139 236M118 221L160 221', fill, 4));
const chapel = (fill: string, light: string, window: string) => picture(330, 430,
  flat('M50 430L50 250L170 190L290 250L290 430Z', fill), flat('M120 250L120 130L170 34L220 130L220 250Z', fill), line('M170 40L170 2M156 14L184 14', fill, 8), cuts([72, 262, 72, 420], [272, 262, 272, 420], 9, 4, light), cuts([170, 60, 138, 128], [176, 70, 204, 128], 5, 4, light),
  flat('M154 168C154 146 186 146 186 168L186 206L154 206ZM84 320C84 296 112 296 112 320L112 368L84 368ZM228 320C228 296 256 296 256 320L256 368L228 368ZM146 430L146 352C146 318 194 318 194 352L194 430Z', window), line('M170 148L170 206M98 300L98 368M242 300L242 368', fill, 4));
const birch = (dice: Dice, leaf: string, light: string) => { const k = dice() * 16; return picture(220, 420,
  flat('M100 420C104 300 98 200 106 90L120 90C118 200 124 300 126 420Z', '#f4ecd8'), cuts([101, 120, 113, 124], [103, 400, 117, 404], 13, 3, '#2a2433'), line(`M110 190L66 130M116 240L164 166M112 150L142 92`, '#e6dcc4', 7),
  ...[[110, 62 + k / 2, 62], [56, 116, 46], [166, 146 - k, 50], [150, 78, 44], [70, 52, 40]].map(([x, y, s]) => shape(Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * 6.283, d = s! * (0.82 + dice() * 0.3); return `${i ? 'L' : 'M'}${r(x! + Math.cos(a) * d)} ${r(y! + Math.sin(a) * d * 0.86)}`; }).join('') + 'Z', leaf, 0) + cuts([x! - s! * 0.5, y! - s! * 0.3, x! - s! * 0.3, y! + s! * 0.1], [x! + s! * 0.4, y! - s! * 0.4, x! + s! * 0.5, y! + s! * 0.1], 4, 3.4, light, 4))); };
const bare = (dice: Dice, fill: string, light: string) => { const k = r(dice() * 20); return picture(300, 400,
  flat(`M134 400C142 320 138 250 146 190L120 ${140 + k}L60 104L62 98L124 126L112 60L120 58L150 150L170 ${84 - k}L178 84L170 160L226 110L270 112L270 118L230 120L176 186C176 250 178 330 190 400L170 392L162 404L150 392Z`, fill), line(`M84 112L70 64M190 142L214 70M214 70L206 40M120 90L96 50M226 116L246 84`, fill, 6), cuts([148, 220, 144, 380], [170, 210, 176, 380], 4, 3.6, light)); };
const standing = (fill: string, light: string) => picture(460, 250,
  flat('M30 250L42 60L84 30L112 66L116 250ZM142 250L150 24L196 4L220 40L226 250ZM320 250L330 78L366 50L398 84L406 250Z', fill), flat('M132 60L236 30L240 62L136 92Z', fill), cuts([56, 80, 52, 240], [100, 80, 104, 240], 5, 4.4, light), cuts([164, 60, 160, 240], [208, 50, 212, 240], 5, 4.4, light), cuts([342, 96, 336, 240], [388, 96, 394, 240], 4, 4.4, light));
const bridge = (fill: string, light: string) => picture(900, 220,
  flat('M0 220L0 84C160 34 320 22 450 22C580 22 740 34 900 84L900 220L836 220C836 130 690 130 690 220L640 220C640 104 480 104 480 220L420 220C420 104 260 104 260 220L210 220C210 130 64 130 64 220Z', fill), line('M0 74C160 24 320 12 450 12C580 12 740 24 900 74', light, 8), cuts([40, 90, 34, 150], [860, 90, 866, 150], 26, 3.4, light), flat('M430 22L430 -40L470 -40L470 22Z', fill), flat('M440 -30L460 -30L460 -6L440 -6Z', '#ffd27a'));
const reeds = (dice: Dice, fill: string, head: string) => picture(260, 300, ...Array.from({ length: 11 }, (_, i) => { const x = 30 + i * 20 + dice() * 10, lean = (dice() - 0.5) * 60, top = 20 + dice() * 90; return line(`M${r(x)} 300Q${r(x)} ${r(top + 120)} ${r(x + lean)} ${r(top)}`, fill, 8) + (i % 2 ? shape(`M${r(x + lean - 6)} ${r(top + 30)}C${r(x + lean - 9)} ${r(top)} ${r(x + lean + 7)} ${r(top - 8)} ${r(x + lean + 7)} ${r(top + 28)}Z`, head, 0) : ''); }));
const crane = (fill: string, light: string) => picture(340, 420, line('M90 420L120 60L150 420M100 300L140 300M108 200L134 200M120 60L320 110M120 60L40 130L96 300', fill, 13), line('M300 106L300 250', fill, 5), shape('M272 250L330 246L334 296L268 300Z', light, 6, fill), line('M300 246L272 250M300 246L330 246', fill, 4), cuts([280, 262, 278, 292], [322, 258, 324, 290], 4, 3, fill));

/** One thing behind or beside the field. Art only: where it stands is in world units, x to the right, z to the reader. */
export interface PlacePiece { picture: string; x: number; z: number; size: number; turn?: number; y?: number; hang?: boolean; glow?: number }
export interface PlaceMood { name: string; sun: string; power: number; from: readonly [number, number, number]; sky: string; ground: string; fill: number; rim: string; shade: string; candle: number; far: readonly [string, string, string, string]; heaven: readonly [string, string]; window: string }

/** Light by the hour. `far` colours the land from the horizon to the trees. */
const hours: readonly PlaceMood[] = [
  { name: 'dawn', sun: '#ffdcc0', power: 3.3, from: [-12, 10, 6], sky: '#b4b6f2', ground: '#7d5560', fill: 1.15, rim: '#ff9fb0', shade: '#4b2c5e', candle: 0.7, far: ['#e0a0a4', '#9a7fb0', '#3d7f80', '#22565a'], heaven: ['#7c6cb8', '#ffc39a'], window: '#ffe08a' },
  { name: 'day', sun: '#fff0d0', power: 3.5, from: [-8, 16, 8], sky: '#c3d8ff', ground: '#8d7148', fill: 1.3, rim: '#a8c4ff', shade: '#3c3b66', candle: 0.35, far: ['#a9c3c9', '#7d9fa8', '#5b9a5c', '#2c6b4c'], heaven: ['#5fa6d6', '#e9f0dc'], window: '#3f3a5c' },
  { name: 'dusk', sun: '#ffdcae', power: 3.5, from: [-11, 12.5, 7], sky: '#9fb2ee', ground: '#7a4a34', fill: 1.15, rim: '#86a4ff', shade: '#37305f', candle: 1, far: ['#b98aa6', '#6f6a9f', '#2f7472', '#1f5552'], heaven: ['#3f3a78', '#f0a070'], window: '#ffd27a' },
  { name: 'night', sun: '#c4d2ff', power: 2.7, from: [7, 14, 8], sky: '#7285dc', ground: '#4a3350', fill: 1.25, rim: '#7c9bff', shade: '#1b1a46', candle: 1.9, far: ['#4c5590', '#39406f', '#234f66', '#173a4c'], heaven: ['#141a45', '#3f5599'], window: '#ffcf6b' },
];
const skies = ['clear', 'rain', 'clear', 'leaves', 'clear', 'snow'] as const;
export type Sky = (typeof skies)[number];

/** The words of a contract's title that tell what land it lies in. */
const lands: readonly [RegExp, string][] = [[/mill|granary|tanner|gate|yard|village|farm/i, 'village'], [/reed|ford|drown|crossing|marsh|lake|river/i, 'marsh'], [/birch|hollow|wood|forest/i, 'birches'], [/hill|moor|gallow|grave/i, 'moor'], [/quarry|mine|stone/i, 'quarry'], [/bridge|toll|road/i, 'bridge']];

const hash = (text: string): number => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** The land, the hour and the weather of a contract, from its title. The same title always looks the same. */
export function placeOf(title: string, dice: (seed: number) => Dice): { mood: PlaceMood; sky: Sky; pieces: PlacePiece[] } {
  const seed = hash(title), d = dice(seed % 99991), mood = hours[(seed >>> 3) % hours.length]!, sky = skies[(seed >>> 9) % skies.length]!;
  const land = lands.find(([words]) => words.test(title))?.[1] ?? ['village', 'marsh', 'birches', 'moor', 'quarry', 'bridge'][(seed >>> 13) % 6]!, [f0, f1, f2, f3] = mood.far;
  const lit = (c: string, k: number) => `#${[1, 3, 5].map(i => Math.min(255, r(parseInt(c.slice(i, i + 2), 16) * (1 - k) + 255 * k)).toString(16).padStart(2, '0')).join('')}`;
  const pieces: PlacePiece[] = [], add = (picture: string, x: number, z: number, size: number, more: Partial<PlacePiece> = {}) => pieces.push({ picture, x, z, size, ...more });
  const far = ridge(d, f0, lit(f0, 0.35), land === 'marsh' ? 130 : 250, land === 'marsh' || land === 'birches' ? 0 : 1), middle = ridge(d, f1, lit(f1, 0.3), land === 'quarry' ? 290 : 200, land === 'quarry' ? 1 : land === 'moor' ? 0 : 1), near = ridge(d, f2, lit(f2, 0.3), land === 'marsh' ? 90 : 150, 0);
  add(heaven(d, ...mood.heaven, mood.name === 'night'), 0, -10.42, 5.6, { glow: 0.12 });
  add(far, -4.6, -10.2, 3.1); add(far, 7.4, -10.15, 2.9); add(middle, 2.4, -9.7, 3.2); add(near, -5.6, -9, 2.7); add(near, 6, -9.05, 2.8);
  if (sky === 'clear' || mood.name === 'night') add(moon(), d() < 0.5 ? 5.8 : -3.4, -10.6, 1.6, { y: 5.2, hang: true, glow: mood.name === 'day' ? 1 : 0.7 });
  const puffs = sky === 'clear' ? 2 : 4, puff = cloud(d);
  for (let i = 0; i < puffs; i++) add(puff, -9 + i * (18 / puffs) + d() * 3, -9.7 - d() * 0.8, 1 + d() * 0.6, { y: 4 + d() * 1.8, hang: true });
  const dark = f3, pale = lit(f3, 0.34), tree = [0, 1].map(() => pine(d, dark, pale)), white = [0, 1].map(() => birch(d, mood.name === 'day' ? '#d9a63a' : '#c98a3c', '#f3d98c')), dead = bare(d, '#3b3046', '#7d6d86'), reed = reeds(d, lit(f3, 0.12), '#7a4a2e');
  const back: [number, number][] = [[-11.2, -8.6], [-9.7, -8.9], [-8.2, -8.5], [3.2, -8.7], [4.5, -8.3], [9, -8.6], [10.4, -8.2], [11.7, -8.6]], side: [number, number, number][] = [[-10.2, -6.6, 0.25], [-11.6, -4.6, 0.4], [10.9, -6.2, -0.25], [11.8, -3.9, -0.4], [-8.9, -7.5, 0.1], [9.3, -7.3, -0.1]];
  const grow = (i: number): string => (land === 'birches' ? white[i % 2]! : land === 'moor' ? (i % 3 ? dead : tree[0]!) : land === 'marsh' ? (i % 3 === 0 ? dead : reed) : land === 'village' ? (i % 2 ? white[0]! : tree[1]!) : tree[i % 2]!);
  const tall = land === 'marsh' ? 0.92 : land === 'moor' ? 0.9 : 1;
  back.forEach(([x, z], i) => add(grow(i), x + (d() - 0.5), z, (1.15 + d() * 0.4) * tall));
  side.forEach(([x, z, turn], i) => add(grow(i + 3), x, z, (1.2 + d() * 0.4) * tall, { turn }));
  const wall = lit(f1, 0.05), paleWall = lit(f1, 0.3), w = mood.window;
  if (land === 'village') { add(mill(wall, paleWall, w), -7, -9.35, 1.95, { turn: 0.06 }); add(cottage(lit('#7a3b3f', 0.06), '#e6cfa2', w), 0.2, -8.75, 1.15); add(cottage(lit('#5d4a7a', 0.05), '#d9c39a', w), 7.6, -8.9, 1.3); }
  else if (land === 'marsh') { add(chapel(wall, paleWall, w), -6.6, -9.3, 1.7, { turn: 0.07 }); for (const [x, z] of [[-2.5, -8.6], [1, -8.7], [6.6, -8.5], [-10.4, 0.4], [11.2, 0.2]] as const) add(reed, x, z, 0.95 + d() * 0.3); }
  else if (land === 'birches') { add(cottage('#5a4268', '#dcc69c', w), 6.8, -8.8, 1.15); add(standing('#5c6078', '#9aa0b4'), -5.8, -8.8, 0.95); }
  else if (land === 'moor') { add(standing('#5c6078', '#9aa0b4'), -4.8, -8.75, 1.35); add(keep(wall, paleWall, w), 7.2, -9.4, 1.6); }
  else if (land === 'quarry') { add(crane('#5b3a34', '#a9a7b6'), -6.4, -8.9, 1.6); add(crane('#4a3350', '#a9a7b6'), 7, -9.2, 1.25, { turn: 0.1 }); }
  else { add(bridge(lit(f1, 0.1), lit(f1, 0.42)), -3.6, -8.85, 1.85); add(keep(wall, paleWall, w), 7.6, -9.35, 1.8); }
  return { mood, sky, pieces };
}
