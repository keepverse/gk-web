import { cuts, flat, line, picture, shape } from './draw.ts';

const ink = '#1b1830';
type Dice = () => number;

/** A standing piece on a hex: where it may stand and how it moves. */
export interface Prop { draw: (dice: Dice) => string; count: number; size: number; spread: number; sway: number; glow?: number; /** Keep it at the far side so that it never hides an actor. */ behind?: boolean; margin?: number }

export interface GroundArt {
  /** The printed hex: 200 x 200, pointed side up. */
  tile: (dice: Dice) => string;
  /** Height of its top above the page. */
  lift: number;
  props: readonly Prop[];
  /** Colour and strength of light it throws. */
  light?: { colour: string; strength: number };
  /** Ink used by chips, splashes and dust that come off it. */
  chip: string;
  paper?: string;
}

const hex = 'M100 3L184 51.5L184 148.5L100 197L16 148.5L16 51.5Z';
const inner = 'M100 15L173.500 57.500L173.500 142.500L100 185L26.500 142.500L26.500 57.500Z';
const printed = (fill: string, edge: string, ...marks: string[]) => picture(200, 200, flat(hex, fill), line(inner, edge, 2.4), ...marks);
const spots = (dice: Dice, count: number, make: (x: number, y: number) => string, r = 62) => Array.from({ length: count }, () => {
  const a = dice() * 6.283, d = Math.sqrt(dice()) * r;
  return make(Math.round(100 + Math.cos(a) * d), Math.round(100 + Math.sin(a) * d));
}).join('');
const pick = <T>(dice: Dice, of: readonly T[]): T => of[Math.floor(dice() * of.length)]!;

const tuft = (colour: string) => (x: number, y: number) => cuts([x - 9, y - 9, x - 2, y + 4], [x + 9, y - 10, x + 2, y + 4], 4, 2.6, colour);
const edgeCuts = (colour: string) => cuts([32, 62, 44, 70], [32, 138, 44, 132], 9, 1.9, colour) + cuts([168, 62, 156, 70], [168, 138, 156, 132], 9, 1.9, colour);

const blade = (x: number, top: number, lean: number, w: number, fill: string) => shape(`M${x - w} 200C${x - w} ${120 + top / 3} ${x + lean * 0.3 - w} ${top + 50} ${x + lean} ${top}C${x + lean * 0.5 + w} ${top + 56} ${x + w} ${130 + top / 4} ${x + w} 200Z`, fill, 5);
const flame = (colours: readonly [string, string, string]) => (dice: Dice) => {
  const k = dice() * 16 - 8;
  return picture(160, 220,
    shape(`M80 220C26 220 8 178 24 136C32 114 48 104 44 74C66 88 72 104 72 118C86 92 ${88 + k} 52 ${74 + k} 8C118 38 120 84 118 104C128 98 130 88 130 74C156 108 158 150 146 180C136 208 112 220 80 220Z`, colours[0], 5),
    flat(`M80 218C44 218 30 188 42 158C50 140 60 134 60 116C76 126 80 138 80 150C92 132 ${96 + k / 2} 106 ${88 + k / 2} 74C116 104 112 128 110 142C118 138 120 130 120 124C134 152 132 176 124 194C116 212 100 218 80 218Z`, colours[1]),
    flat('M80 218C58 218 52 198 60 180C66 168 74 164 76 150C88 164 90 172 90 180C96 176 98 170 98 166C110 190 104 216 80 218Z', colours[2]));
};

const pebble = (x: number, y: number) => shape(`M${x - 7} ${y}C${x - 6} ${y - 8} ${x + 6} ${y - 9} ${x + 9} ${y}C${x + 6} ${y + 4} ${x - 4} ${y + 4} ${x - 7} ${y}Z`, '#cdb58a', 2.5, '#7d6546');
const daisy = (x: number, y: number) => line(`M${x} ${y}L${x + 2} ${y + 14}`, '#7c8a45', 3) + [0, 1, 2, 3, 4].map(i => `<circle cx="${(x + Math.cos(i * 1.257) * 5).toFixed(1)}" cy="${(y + Math.sin(i * 1.257) * 5).toFixed(1)}" r="3.600" fill="#fffaf0"/>`).join('') + `<circle cx="${x}" cy="${y}" r="3" fill="#d98a2b"/>`;
/** What a bare hex may show: meadow, stones, ruts, flowers. */
const openMarks: readonly ((d: Dice) => string)[] = [
  d => spots(d, 6, tuft('#8f9150')) + spots(d, 1, daisy),
  d => spots(d, 5, pebble) + spots(d, 2, tuft('#8f9150')),
  d => line(`M34 ${112 + d() * 20}C70 ${92 + d() * 20} 120 130 168 ${100 + d() * 20}M40 ${134 + d() * 14}C80 116 126 152 164 126`, '#c4a566', 5) + spots(d, 3, tuft('#a39a58')),
  d => spots(d, 4, daisy) + spots(d, 4, tuft('#7f8a45')),
  d => line(`M70 40L${86 + d() * 10} 74L64 100L96 128L88 164M86 74L124 88L150 76M96 128L130 138`, '#b59556', 3.5) + spots(d, 3, pebble),
];

/** One arm of a bramble: it arches over and comes down again, pale thorns on its back. */
const arm = (x1: number, x2: number, top: number, wide: number, fill: string) => {
  const middle = (x1 + x2) / 2, half = (x2 - x1) / 2, on = (k: number) => [middle - Math.cos(k * Math.PI) * half, 216 - Math.sin(k * Math.PI) ** 0.7 * (216 - top)] as const;
  const d = `M${Array.from({ length: 13 }, (_, i) => on(i / 12).map(Math.round).join(' ')).join('L')}`;
  const thorns = [0.16, 0.29, 0.42, 0.56, 0.7, 0.84].map(k => { const [x, y] = on(k), out = Math.atan2(y - 230, x - middle), at = (turn: number, far: number) => `${Math.round(x + Math.cos(out + turn) * far)} ${Math.round(y + Math.sin(out + turn) * far)}`; return shape(`M${at(-1.35, 12)}L${at(0.25, 36)}L${at(1.35, 12)}Z`, '#f3dfb6', 4); }).join('');
  return line(d, ink, wide + 10) + line(d, fill, wide) + line(d, '#b0708c', 3.5) + thorns;
};
/** The dark mass behind the arms: nobody looks or walks through it. */
const thicket = (tall: number) => shape(`M${Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (1 - i / 24), k = i % 2 ? 1 : 0.84; return `${Math.round(150 + Math.cos(a) * 144 * k)} ${Math.round(220 - Math.sin(a) * tall * k)}`; }).join('L')}Z`, '#46303f', 6) + cuts([54, 176, 74, 210], [244, 170, 226, 210], 12, 5, '#6b4a5e', 8);
const leaves = (at: readonly (readonly [number, number])[]) => at.map(([x, y], i) => i % 2 ? shape(`M${x - 9} ${y}C${x - 9} ${y - 13} ${x + 9} ${y - 13} ${x + 9} ${y}C${x + 9} ${y + 11} ${x - 9} ${y + 11} ${x - 9} ${y}Z`, '#e0456c', 4) : shape(`M${x} ${y}C${x + 12} ${y - 20} ${x + 32} ${y - 16} ${x + 36} ${y - 2}C${x + 24} ${y + 11} ${x + 8} ${y + 11} ${x} ${y}Z`, '#6b9a4f', 4)).join('');

const grounds: Record<string, GroundArt> = {
  'ground.open': {
    lift: 0.1, chip: '#d8c08c', props: [],
    tile: d => printed(pick(d, ['#eedfb8', '#e8d7a9', '#f2e6c6', '#e4d3a2']), '#b99c62', edgeCuts('#c6aa70'), openMarks[Math.floor(d() * openMarks.length)]!(d)),
  },
  // A dark mouth with stakes at its bottom, and the earth that came out of it.
  'ground.pit': {
    lift: 0.05, chip: '#8a5f3c', props: [],
    tile: d => printed(pick(d, ['#eedfb8', '#e8d7a9']), '#b99c62', edgeCuts('#c6aa70'), shape('M40 92C48 58 82 42 112 46C148 50 168 76 164 108C160 142 128 160 94 156C58 152 34 126 40 92Z', '#a9774a', 5), shape('M52 98C58 72 84 60 110 62C138 66 152 84 150 108C146 132 122 146 96 142C68 138 48 122 52 98Z', '#2b1d22', 5),
      ...[[74, 126], [98, 134], [124, 124], [88, 108], [112, 104]].map(([x, y]) => shape(`M${x! - 6} ${y}L${x! + d() * 4 - 2} ${y! - 30}L${x! + 6} ${y}Z`, '#d9b98c', 3)), cuts([46, 70, 58, 80], [150, 66, 140, 78], 7, 2.4, '#5b3b2a'), spots(d, 5, (x, y) => (Math.hypot(x - 100, y - 102) > 58 ? flat(`M${x - 7} ${y + 2}L${x} ${y - 6}L${x + 8} ${y + 3}Z`, '#8a5f3c') : ''), 80)),
  },
  'ground.brush': {
    lift: 0.14, chip: '#5f8a3c',
    tile: d => printed('#93ab57', '#4f6b2f', edgeCuts('#5f7d38'), spots(d, 9, tuft('#3f5c2c'))),
    props: [
      { count: 3, size: 0.95, spread: 0.72, sway: 0.05, behind: true, margin: 5, draw: d => picture(220, 200, blade(50, 74, -36, 10, '#3e6b35'), blade(170, 66, 40, 10, '#3e6b35'), blade(82, 30, -22, 12, '#5f8f3f'), blade(140, 22 + d() * 24, 26, 12, '#5f8f3f'), blade(112, 4 + d() * 20, 4, 13, '#86ad4c'), line('M104 190C108 130 110 90 112 50M88 190C86 140 80 100 70 70', '#2c4a2a', 3)) },
      { count: 2, size: 0.5, spread: 0.62, sway: 0.07, margin: 5, draw: () => picture(200, 200, blade(60, 90, -30, 11, '#5f8f3f'), blade(140, 84, 32, 11, '#5f8f3f'), blade(100, 44, 4, 13, '#a3c25a')) },
    ],
  },
  'ground.ember': {
    lift: 0.08, chip: '#2a1a22', light: { colour: '#ff8a24', strength: 1 }, paper: '#4a3038',
    tile: d => printed('#3a2530', '#1b1020', cuts([40, 70, 150, 92], [50, 140, 164, 126], 6, 3.4, '#1f131d'), line(`M52 ${70 + d() * 20}L86 92L78 124L118 138L146 ${118 + d() * 20}M86 92L124 70L150 84M118 138L112 166`, '#ff8a2b', 5), line('M52 78L86 92L78 124L118 138L146 126M86 92L124 70', '#ffe08a', 2), spots(d, 5, (x, y) => `<circle cx="${x}" cy="${y}" r="3.500" fill="#ffb04a"/>`)),
    props: [
      { count: 2, size: 0.8, spread: 0.66, sway: 0.16, behind: true, glow: 0.5, margin: 5, draw: flame(['#c92f1c', '#f2671f', '#ffc247']) },
      { count: 3, size: 0.44, spread: 0.7, sway: 0.22, glow: 0.7, margin: 4, draw: flame(['#ea4f24', '#ff9a2e', '#ffe489']) },
    ],
  },
  'ground.water': {
    lift: 0.05, chip: '#2f86ae', paper: '#dbeef0',
    tile: d => printed('#2f83a8', '#174d70', ...[52, 82, 112, 142].map((y, i) => line(`M${36 + i % 2 * 12} ${y}q12 -11 24 0t24 0t24 0t24 0${i % 2 ? '' : 't24 0'}`, i % 2 ? '#7cc4d6' : '#1f6288', 4)), spots(d, 3, (x, y) => line(`M${x - 8} ${y}q8 -6 16 0`, '#d6f1f2', 3))),
    props: [0, 1, 2].map(i => ({ count: 1, size: 0.66 - i * 0.04, spread: 0.01, sway: 0, margin: 4, draw: () => picture(300, 70, shape(`M4 70L4 40C20 ${8 + i * 4} 42 14 46 34C40 28 32 32 34 40C52 46 66 36 76 24C90 8 112 14 116 34C110 28 102 32 104 40C122 46 136 36 146 24C160 8 182 14 186 34C180 28 172 32 174 40C192 46 206 36 216 24C230 8 252 14 256 34C250 28 242 32 244 40C264 46 284 40 296 30L296 70Z`, ['#57acc8', '#3f95b6', '#7fc6d8'][i]!, 4)) })),
  },
  'ground.ice': {
    lift: 0.12, chip: '#bfe6f2',
    tile: d => printed('#bfe3ee', '#5fa3c0', flat('M100 15L173 57L120 96Z', '#e3f6fa'), flat('M26 142L84 110L100 185Z', '#9fd0e2'), line(`M100 15L${112 + d() * 16} 96L173 142M${116 + d() * 8} 96L60 118L26 90M60 118L84 176`, '#f8ffff', 4), line('M120 98L62 122', '#5fa3c0', 2.5)),
    props: [
      { count: 2, size: 0.72, spread: 0.72, sway: 0, glow: 0.28, behind: true, draw: d => { const t = d() * 24; return picture(180, 200, shape(`M20 200L34 110L58 ${70 + t}L72 130L84 ${22 + t / 2}L110 4L124 120L142 ${84 - t}L160 120L166 200Z`, '#a9dcec', 5, '#1f5f86'), flat(`M84 ${22 + t / 2}L110 4L124 120L118 200L92 200Z`, '#e8fbff'), flat(`M34 110L58 ${70 + t}L60 200L24 198Z`, '#d4f1f8'), cuts([136, 110, 130, 190], [152, 126, 156, 190], 3, 3, '#4f9fc2')); } },
      { count: 2, size: 0.34, spread: 0.66, sway: 0, glow: 0.3, draw: () => picture(160, 160, shape('M14 160L40 64L64 110L88 20L116 96L134 70L150 160Z', '#cfeff7', 6, '#1f5f86'), flat('M88 20L116 96L112 156L90 156Z', '#f6ffff')) },
    ],
  },
  'ground.stone': {
    lift: 0.1, chip: '#8d93a3',
    tile: d => printed('#cfc19c', '#8d7c57', edgeCuts('#a8976c'), spots(d, 6, (x, y) => shape(`M${x - 9} ${y}L${x - 4} ${y - 8}L${x + 7} ${y - 6}L${x + 10} ${y + 2}Z`, '#9a98a0', 2.5))),
    props: [
      { count: 1, size: 1.12, spread: 0.1, sway: 0, behind: true, draw: d => { const t = d() * 20; return picture(240, 260, shape(`M26 260L18 150L48 ${70 + t}L92 52L112 ${10 + t / 2}L168 20L190 78L222 118L226 260Z`, '#7d8394', 6), flat(`M112 ${10 + t / 2}L168 20L190 78L222 118L226 260L150 260L160 150L128 90Z`, '#4d5366'), flat(`M48 ${70 + t}L92 52L112 ${10 + t / 2}L124 40L96 84L60 100Z`, '#b9bfca'), cuts([40, 120, 44, 240], [110, 110, 124, 246], 7, 4.5, ink), cuts([176, 110, 172, 240], [212, 130, 212, 246], 4, 3.5, '#8d93a3'), line('M84 150L84 196M84 150L104 168L84 178M84 168L66 184', '#ffe08a', 6)); } },
      { count: 1, size: 0.56, spread: 0.3, sway: 0, draw: () => picture(200, 150, shape('M10 150L22 78L70 40L128 26L176 70L192 150Z', '#9aa0af', 6), flat('M128 26L176 70L192 150L118 150L132 84Z', '#616779'), cuts([40, 84, 42, 142], [104, 64, 108, 144], 5, 4, ink)) },
    ],
  },
  // A wall of thorns: as closed as stone, but it can be got through.
  'ground.bramble': {
    lift: 0.14, chip: '#7d3f5c', paper: '#e9d6c0',
    tile: d => printed('#6d5560', '#3d2a38', edgeCuts('#4a3444'), spots(d, 9, (x, y) => line(`M${x - 12} ${y + 4}Q${x} ${y - 12} ${x + 12} ${y + 3}`, '#3d2a38', 4)), spots(d, 4, (x, y) => `<circle cx="${x}" cy="${y}" r="4" fill="#d2456a"/>`)),
    props: [
      { count: 1, size: 1.52, spread: 0.06, sway: 0.01, behind: true, margin: 5, draw: d => { const t = d() * 20; return picture(300, 220, thicket(196), arm(18, 176, 58 + t, 15, '#6d3a56'), arm(118, 284, 40 + t / 2, 15, '#7d4463'), arm(62, 236, 104, 16, '#8a4c6c'), leaves([[70, 130], [204, 96], [150, 70 + t], [112, 168], [226, 160], [184, 138]])); } },
      { count: 2, size: 0.62, spread: 0.6, sway: 0.016, margin: 5, draw: () => picture(300, 220, thicket(150), arm(30, 190, 96, 17, '#7d4463'), arm(120, 276, 80, 17, '#8a4c6c'), leaves([[90, 150], [212, 140]])) },
    ],
  },
  // What a fire leaves: soft and grey, with black stumps that hide nobody.
  'ground.ash': {
    lift: 0.08, chip: '#a9a3ab', paper: '#e8e2dc',
    tile: d => printed('#a59fa6', '#6d6671', edgeCuts('#857e88'), spots(d, 7, (x, y) => shape(`M${x - 10} ${y + 3}C${x - 8} ${y - 6} ${x + 8} ${y - 7} ${x + 11} ${y + 2}C${x + 6} ${y + 6} ${x - 6} ${y + 7} ${x - 10} ${y + 3}Z`, '#c9c3c8', 2, '#857e88')), spots(d, 5, (x, y) => line(`M${x - 7} ${y}L${x + 6} ${y - 4}`, '#2f2833', 4))),
    props: [{ count: 2, size: 0.4, spread: 0.7, sway: 0, margin: 4, draw: d => { const t = d() * 24; return picture(170, 170, shape(`M30 170L36 ${96 - t}L50 ${74 - t}L56 170Z`, '#2f2833', 5), shape(`M80 170L84 ${50 + t}L${96 + t / 2} ${26 + t}L104 170Z`, '#3d3441', 5), shape('M126 170L130 108L144 92L148 170Z', '#2f2833', 5), line('M44 150L46 120M94 150L96 90', '#8a8090', 4)); } }],
  },
};

export const groundOf = (id: string): GroundArt => grounds[id] ?? grounds['ground.open']!;
export const groundIds = Object.keys(grounds);
