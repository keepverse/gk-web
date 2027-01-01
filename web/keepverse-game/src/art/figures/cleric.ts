import { cuts, flat, line, part, picture, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';
import { arms } from './arms.ts';

const ray = (i: number, of: number, r1: number, r2: number, w: number) => { const a = (i / of) * 6.283, p = (q: number, r: number) => `${Math.round(200 + Math.cos(q) * r)} ${Math.round(116 + Math.sin(q) * r)}`; return `M${p(a - w, r1)}L${p(a, r2)}L${p(a + w, r1)}Z`; };

/** A bell of white robes under a great round halo, with a spindle of red thread. Mends others, so it looks soft and whole. */
export const cleric = (weapon?: Held | null) => (c: Inks) => picture(420, 520,
  part('cape', [200, 200], -2,
    shape(Array.from({ length: 16 }, (_, i) => ray(i, 16, 84, i % 2 ? 106 : 122, 0.13)).join(''), c.gold, 5),
    `<circle cx="200" cy="116" r="92" fill="${c.gold}" stroke="${c.ink}" stroke-width="6"/><circle cx="200" cy="116" r="74" fill="${c.paper}" stroke="${c.ink}" stroke-width="4"/>`,
    cuts([142, 80, 168, 96], [142, 152, 168, 136], 6, 3, c.gold), cuts([258, 80, 236, 96], [258, 152, 236, 136], 6, 3, c.gold)),
  part('body', [204, 400], 0,
    shape('M150 214C172 192 236 192 256 214C292 290 330 400 348 484C320 500 292 482 268 496C240 482 216 500 190 494C160 502 138 482 112 496C90 498 72 490 62 482C82 398 112 296 150 214Z', c.paper),
    flat('M232 200L256 214C292 290 330 400 348 484C320 500 292 482 268 496C252 488 240 490 228 494C246 400 246 290 232 200Z', c.metal), line('M256 214C292 290 330 400 348 484C320 500 292 482 268 496C252 488 240 490 228 494', c.ink, 6), cuts([132, 310, 92, 478], [212, 320, 204, 482], 7, 4.5, c.metalDeep, 6), cuts([256, 320, 262, 470], [292, 330, 322, 470], 4, 4, c.metalDeep, -6),
    shape('M144 210C168 186 240 186 262 210C292 262 312 318 318 366C284 392 262 372 236 398C214 412 190 410 172 396C148 376 122 388 88 362C98 310 116 258 144 210Z', c.cloth),
    flat('M232 196L262 210C292 262 312 318 318 366C284 392 262 372 236 398C228 404 220 406 212 406C238 330 244 260 232 196Z', c.deep), cuts([146, 232, 112, 356], [200, 224, 192, 384], 6, 5, c.deep, 8),
    line('M88 362C122 388 148 376 172 396C190 410 214 412 236 398C262 372 284 392 318 366', c.ink, 6), line('M94 346C124 370 150 360 176 378C194 390 212 392 232 380C258 356 282 374 312 350', c.gold, 7),
    shape('M182 208L206 206L216 452L176 454Z', c.gold, 5), shape('M226 206L246 212L268 446L234 452Z', c.gold, 5), line('M196 250L198 282M182 266L212 264M247 250L251 280M234 266L264 263', c.ink, 5), cuts([182, 424, 182, 448], [210, 422, 210, 446], 4, 2.4, c.ink)),
  part('head', [204, 196], 1,
    shape('M152 196C136 140 148 66 204 34C244 52 268 96 260 148C258 176 250 192 236 204C208 214 176 212 152 196Z', c.cloth), flat('M152 196C136 140 148 66 204 34C190 84 186 148 200 209C182 208 166 204 152 196Z', c.deep), cuts([174, 90, 164, 188], [196, 66, 190, 196], 4, 4, c.cloth, 6),
    shape('M212 90C238 90 254 104 256 128L268 148L254 154C254 174 244 190 224 192C206 180 198 158 198 134C198 114 202 98 212 90Z', c.skin, 5), line('M228 126C234 131 242 131 248 127', c.ink, 5), line('M224 112L248 112', c.ink, 4), line('M240 166L252 164', c.ink, 4),
    shape('M200 168C214 172 232 176 246 172C250 196 244 222 226 236C208 220 198 196 200 168Z', c.paper, 5), cuts([212, 180, 218, 222], [240, 180, 232, 218], 4, 2.6, c.metalDeep), line('M212 90C200 98 196 116 198 134C200 158 208 178 222 190', c.gold, 7),
    shape('M190 40L204 2L218 42L210 64L198 64Z', c.gold, 5)),
  weapon !== undefined ? arms(weapon, c, { cut: 'wide', fill: c.cloth, deep: c.deep, trim: c.gold, hand: c.skin }, { at: [222, 232], wide: 30, far: false })
    // The spindle hangs from the belt while the hands are full.
    + part('tail', [176, 258], 0.5, line('M176 258L160 292', c.accent, 6), line('M158 344C140 372 178 386 160 414', c.accent, 5), shape('M154 410L166 410L161 462Z', c.metal, 4), '<g transform="translate(-180 156) rotate(10 332 166)">', shape('M314 140L350 140L350 186L314 186Z', c.accent, 5), line('M314 152L350 152M314 164L350 164M314 175L350 175', c.ink, 3.5), shape('M306 130L358 130L358 142L306 142Z', c.gold, 4.5), shape('M306 184L358 184L358 196L306 196Z', c.gold, 4.5), '</g>')
    : part('tail', [332, 168], 2,
    line('M362 200C392 236 326 268 352 312C366 334 350 350 346 362', c.accent, 6), shape('M340 356L352 356L348 424Z', c.metal, 4)),
  weapon !== undefined ? '' : part('arm', [236, 232], 3,
    line('M298 330L350 70', c.ink, 17), line('M298 330L350 70', c.wood, 8), '<g transform="rotate(16 332 166)">', shape('M300 128C312 122 352 122 364 128L368 204C350 212 314 212 296 204Z', c.accent), line('M303 142C320 149 344 149 361 142M301 156C320 163 346 163 364 156M300 170C320 177 346 177 365 170M299 185C320 192 346 192 366 185', c.ink, 3.5), cuts([308, 136, 306, 198], [318, 138, 316, 202], 2, 3, c.paper), shape('M286 112C310 104 354 104 378 112L378 128C354 136 310 136 286 128Z', c.gold, 5), shape('M284 202C310 194 356 194 380 202L380 218C354 226 310 226 284 218Z', c.gold, 5), '</g>', shape('M332 76L356 18L368 82L350 98Z', c.gold, 5),
    shape('M222 214C240 200 264 208 276 228L338 246C350 256 348 276 334 278L302 280C312 306 308 330 296 346C268 332 236 300 222 264C214 244 212 226 222 214Z', c.cloth), cuts([240, 226, 286, 318], [270, 236, 302, 300], 4, 4, c.deep, 4), line('M302 280C312 306 308 330 296 346', c.gold, 7),
    shape('M306 240C322 228 346 236 346 256C344 272 320 278 308 268C300 260 300 248 306 240Z', c.skin, 5), line('M318 244L342 252M316 256L338 264', c.ink, 3)),
);
