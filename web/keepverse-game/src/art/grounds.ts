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

const grounds: Record<string, GroundArt> = {
  'ground.open': {
    lift: 0.1, chip: '#d8c08c', props: [],
    tile: d => printed(pick(d, ['#eedfb8', '#e8d7a9', '#f2e6c6', '#e4d3a2']), '#b99c62', edgeCuts('#c6aa70'), openMarks[Math.floor(d() * openMarks.length)]!(d)),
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
};

export const groundOf = (id: string): GroundArt => grounds[id] ?? grounds['ground.open']!;
export const groundIds = Object.keys(grounds);
