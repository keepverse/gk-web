import { cuts, dot, flat, line, picture, plainInks as c, shape } from './draw.ts';

/** The legion's standard and what is done to it: the pole, the cloth, shears and a needle. */
const ink = c.ink, wood = c.wood, dark = '#5f3b22';

/** The pole in its mound, 160 x 900: the ground is at the bottom, the crossbar sits at y = 110. */
export const standardPole = (): string => picture(160, 900,
  shape('M68 110L92 110L96 872L64 872Z', wood, 7), flat('M82 112L92 112L96 870L82 870Z', dark), cuts([72, 160, 70, 840], [78, 150, 78, 850], 3, 2.6, '#4a2c1c'),
  shape('M80 4C100 34 108 56 96 78L80 96L64 78C52 56 60 34 80 4Z', c.gold, 7), flat('M80 12C96 38 102 56 92 74L80 88Z', '#a8700f'), shape('M54 92L106 92L100 118L60 118Z', c.gold, 6),
  shape('M14 896C22 866 48 874 58 856C76 874 98 866 110 858C118 878 140 866 148 896Z', '#6d7a52', 6));
/** The rise over the camp, 1600 x 300: its crown is at y = 40. */
export const riseHill = (): string => picture(1600, 300,
  shape('M4 300C90 200 300 150 520 96C660 56 730 40 820 42C960 44 1060 92 1200 136C1360 180 1520 220 1596 300Z', '#3f6248', 8), flat('M860 48C980 58 1070 100 1200 140C1360 184 1500 222 1590 296L1060 296C1090 200 1000 100 860 48Z', '#33523f'),
  cuts([300, 190, 250, 280], [560, 110, 520, 220], 7, 5, '#5c8250', 10), cuts([640, 90, 600, 170], [780, 62, 770, 130], 5, 5, '#6f9a5c', 8), cuts([1040, 110, 1100, 210], [1260, 180, 1340, 270], 7, 5, '#27402f', -10),
  ...[[420, 150], [690, 72], [980, 84], [1180, 150], [330, 210], [880, 130]].map(([x, y]) => line(`M${x! - 12} ${y}l6 -16l6 16l6 -20l6 20`, '#8fb26a', 5)));
/** Rolled up and tied, 160 x 600. */
export const rolledCloth = (colour: string): string => picture(160, 600,
  shape('M54 20C60 4 100 4 106 20L110 572C104 596 56 596 50 572Z', colour, 7), flat('M84 16C100 16 106 22 106 30L108 568C104 584 92 588 84 588Z', 'rgba(10,4,20,.35)'), line('M64 40C74 200 60 380 70 560', 'rgba(255,255,255,.4)', 6),
  ...[110, 300, 480].map(y => line(`M46 ${y}L114 ${y + 14}`, ink, 20) + line(`M46 ${y}L114 ${y + 14}`, '#d8b36a', 10)));
/** As it stands by the tents, 420 x 720: flying in its colour, bare, or rolled up against the pole. */
export function campStandard(how: 'flies' | 'bare' | 'rolled', colour = '#8c2f39'): string {
  const bar = line('M46 96L374 90', ink, 24) + line('M46 96L374 90', wood, 13) + dot(44, 96, 17, ink) + dot(44, 96, 11, c.gold) + dot(376, 90, 17, ink) + dot(376, 90, 11, c.gold);
  const cloth = how === 'flies' ? shape('M76 100L344 96C334 200 362 300 340 430L282 392L212 456L150 398L84 436C60 320 92 210 76 100Z', colour, 9) + flat('M212 100L344 98C334 200 362 300 340 430L282 392L212 456C238 330 232 200 212 100Z', 'rgba(10,4,20,.26)') + line('M96 122L322 118', '#f6e9c8', 6) + shape('M210 168L244 232L210 292L176 232Z', '#f6e9c8', 7) + dot(210, 232, 17, c.gold) : '';
  const rolled = how === 'rolled' ? shape('M64 102C58 88 66 78 82 78L338 74C356 74 362 86 356 100C300 124 130 128 64 102Z', colour, 8) + line('M130 76L126 118M290 74L296 114', '#d8b36a', 11) : '';
  return picture(420, 720, shape('M198 60L222 60L228 700L192 700Z', wood, 8), flat('M212 62L222 62L228 698L212 698Z', dark), shape('M210 2C230 26 236 44 224 62L210 74L196 62C184 44 190 26 210 2Z', c.gold, 7), cloth, bar, rolled, shape('M130 714C142 680 172 692 186 670C208 692 232 680 244 672C254 694 282 682 292 714Z', '#6d7a52', 7));
}
/** 240 x 240, the blades open to the right. */
export const shears = (): string => picture(240, 240,
  shape('M96 108L226 44L232 62L120 132Z', c.metal, 7), shape('M96 132L226 196L232 178L120 108Z', c.metalDeep, 7), line('M106 118L62 84M106 122L62 156', ink, 18), line('M106 118L62 84M106 122L62 156', c.gold, 8),
  `<circle cx="44" cy="70" r="28" fill="none" stroke="${ink}" stroke-width="22"/><circle cx="44" cy="70" r="28" fill="none" stroke="${c.gold}" stroke-width="10"/><circle cx="44" cy="170" r="28" fill="none" stroke="${ink}" stroke-width="22"/><circle cx="44" cy="170" r="28" fill="none" stroke="${c.gold}" stroke-width="10"/>`, dot(112, 120, 11, ink), dot(112, 120, 5, c.paper));
/** A needle, point up, with its thread, 120 x 360. */
export const needle = (thread = '#b22f4d'): string => picture(120, 360,
  line('M60 286C20 320 96 330 70 356', ink, 14), line('M60 286C20 320 96 330 70 356', thread, 7), shape('M60 6C72 60 74 220 70 300C68 318 52 318 50 300C46 220 48 60 60 6Z', c.metal, 7), flat('M60 22C68 70 70 220 66 298L60 300Z', c.metalDeep), line('M60 262L60 292', ink, 8));
/** For a stack nobody came back from: one low, broad stone with as many heads cut in it as fit, 520 x 320. */
export function broadStone(head: string): string {
  const moss = (x: number, y: number, k: number) => cuts([x - 16 * k, y - 8, x - 4, y + 7], [x + 16 * k, y - 9, x + 4, y + 7], 4, 4, '#6f9a6a');
  const faces = [110, 260, 410].map((x, i) => `<g transform="translate(${x} ${i === 1 ? 122 : 136})"><ellipse rx="56" ry="60" fill="#565a80" stroke="#2b2b47" stroke-width="6"/><clipPath id="in${i}"><ellipse rx="52" ry="56"/></clipPath><g clip-path="url(#in${i})">${head.replace(/<svg /, '<svg x="-56" y="-56" ')}</g></g>`).join('');
  return picture(520, 320, shape('M20 312L26 132C40 68 120 40 260 34C400 40 480 68 494 132L500 312Z', '#9a9ec2', 8), flat('M330 40C424 52 474 82 488 136L494 308L420 308C436 200 420 92 330 40Z', '#7579a3'), cuts([44, 220, 42, 296], [62, 230, 60, 300], 3, 4, '#4a4d72'), faces,
    line('M106 232L414 232M140 258L380 258M180 284L340 284', '#3b3e62', 8), moss(60, 296, 1.7), moss(462, 292, 1.5), moss(70, 96, 1), moss(440, 84, 0.9));
}
/** Small enough to stand behind the plate of whoever bears it, 120 x 160. */
export const bearerMark = (): string => picture(120, 160,
  line('M26 18L26 152', ink, 18), line('M26 18L26 152', wood, 8), dot(26, 16, 14, ink), dot(26, 16, 8, c.gold),
  shape('M30 30L108 34L88 62L110 92L30 94Z', c.cloth, 8), flat('M34 66L90 66L108 88L34 90Z', c.deep), line('M44 48L78 50', '#f6e9c8', 7));
