import { cuts, dot, flat, line, part, picture, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';
import { arms } from './arms.ts';

const shield = (c: Inks, place: string) => `<g transform="${place}"><ellipse rx="76" ry="84" fill="${c.wood}" stroke="${c.ink}" stroke-width="6"/><ellipse rx="64" ry="71" fill="${c.paper}" stroke="${c.ink}" stroke-width="5"/>${
  flat('M0 -71A64 71 0 0 1 64 0L0 0ZM0 71A64 71 0 0 1 -64 0L0 0Z', c.cloth)}${cuts([8, -58, 52, -8], [8, -34, 32, -8], 3, 3.5, c.deep)}${cuts([-8, 58, -52, 8], [-8, 34, -32, 8], 3, 3.5, c.deep)}<circle r="20" fill="${c.metal}" stroke="${c.ink}" stroke-width="6"/><circle r="7" fill="${c.ink}"/></g>`;

/** A plain soldier of the line: wide iron hat, round shield, long spear. With another weapon the shield hangs on the back. */
export const spearman = (weapon?: Held | null) => (c: Inks) => picture(420, 520,
  weapon !== undefined ? part('slung', [150, 250], -1.8, shield(c, 'translate(138 268) rotate(10) scale(.86)')) : part('arm', [176, 220], -2,
    shape('M282 496L294 494L262 26L250 28Z', c.wood), cuts([266, 120, 272, 260], [262, 120, 268, 220], 2, 2, c.ink),
    shape('M256 -2C276 20 280 52 268 84L248 86C232 56 236 22 256 -2Z', c.metal), flat('M256 -2C276 20 280 52 268 84L259 84Z', c.metalDeep),
    shape('M246 84L272 82L274 98L248 100Z', c.gold, 5),
    flat('M248 104C226 118 206 112 186 128C204 132 214 142 232 136C218 148 216 158 208 168C232 166 246 150 252 134Z', c.cloth), line('M248 104C226 118 206 112 186 128C204 132 214 142 232 136C218 148 216 158 208 168C232 166 246 150 252 134', c.ink, 5),
    shape('M164 200C184 190 206 200 216 220L278 244C292 252 292 276 276 280L190 262C166 250 154 220 164 200Z', c.cloth)),
  part('legs', [204, 360], -1,
    shape('M168 340L212 344L206 420L200 466L208 496L136 496C138 480 152 474 158 462L152 410Z', c.deep), shape('M200 340L252 338L258 410L254 462C270 470 292 476 294 496L226 496L228 466L214 412Z', c.deep),
    cuts([160, 420, 198, 426], [158, 462, 196, 466], 5, 3, c.paper), cuts([222, 420, 252, 418], [232, 464, 252, 462], 5, 3, c.paper)),
  part('body', [204, 352], 0,
    shape('M164 196C188 176 230 178 250 200L254 270L264 352C242 366 224 362 212 378C194 362 172 366 152 354L160 270Z', c.cloth),
    flat('M212 186L252 206L254 270L264 352C242 366 224 362 212 378Z', c.deep), cuts([172, 214, 168, 340], [202, 206, 202, 360], 4, 4, c.deep), cuts([226, 300, 228, 352], [246, 300, 250, 346], 3, 3, c.cloth),
    shape('M156 292L256 290L258 312L154 314Z', c.wood, 5), weapon !== undefined ? shape('M226 194L244 200L176 292L160 288Z', c.wood, 4.5) : ''),
  part('head', [206, 190], 1,
    shape('M168 190C160 150 170 126 206 122C242 122 254 148 248 176C244 196 226 206 206 206C188 206 174 202 168 190Z', c.skin),
    flat('M168 190C160 150 168 128 196 122C186 150 192 190 212 206C190 206 174 202 168 190Z', c.ink), flat('M214 146L240 142L240 151L218 155Z', c.ink), line('M222 180L240 177', c.ink, 4),
    shape('M150 198C176 214 236 214 258 194L262 216C236 236 172 236 146 218Z', c.deep),
    shape('M108 142C140 128 150 74 206 70C258 72 268 124 306 134C262 154 156 158 108 142Z', c.metal), flat('M206 70C258 72 268 124 306 134C284 144 246 150 208 151C236 132 234 92 206 70Z', c.metalDeep),
    cuts([166, 92, 144, 134], [196, 82, 190, 142], 4, 4, c.ink, 6), line('M108 142C156 158 262 154 306 134', c.ink, 6), dot(206, 70, 9, c.gold)),
  weapon !== undefined ? arms(weapon, c, { cut: 'tight', fill: c.cloth, deep: c.deep, trim: c.wood, hand: c.skin }, { at: [188, 218], wide: 44 })
    : part('shield', [250, 270], 2, shield(c, 'translate(262 292) rotate(-6)')),
);
