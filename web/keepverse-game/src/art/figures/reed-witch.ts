import { cuts, dot, flat, line, part, picture, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';
import { arms } from './arms.ts';

/** A tall cone of reeds with a lamp-eyed face under a drooping hat. */
export const reedWitch = (weapon?: Held | null) => (c: Inks) => picture(420, 520,
  part('cape', [200, 200], -2, shape('M200 176C150 206 118 300 82 404L54 470L92 456L96 492L132 462L150 496L178 462L206 498L232 460L262 494L280 458L318 486L310 440C292 340 262 230 228 180Z', c.deep), cuts([188, 206, 88, 440], [220, 206, 288, 440], 8, 5, c.cloth, 4)),
  part('body', [204, 360], 0, shape('M168 206C190 190 224 192 242 208L258 320L286 452L250 440L234 480L206 446L176 482L160 442L124 456L150 320Z', c.cloth), flat('M208 196L242 208L258 320L286 452L250 440L234 480L208 446Z', c.deep), cuts([176, 222, 140, 436], [202, 222, 200, 436], 5, 4.5, c.deep), cuts([226, 300, 238, 440], [248, 300, 268, 430], 3, 4, c.cloth),
    shape('M152 306L258 302L262 324L148 330Z', c.wood, 5), line('M176 330L170 372M194 330L196 386', c.ink, 7), dot(170, 378, 10, c.gold), dot(197, 392, 8, c.accent)),
  part('head', [206, 206], 1, '<g transform="translate(-4 -6)">', shape('M164 196C158 160 176 142 208 140C242 142 256 160 250 188C246 208 228 220 206 220C186 218 168 212 164 196Z', c.ink), '</g>', '<g transform="translate(-14 -44) rotate(-4 206 150)">',
    shape('M82 184C130 168 158 140 168 92C176 44 150 14 108 10C160 -18 220 2 236 62C246 112 272 146 336 168C280 190 150 200 82 184Z', c.cloth), flat('M236 62C246 112 272 146 336 168C306 178 262 186 216 190C236 150 236 90 196 22C216 30 230 44 236 62Z', c.deep), cuts([180, 30, 176, 128], [212, 40, 216, 150], 4, 4.5, c.deep, -8),
    shape('M152 140C178 152 230 150 256 128L270 148C240 174 172 176 136 158Z', c.gold, 5), cuts([172, 152, 168, 164], [248, 142, 254, 154], 6, 2, c.ink), '</g>',
    flat('M206 160L252 152L252 170L212 176Z', c.paper), dot(220, 167, 6, c.accent), dot(242, 163, 5, c.accent), shape('M244 166L286 188L246 190Z', c.skin, 5), cuts([176, 196, 170, 232], [240, 196, 244, 226], 6, 4, c.paper)),
  weapon !== undefined ? arms(weapon, c, { cut: 'wide', fill: c.cloth, deep: c.deep, trim: c.wood, hand: c.skin }, { at: [208, 220], wide: 30, far: false }) : part('arm', [234, 226], 2, line('M322 496C316 380 330 270 318 150', c.ink, 18), line('M322 496C316 380 330 270 318 150', c.wood, 8), shape('M318 152C284 128 288 78 326 64C366 66 380 104 358 132C360 104 340 94 326 100C312 110 314 130 330 140Z', c.wood, 5), `<circle cx="331" cy="112" r="15" fill="${c.gold}" stroke="${c.ink}" stroke-width="5"/>`,
    line('M312 168L288 206M326 170L340 214', c.ink, 5), shape('M276 202L298 204L290 236Z', c.accent, 4), shape('M330 210L350 210L342 240Z', c.paper, 4),
    shape('M216 212C234 200 252 210 260 228L330 258C342 266 338 290 322 290L262 284L258 322L230 288C210 262 204 232 216 212Z', c.cloth), cuts([234, 226, 306, 272], [226, 246, 276, 280], 3, 4, c.deep)),
);
