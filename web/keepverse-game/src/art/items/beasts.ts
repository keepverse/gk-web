import { cuts, dot, flat, line, part, shape, type Inks } from '../draw.ts';
import type { Layers } from './weapons.ts';
import type { Shown } from './worn.ts';

/** Things made from what flies, from what burns and from what lies under a hill, in the frame of `worn.ts`. */
const mid = [180, 180] as const;

/** One feather hanging from x, y; `lean` turns it about its root. */
const feather = (x: number, y: number, lean: number, size: number, vane: string, shade: string) => `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${size})">${
  shape('M0 -6C20 8 26 52 18 92L10 84L8 104L0 122L-8 104L-12 88L-18 92C-26 52 -20 8 0 -6Z', vane, 5)}${flat('M2 0C18 14 22 54 15 84L9 78L6 98L1 112Z', shade)}${line('M0 -2L0 108', '#1b1830', 3.5)}${cuts([-14, 30, -3, 42], [-13, 70, -2, 82], 3, 2.6, '#1b1830')}</g>`;
interface Plumes { vane: string; shade: string; tip: string; tipShade: string; lining: string; clasp: string }
/** A mantle of three rows of feathers, open in front. */
const mantleOf = ({ vane, shade, tip, tipShade, lining, clasp }: Plumes, over: (c: Inks) => string = () => ''): Shown => c => {
  const row = (y: number, xs: readonly number[], fan: number, size: number, tips: boolean) => xs.map(x => feather(x, y, (180 - x) * fan, size, tips ? tip : vane, tips ? tipShade : shade)).join('');
  return part('back', mid, -1, shape('M128 74C146 40 214 40 232 74L262 236L180 270L98 236Z', lining))
    + part('low', mid, 0, row(184, [64, 92, 122, 150, 210, 238, 268, 296], 0.16, 1.2, true))
    + part('middle', mid, 0.5, row(126, [76, 104, 134, 226, 256, 284], 0.2, 1.06, false))
    + part('high', mid, 1, row(78, [96, 122, 148, 212, 238, 264], 0.26, 0.9, false))
    + part('collar', mid, 1.6, shape('M116 62C134 32 226 32 244 62L232 94C214 76 196 92 180 112C164 92 146 76 128 94Z', c.wood) + cuts([134, 58, 138, 80], [222, 58, 218, 80], 7, 3.4, c.ink) + shape('M180 92L200 114L180 138L160 114Z', clasp, 6) + dot(180, 114, 6, c.ink), over(c));
};
export const pinionMantle = mantleOf({ vane: '#b22f4d', shade: '#5c1230', tip: '#fbf1da', tipShade: '#d3b98a', lining: '#3a1030', clasp: '#e6ab2f' });

const cap = (x: number, y: number, size: number) => `<g transform="translate(${x} ${y}) scale(${size})">${shape('M-9 2L-6 34C-4 40 4 40 6 34L9 2Z', '#e9f1f7', 5)}${shape('M-34 6C-32 -26 32 -26 34 6C22 14 -22 14 -34 6Z', '#cfe3f4', 6)}${flat('M6 -16C24 -12 32 -4 33 5C24 11 12 12 2 11C12 4 12 -8 6 -16Z', '#86a9cf')}${dot(-14, -4, 4, '#ffffff') + dot(2, -11, 3, '#ffffff')}</g>`;
/** The same feathers by night, with moon caps sewn in along the shoulders. */
export const moonlitMantle = mantleOf({ vane: '#4f74a8', shade: '#253a6b', tip: '#e9f1f7', tipShade: '#a9c1dc', lining: '#141c40', clasp: '#cfe3f4' }, () => cap(104, 92, 0.86) + cap(256, 92, 0.86) + cap(138, 62, 0.62) + cap(222, 62, 0.62));

/** One claw, its root at x, y. */
const claw = (x: number, y: number, lean: number, size: number, horn: string, shade: string) => `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${size})">${
  shape('M-30 -6C-40 40 -26 96 30 138C18 96 22 52 32 -4C14 -18 -14 -18 -30 -6Z', horn, 6)}${flat('M6 -14C18 -12 26 -8 32 -4C22 52 18 96 30 138C8 110 -2 60 6 -14Z', shade)}${line('M-18 14C-20 44 -12 72 2 94', '#fffdf4', 5)}</g>`;
const gripOf = (horn: string, shade: string, over: string): Shown => c => part('strap', mid, -1, line('M70 92C40 168 74 268 180 300C286 268 320 168 290 92', c.ink, 46) + line('M70 92C40 168 74 268 180 300C286 268 320 168 290 92', '#8a5a32', 33) + line('M76 98C50 166 82 256 180 286', '#b07a48', 6) + cuts([62, 150, 88, 146], [150, 300, 158, 276], 7, 3, c.ink))
  + part('claws', mid, 0.6, claw(112, 92, 14, 1.16, horn, shade) + claw(232, 92, 6, 1.16, horn, shade))
  + part('bands', mid, 1.2, shape('M58 66L160 58L164 104L64 114Z', '#5d3426') + shape('M196 58L300 68L294 114L194 104Z', '#5d3426') + cuts([72, 78, 148, 72], [76, 102, 150, 94], 3, 3, c.wood) + cuts([210, 72, 286, 80], [208, 94, 282, 102], 3, 3, c.wood) + dot(80, 88, 7, c.gold) + dot(144, 82, 7, c.gold) + dot(214, 82, 7, c.gold) + dot(280, 90, 7, c.gold), over);
export const talonGrip = gripOf('#3c4358', '#1f2336', '');
const bolt = (x: number, y: number, size: number, turn: number) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${shape('M4 -34L-16 4L-2 4L-10 34L18 -8L4 -8L14 -34Z', '#ffe08a', 5)}</g>`;
/** Tipped with what fell from the sky, and it has not gone quiet. */
export const starGrip = gripOf('#8fb4d8', '#3f5f93', bolt(66, 196, 0.9, 16) + bolt(178, 176, 1.1, -10) + bolt(306, 200, 0.9, -18) + dot(146, 250, 5, '#fff3c2') + dot(262, 262, 5, '#fff3c2') + dot(182, 232, 4, '#fff3c2'));

const flame = (x: number, y: number, size: number) => `<g transform="translate(${x} ${y}) scale(${size})">${shape('M0 -58C16 -34 34 -18 30 10C26 32 12 40 0 40C-14 40 -28 30 -28 8C-28 -8 -16 -14 -14 -32C-6 -26 -4 -20 -2 -14C4 -26 4 -42 0 -58Z', '#ea4f24', 6)}${flat('M2 -14C12 0 18 8 14 20C10 30 4 32 0 32C-8 32 -14 26 -14 16C-14 6 -4 2 2 -14Z', '#ffd25e')}</g>`;
/** One antler for the handle, and three more bound to its head, alight. */
export const antlerBrand: Layers = c => [
  shape('M-12 152C-20 96 -2 40 -12 -40C-16 -84 -8 -124 2 -160L20 -154C10 -112 8 -76 12 -36C20 36 6 96 12 152Z', '#cfc3ae') + flat('M4 150C2 96 14 36 6 -36C2 -76 6 -112 14 -156L20 -154C10 -112 8 -76 12 -36C20 36 6 96 12 152Z', '#8f8371') + cuts([-6, 84, -6, 136], [6, 84, 6, 132], 3, 2.4, c.ink) + shape('M10 62L48 34L46 52L14 86Z', '#cfc3ae', 5) + shape('M-12 -38L12 -40L13 50L-12 52Z', '#5d3426', 5),
  shape('M-6 -132C-50 -144 -84 -184 -84 -252L-66 -216L-52 -262L-44 -206L-20 -226C-24 -192 -10 -166 8 -152Z', '#d9cfbd') + shape('M10 -136C52 -146 88 -184 92 -248L72 -214L62 -262L50 -208L28 -230C32 -194 18 -166 -2 -152Z', '#d9cfbd') + shape('M-10 -140C-14 -190 -8 -238 6 -288C18 -238 20 -190 16 -140Z', '#efe7d8') + cuts([-60, -200, -36, -168], [-38, -196, -20, -164], 3, 3, c.ink) + cuts([66, -198, 44, -168], [44, -196, 28, -164], 3, 3, c.ink),
  flame(-76, -262, 0.72) + flame(84, -258, 0.72) + flame(4, -302, 1),
  shape('M-20 -158L24 -162L26 -124L-20 -120Z', '#8f2440', 5) + line('M-18 -146L24 -150M-18 -133L25 -137', c.ink, 4) + shape('M-16 142L16 140L16 160L-16 162Z', c.gold, 4.5),
];

/** Four pelts with the grey side out, and an edge that never stops glowing. */
export const ashCloak: Shown = c => part('back', mid, -1, shape('M124 70C140 22 220 22 236 70L246 130L114 130Z', '#26242f'))
  + part('cloak', mid, 0, shape('M124 84C92 104 62 190 40 306L66 296L78 322L100 300L118 330L142 306L160 334L180 308L200 334L218 306L242 330L260 300L282 322L294 296L320 306C298 190 268 104 236 84L180 112Z', '#8d8b98')
    + flat('M180 112L236 84C268 104 298 190 320 306L294 296L282 322L260 300L242 330L218 306L200 334L180 308Z', '#5b5967') + cuts([116, 128, 74, 280], [168, 140, 162, 300], 6, 4.6, c.ink, 5) + cuts([244, 128, 286, 280], [192, 140, 198, 300], 6, 4.6, '#35333f', -5)
    + line('M44 300L66 292L78 316L100 294L118 323L142 300L160 327L180 302L200 327L218 300L242 323L260 294L282 316L294 292L316 300', '#ea4f24', 9) + line('M46 298L66 290L78 313L100 292L118 320L142 298L160 324L180 300L200 324L218 298L242 320L260 292L282 313L294 290L314 298', '#ffc24a', 3.5))
  + part('hood', mid, 1, shape('M180 26C226 26 254 66 246 116L214 142L180 112L146 142L114 116C106 66 134 26 180 26Z', '#a5a3af') + flat('M180 26C226 26 254 66 246 116L214 142L180 112C212 92 212 52 180 26Z', '#6e6c7a') + shape('M180 52C206 52 220 76 214 106L180 112L146 106C140 76 154 52 180 52Z', '#1b1830', 5) + cuts([128, 74, 134, 112], [150, 44, 154, 54], 3, 3.6, c.ink) + shape('M180 118L196 136L180 156L164 136Z', c.accent, 5))
  + part('sparks', mid, 1.6, ...[[92, 208, 5], [132, 250, 4], [226, 216, 5], [262, 250, 4], [180, 226, 4], [112, 168, 3.5], [250, 172, 3.5]].map(([x, y, r]) => dot(x!, y!, r! + 2.5, c.ink) + dot(x!, y!, r!, '#ffb13d')));

/** The tooth of a wyrm wedged crosswise on a beam, with tusks to hold it. */
export const wyrmMaul: Layers = c => [
  shape('M-13 154L-11 -150L13 -152L14 154Z', '#8a5a32') + flat('M3 154L3 -152L13 -152L14 154Z', '#5d3426') + cuts([-7, 88, -6, 140], [7, 84, 8, 136], 3, 2.4, c.ink) + shape('M-15 -36L15 -38L16 52L-14 54Z', '#4a4e6b', 5) + line('M-14 -18L15 -24M-14 2L15 -4M-14 22L15 16M-14 42L15 36', '#b6bccf', 3.5),
  // The root behind, the point before.
  shape('M-92 -236L-54 -262L-12 -252L26 -264L66 -244C110 -226 142 -192 156 -146C112 -148 78 -152 48 -148L8 -140L-34 -146L-84 -152L-104 -190Z', '#fbf1da', 6.5) + flat('M156 -146C112 -148 78 -152 48 -148L8 -140L-34 -146L-84 -152L-100 -182C-50 -170 20 -178 70 -184C104 -186 134 -172 156 -146Z', '#d3b98a') + shape('M-92 -236L-54 -262L-42 -228L-48 -200L-40 -147L-84 -152L-104 -190Z', '#a52a48', 6) + cuts([-82, -222, -74, -168], [-60, -236, -56, -164], 3, 3, '#651c36') + cuts([20, -246, 60, -172], [78, -228, 110, -166], 4, 3.4, '#8d7350', 5) + line('M70 -226C100 -212 122 -192 136 -168', '#fffdf4', 5),
  // Two tusks driven through the beam.
  shape('M-16 -138C-46 -128 -62 -104 -58 -76C-44 -92 -26 -102 -8 -104Z', '#efe7d8', 5) + shape('M16 -138C46 -128 62 -104 58 -76C44 -92 26 -102 8 -104Z', '#d3b98a', 5),
  shape('M-26 -256L24 -260L30 -118L-28 -114Z', '#5d3426', 6) + line('M-24 -236L26 -206M26 -240L-25 -204M-26 -182L28 -152M28 -186L-27 -150', c.ink, 8) + line('M-24 -236L26 -206M26 -240L-25 -204M-26 -182L28 -152M28 -186L-27 -150', '#b07a48', 3.5) + shape('M-18 146L18 144L18 164L-18 166Z', c.gold, 4.5),
];

/** One plate of a wyrm for the breast and its splinters for the shoulders, on hide. It was not made to be moved. */
export const quarryMail: Shown = c => part('back', mid, -1, shape('M116 72C140 34 220 34 244 72L254 140L106 140Z', '#2b2740'))
  + part('skirt', mid, 0, shape('M92 214L268 214L292 318L246 334L214 314L180 340L146 314L114 334L68 318Z', '#6d4630') + cuts([104, 236, 92, 308], [256, 236, 268, 308], 8, 4, c.ink) + line('M96 226L264 226', c.ink, 17) + line('M96 226L264 226', c.gold, 8))
  + part('breast', mid, 1, shape('M104 92L146 66L180 84L214 66L256 92L266 150L250 212L216 238L180 246L144 238L110 212L94 150Z', '#7a7f9c') + flat('M180 84L214 66L256 92L266 150L250 212L216 238L180 246L188 160Z', '#4a4e6b') + flat('M112 98L146 78L172 92L164 138L126 150L106 184L102 150Z', '#b6bccf') + line('M180 84L188 160L180 242M188 160L260 138M188 160L128 150', '#2b2740', 6) + cuts([206, 88, 222, 140], [214, 176, 240, 206], 5, 4, c.ink, 4) + cuts([124, 176, 136, 222], [156, 176, 160, 232], 3, 4, c.ink))
  + part('shoulders', mid, 1.6, shape('M112 112L58 128L36 96L62 74L56 42L98 54L126 40L138 82Z', '#7a7f9c') + flat('M62 74L56 42L98 54L126 40L122 66L86 84Z', '#b6bccf') + shape('M248 112L302 128L324 96L298 74L304 42L262 54L234 40L222 82Z', '#5d6280') + flat('M298 74L304 42L262 54L234 40L238 66L274 84Z', '#9aa0b8') + line('M86 84L100 112M274 84L260 112', '#2b2740', 5)
    + [[76, 62, 6], [88, 72, 4.5], [284, 60, 6], [272, 70, 4.5]].map(([x, y, r]) => dot(x!, y!, r! + 2.6, c.ink) + dot(x!, y!, r!, '#8fa35a')).join('') + shape('M180 96L198 116L180 138L162 116Z', c.accent, 6));
