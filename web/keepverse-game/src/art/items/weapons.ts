import { cuts, dot, flat, line, shape, type Inks } from '../draw.ts';

/** A weapon stands upright with its grip at 0,0, so the same drawing serves the hand and the shelf.
 *  Layers are listed back to front. */
export type Layers = (c: Inks, /** Where a hand holds the string, for a bow. */ pull?: readonly [number, number]) => readonly string[];

const wrap = (from: number, to: number, c: Inks) => {
  let d = '';
  for (let y = from; y < to; y += 17) d += `M-10 ${y}L11 ${y + 11}M-10 ${y + 11}L11 ${y}`;
  return line(d, c.ink, 2.6);
};
const band = (y: number, c: Inks, w = 13) => shape(`M${-w} ${y}L${w} ${y - 2}L${w} ${y + 13}L${-w} ${y + 15}Z`, c.gold, 4.5);

export const hookAxe: Layers = c => [
  shape('M-10 152C-3 70 -11 -60 -6 -252L10 -254C6 -80 13 60 10 152Z', c.wood) + cuts([-4, -140, -3, -44], [5, -130, 5, -50], 3, 2, c.ink) + cuts([-4, 74, -4, 128], [5, 76, 4, 132], 3, 2, c.ink)
    + shape('M-11 -36L12 -38L13 52L-12 54Z', '#5d3426', 5) + wrap(-34, 44, c) + band(54, c) + band(-52, c) + band(138, c, 15),
  shape('M-4 -246C-44 -272 -92 -250 -104 -190C-76 -212 -44 -210 -6 -192Z', c.metal) + flat('M-104 -190C-76 -212 -44 -210 -6 -192L-5 -206C-46 -226 -78 -222 -104 -190Z', c.metalDeep)
    + shape('M6 -250C46 -296 118 -286 138 -214C150 -158 122 -106 84 -76C92 -118 76 -158 36 -176L6 -180Z', c.metal) + flat('M84 -76C92 -118 76 -158 36 -176L30 -190C84 -184 108 -146 102 -94C96 -86 90 -81 84 -76Z', c.metalDeep)
    + line('M126 -226C136 -174 122 -130 98 -100', c.paper, 6) + cuts([52, -262, 62, -204], [112, -236, 98, -172], 6, 4, c.metalDeep, 4) + cuts([-20, -244, -26, -218], [-72, -240, -76, -220], 4, 3, c.metalDeep),
  shape('M-16 -258L20 -260L22 -170L-17 -168Z', c.metalDeep, 5) + shape('M-9 -258L2 -300L14 -259Z', c.metal, 5) + dot(3, -236, 7, c.gold) + dot(3, -194, 7, c.gold) + line('M-14 -214L20 -216', c.ink, 4),
];

export const glassAnvil: Layers = c => [
  shape('M-10 152C-3 70 -11 -60 -6 -170L10 -172C6 -80 13 60 10 152Z', '#3c3350') + cuts([-4, -140, -3, -64], [5, -130, 5, -60], 3, 2, '#8b7fb0') + cuts([-4, 74, -4, 128], [5, 76, 4, 132], 3, 2, '#8b7fb0')
    + shape('M-11 -36L12 -38L13 52L-12 54Z', c.accent, 5) + wrap(-34, 44, c) + band(54, c) + band(-52, c) + band(138, c, 15),
  shape('M-58 -160L62 -162L50 -190C34 -204 30 -214 34 -226L96 -232C136 -240 164 -262 178 -290L60 -296L-84 -294L-84 -238L-30 -228C-26 -214 -32 -202 -46 -190Z', '#8fe0ea')
    + flat('M-84 -294L60 -296L178 -290C160 -276 120 -266 62 -264L-84 -262Z', '#e4fdff') + flat('M34 -226L96 -232C136 -240 164 -262 178 -290C150 -268 110 -254 60 -250L-30 -244L-30 -228Z', '#4aa9c2')
    + flat('M2 -226L34 -226C30 -214 34 -204 50 -190L62 -162L10 -161Z', '#4aa9c2') + flat('M-26 -226L-10 -226L-16 -164L-52 -162L-44 -190C-32 -202 -26 -214 -26 -226Z', '#d3f9fd')
    + line('M-30 -294L-8 -262L-34 -240M-8 -262L30 -252L22 -224L40 -196M30 -252L72 -276L116 -262', '#ffffff', 5) + line('M-27 -291L-5 -259L-31 -237M33 -249L75 -273', '#256f8c', 2.5)
    + line('M-58 -160L62 -162L50 -190C34 -204 30 -214 34 -226L96 -232C136 -240 164 -262 178 -290L60 -296L-84 -294L-84 -238L-30 -228C-26 -214 -32 -202 -46 -190Z', c.ink, 6)
    + cuts([-74, -288, -62, -268], [-50, -290, -40, -268], 3, 3, '#ffffff'),
  shape('M-32 -176L-44 -160L-40 -130L-16 -148L-14 -126L18 -128L20 -150L44 -134L50 -162L36 -178L2 -166Z', c.gold, 5) + cuts([-30, -158, -32, -142], [34, -160, 38, -144], 7, 2.2, c.ink) + dot(2, -144, 7, c.accent),
];

const limb = (way: 1 | -1, fill: string, c: Inks) => {
  const y = (v: number) => v * way;
  return shape(`M-10 ${y(-4)}L13 ${y(-4)}L16 ${y(-52)}C26 ${y(-112)} 6 ${y(-176)} -40 ${y(-222)}C-50 ${y(-232)} -48 ${y(-246)} -30 ${y(-252)}C-46 ${y(-268)} -76 ${y(-256)} -72 ${y(-230)}C-70 ${y(-216)} -56 ${y(-206)} -46 ${y(-192)}C-16 ${y(-150)} -2 ${y(-106)} -12 ${y(-50)}Z`, fill)
    + cuts([4, y(-66), 2, y(-116)], [-4, y(-140), -36, y(-200)], 4, 4, c.ink, 2 * way) + cuts([12, y(-70), 12, y(-112)], [8, y(-136), -18, y(-184)], 3, 3, c.paper, 2 * way);
};
const string = (ink: string, c: Inks, pull: readonly [number, number] = [-64, 0]) => { const d = `M-64 -232L${pull[0]} ${pull[1]}L-64 232`; return line(d, c.ink, 6) + line(d, ink, 2.6); };
export const longBow: Layers = (c, pull) => [
  string(c.paper, c, pull),
  limb(1, c.wood, c) + limb(-1, c.wood, c) + shape('M-58 -204L-34 -222L-24 -208L-46 -190Z', c.gold, 4.5) + shape('M-58 204L-34 222L-24 208L-46 190Z', c.gold, 4.5)
    + shape('M-13 -46L15 -48L18 0L15 48L-13 46Z', '#5d3426', 5) + wrap(-42, 36, c) + shape('M-15 -60L19 -62L18 -46L-14 -44ZM-14 44L18 46L19 62L-15 60Z', c.gold, 4.5),
];
const arrow = (fletch: string, head: string, c: Inks, long = 1) => line(`M${-96 * long} 0L${104 * long} 0`, c.ink, 13) + line(`M${-96 * long} 0L${104 * long} 0`, '#d9a860', 6)
  + shape(`M${98 * long} -17L${156 * long} 0L${98 * long} 17L${110 * long} 0Z`, head, 5) + shape(`M${-60 * long} 0L${-82 * long} -22L${-134 * long} -22L${-110 * long} 0L${-134 * long} 22L${-82 * long} 22Z`, fletch, 5)
  + line(`M${-122 * long} -14L${-112 * long} -4M${-104 * long} -15L${-94 * long} -4M${-122 * long} 14L${-112 * long} 4M${-104 * long} 15L${-94 * long} 4`, c.ink, 3);
export const loosed = (c: Inks) => arrow(c.cloth, c.metal, c);
export const longQuarrelBolt = (c: Inks) => arrow('#7c55dc', '#ffe9a8', c, 1.28);

/** Two crows with their beaks open, one at each end, and never a word of peace between them. */
const crow = (way: 1 | -1, c: Inks) => `<g transform="translate(-58 ${-226 * way}) scale(1.06 ${1.06 * way}) rotate(-8)">${
  shape('M-30 40C-52 20 -56 -16 -34 -40C-30 -32 -22 -32 -16 -36C0 -56 36 -52 46 -24L96 -34C90 -12 74 -4 48 -2L86 20C66 28 46 24 32 16C26 30 10 34 2 30C0 42 -14 48 -30 40Z', '#2b2547')}${flat('M46 -24L96 -34C90 -12 74 -4 48 -2Z', c.gold)}${flat('M48 -2L86 20C66 28 46 24 32 16Z', '#b9791a')}${line('M46 -24L96 -34C90 -12 74 -4 48 -2L86 20C66 28 46 24 32 16', c.ink, 5)}${dot(18, -20, 9, '#fdf5e3')}${dot(21, -19, 4.5, c.accent)}${cuts([-40, -20, -26, 26], [-6, -36, -4, 20], 5, 3.4, '#8b7fd0')}</g>`;
export const theLongQuarrel: Layers = (c, pull) => [
  string('#e5d4ff', c, pull),
  limb(1, '#efe3cf', c) + limb(-1, '#efe3cf', c) + shape('M-13 -46L15 -48L18 0L15 48L-13 46Z', '#7c55dc', 5) + wrap(-42, 36, c) + shape('M-16 -66L21 -69L19 -46L-14 -44ZM-14 44L19 46L21 69L-16 66Z', c.gold, 4.5)
    + line('M-8 -92L14 -98M-8 -108L14 -116M-10 -126L10 -134M-8 92L14 98M-8 108L14 116M-10 126L10 134', '#7c55dc', 7),
  crow(1, c) + crow(-1, c),
];

export const emberStaff: Layers = c => [
  flat('M-6 -196C-70 -210 -76 -276 -40 -318C-38 -296 -28 -290 -20 -296C-26 -338 2 -362 26 -388C22 -352 44 -342 52 -314C60 -322 62 -332 60 -344C92 -302 84 -214 14 -196Z', '#ffb53a') + line('M-6 -196C-70 -210 -76 -276 -40 -318C-38 -296 -28 -290 -20 -296C-26 -338 2 -362 26 -388C22 -352 44 -342 52 -314C60 -322 62 -332 60 -344C92 -302 84 -214 14 -196Z', c.ink, 6)
    + flat('M-2 -204C-46 -218 -50 -258 -28 -284C-22 -266 -8 -270 -6 -288C0 -312 12 -322 22 -338C22 -308 44 -300 46 -272C52 -240 36 -212 12 -204Z', c.accent) + flat('M2 -212C-20 -222 -20 -246 -4 -262C4 -250 12 -256 12 -272C32 -250 30 -222 12 -212Z', '#fff0b8'),
  shape('M-10 156C2 90 -16 20 -6 -60C-2 -110 -10 -140 -24 -168C-50 -196 -52 -230 -34 -254C-32 -226 -18 -208 2 -200C26 -208 40 -228 40 -256C60 -230 58 -192 28 -166C12 -140 8 -110 10 -60C2 20 20 90 10 156Z', '#5a3a3c')
    + cuts([-2, -150, 0, -72], [6, -146, 3, -66], 3, 2.6, c.ink) + cuts([-38, -236, -22, -196], [46, -236, 30, -194], 2, 4, '#c98a5a') + cuts([-3, 70, -4, 132], [4, 70, 5, 136], 3, 2.4, c.ink)
    + shape('M-10 -38L12 -40L12 52L-12 54Z', c.accent, 5) + wrap(-34, 44, c) + band(54, c) + band(-54, c) + band(140, c, 14),
  shape('M-22 -226C-14 -246 18 -248 26 -226C30 -204 16 -190 2 -190C-12 -190 -26 -204 -22 -226Z', '#3a1f2c', 5) + line('M-10 -226L2 -214L-4 -202M2 -214L16 -222', '#ffc04d', 5),
];
