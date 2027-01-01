import { cuts, flat, line, shape, type Inks } from '../draw.ts';

/** What a hero can hold, drawn upright around the fist at 0,0. `null` is an empty hand. */
export type Held = 'axe' | 'bow' | 'staff' | null;

const axe = (c: Inks) => [
  shape('M-9 128L9 128L8 -264L-8 -264Z', c.wood), line('M-9 96L9 100M-9 78L9 82M-9 -50L9 -46M-9 -68L9 -64', c.gold, 7),
  '<g transform="translate(0 -62)">',
  shape('M4 -206C44 -236 104 -222 122 -158C128 -118 110 -82 80 -62C88 -98 64 -124 4 -130Z', c.metal),
  flat('M80 -62C88 -98 64 -124 4 -130L6 -146C62 -148 100 -124 110 -96C104 -82 92 -70 80 -62Z', c.metalDeep),
  cuts([40, -214, 46, -160], [88, -194, 88, -138], 5, 3, c.metalDeep),
  shape('M-4 -200C-44 -218 -76 -196 -84 -146C-60 -168 -34 -164 -4 -148Z', c.metal), flat('M-84 -146C-60 -168 -34 -164 -4 -148L-4 -160C-38 -174 -66 -170 -84 -146Z', c.metalDeep),
  shape('M-13 -210L13 -210L13 -128L-13 -128Z', c.wood, 5), line('M-12 -192L12 -192M-12 -146L12 -146', c.gold, 7), '</g>',
].join('');

const bow = (c: Inks, pull: readonly [number, number]) => [
  line(`M-34 -206L${pull[0]} ${pull[1]}L-34 206`, c.ink, 3.5),
  shape('M-52 -214C-34 -220 -20 -212 -14 -194C30 -150 44 -74 12 0C44 74 30 150 -14 194C-20 212 -34 220 -52 214C-34 204 -32 194 -30 184C6 134 12 66 -10 0C12 -66 6 -134 -30 -184C-32 -194 -34 -204 -52 -214Z', c.wood),
  cuts([6, -150, 20, -70], [6, 150, 20, 70], 2, 3.4, c.ink), line('M-4 -160L16 -168M8 -128L30 -134M-4 160L16 168M8 128L30 134', c.gold, 6),
  shape('M-13 -30L17 -32L17 32L-13 30Z', c.gold, 5),
].join('');

const staff = (c: Inks, down: number) => [
  shape(`M-8 ${down}L9 ${down}L8 60L12 -20L7 -60L12 -138L-9 -138L-6 -60L-12 -20L-8 60Z`, c.wood),
  line('M-9 -84L9 -76M-9 -100L9 -92', c.gold, 7),
  shape('M0 -262C14 -236 38 -224 36 -190C34 -164 18 -152 0 -152C-18 -152 -36 -166 -34 -192C-32 -212 -20 -216 -20 -236C-8 -230 -2 -246 0 -262Z', c.accent, 5),
  flat('M4 -236C8 -216 26 -210 24 -188C22 -170 12 -160 0 -160C-12 -160 -24 -170 -22 -190C-20 -202 -12 -206 -10 -218C-2 -212 4 -224 4 -236Z', '#ffb04a'), flat('M2 -206C6 -194 14 -190 12 -178C10 -168 6 -164 0 -164C-8 -164 -12 -170 -11 -180C-10 -188 -2 -192 2 -206Z', '#fff0b8'),
  shape('M-9 -128C-52 -140 -66 -188 -40 -232C-40 -196 -30 -166 2 -156C32 -166 42 -196 44 -226C66 -186 52 -140 12 -128Z', c.wood), cuts([-46, -196, -14, -140], [-38, -176, -6, -138], 2, 2.6, c.ink),
].join('');

/** The thing in the fist at `x`, `y`, leaning by `turn` degrees. `reach` is how far a staff goes down, `pull` where the string is held. */
export function held(what: Held, c: Inks, x: number, y: number, turn: number, more: { size?: number; reach?: number; pull?: readonly [number, number] } = {}): string {
  if (!what) return '';
  const drawing = what === 'axe' ? axe(c) : what === 'staff' ? staff(c, more.reach ?? 190) : bow(c, more.pull ?? [-34, 0]);
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${more.size ?? 1})">${drawing}</g>`;
}

/** An arrow on the string, from the drawing hand to the bow. */
export const nocked = (c: Inks, from: number, to: number, y: number) => line(`M${from} ${y}L${to} ${y}`, c.ink, 8) + line(`M${from} ${y}L${to} ${y}`, c.wood, 3)
  + shape(`M${to - 4} ${y - 12}L${to + 28} ${y}L${to - 4} ${y + 12}Z`, c.metal, 4) + shape(`M${from + 4} ${y - 11}L${from + 34} ${y - 11}L${from + 42} ${y}L${from + 34} ${y + 11}L${from + 4} ${y + 11}L${from + 12} ${y}Z`, c.accent, 4);
