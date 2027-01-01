import { cuts, dot, flat, line, part, picture, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';
import { arms } from './arms.ts';
import { held } from './held.ts';

const shield = (c: Inks) => shape('M220 176C262 190 322 190 362 172C372 262 372 372 350 444C330 470 300 486 286 494C268 484 244 468 230 442C212 360 212 262 220 176Z', c.metalDeep)
  + shape('M236 198C268 206 318 206 346 194C354 268 352 360 336 430C320 450 300 462 288 470C274 462 256 450 246 430C232 356 230 268 236 198Z', c.cloth, 5)
  + flat('M290 204C312 204 332 200 346 194C354 268 352 360 336 430C320 450 300 462 288 470Z', c.deep) + cuts([250, 216, 250, 410], [278, 220, 280, 440], 4, 4, c.deep)
  + shape('M290 236L316 290L352 302L316 322L290 404L262 322L232 306L264 292Z', c.paper, 5) + flat('M290 236L316 290L352 302L316 322L290 404Z', c.gold) + dot(290, 306, 13, c.ink);

/** A wall of a man: great helm with a crest, tower shield, broad sword. Whatever one hand can lift takes the place of
 *  the sword; for a bow the shield goes on the back. */
export const swordsman = (weapon?: Held | null) => (c: Inks) => picture(440, 520,
  weapon?.way === 'bow' ? part('slung', [150, 250], -2.2, `<g transform="translate(-148 24) rotate(7 290 330) scale(.94)">${shield(c)}</g>`) : part('arm', [158, 214], -2,
    shape('M150 192C126 196 104 176 96 148L68 88C60 70 88 56 100 72L134 134L178 184Z', c.metal), cuts([86, 92, 118, 152], [96, 86, 130, 146], 2, 4, c.metalDeep),
    weapon !== undefined ? held(weapon, c, 84, 76, -36, { size: 0.86 }) + shape('M58 74C60 54 84 44 102 56C112 68 110 92 96 100C78 106 60 96 58 74Z', c.metal, 5) + line('M66 72L96 62M68 84L100 74', c.ink, 3.5) + shape('M78 100L112 84L122 104L90 120Z', c.metalDeep, 5) :
    shape('M70 78L10 -62L8 -92L34 -74L102 58Z', c.metal) + flat('M8 -92L34 -74L102 58L88 66L16 -72Z', c.metalDeep) + line('M26 -48L78 58', c.ink, 4) + shape('M50 92L112 56L120 72L58 108Z', c.gold, 5)),
  part('legs', [204, 364], -1,
    shape('M140 340L206 344L202 430L206 496L112 496C114 478 130 470 138 458Z', c.metal), shape('M206 342L276 340L284 458C300 468 316 476 318 496L222 496L218 430Z', c.metal),
    flat('M178 344L206 344L202 430L206 496L178 496Z', c.metalDeep), flat('M206 342L232 342L244 496L222 496L218 430Z', c.metalDeep), line('M134 412L202 414M220 412L280 410M130 462L204 462M222 462L286 460', c.ink, 5)),
  part('body', [206, 356], 0,
    shape('M126 214C150 176 254 176 284 214L280 290L296 372L250 392L206 380L162 394L112 372L130 290Z', c.cloth),
    flat('M206 186C248 184 274 200 284 214L280 290L296 372L250 392L206 380Z', c.deep), cuts([146, 220, 132, 366], [188, 206, 184, 376], 5, 5, c.deep), cuts([232, 320, 238, 376], [276, 316, 280, 366], 4, 3.5, c.cloth),
    shape('M126 296L284 292L288 318L122 322Z', c.metalDeep, 5), shape('M108 222C112 184 158 174 182 196C176 226 144 244 112 240Z', c.metal), shape('M300 222C296 184 250 174 228 196C234 226 268 244 298 240Z', c.metal), cuts([122, 220, 164, 200], [130, 232, 168, 214], 3, 3, c.metalDeep), dot(122, 228, 4, c.ink)),
  part('head', [210, 196], 1,
    shape('M196 62C150 52 104 74 84 128C118 104 138 112 150 138C168 104 196 96 224 92Z', c.accent === '#ea4f24' ? c.cloth : c.accent), cuts([180, 66, 104, 110], [188, 84, 146, 124], 4, 4.5, c.deep, 8),
    shape('M152 196C144 130 156 84 210 76C264 82 280 126 274 196L244 214L176 214Z', c.metal), flat('M152 196C144 130 156 84 210 76C188 110 186 170 194 214L176 214Z', c.metalDeep),
    flat('M208 132L276 128L276 146L210 150Z', c.ink), line('M236 78L240 212', c.ink, 6), line('M222 174L222 186M254 172L254 184M264 170L264 180', c.ink, 5), cuts([202, 92, 198, 126], [218, 86, 216, 126], 3, 3, c.metalDeep),
    shape('M200 60L252 62L240 84L210 84Z', c.gold, 5)),
  weapon?.way === 'bow' ? arms(weapon, c, { cut: 'plate', fill: c.metal, deep: c.metalDeep, trim: c.gold, hand: c.metal }, { at: [168, 226], wide: 62, size: 1.08, grip: 0.94 }) : part('shield', [290, 290], 2, shield(c)),
);
