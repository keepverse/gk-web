import { cuts, dot, flat, line, part, picture, shape } from './draw.ts';

/** A find before it is opened: folded, tied and sealed. The seal and the paper tell how rare it is. */
export type Wrap = 'plain' | 'wrought' | 'fabled';
const wraps: Record<Wrap, { face: string; fold: string; cut: string; tie: string; seal: string; sealDeep: string }> = {
  plain: { face: '#d8b98a', fold: '#b98f5c', cut: '#8a6338', tie: '#6f4a2c', seal: '#a5452f', sealDeep: '#6c2418' },
  wrought: { face: '#2f7fa0', fold: '#1d5576', cut: '#bfe6ee', tie: '#e6ab2f', seal: '#e6ab2f', sealDeep: '#8f5b0e' },
  fabled: { face: '#33265c', fold: '#1d1540', cut: '#8f74e0', tie: '#ffd35c', seal: '#ea4f24', sealDeep: '#7d1a14' },
};
export function parcel(wrap: Wrap): string {
  const w = wraps[wrap], ink = '#1b1830';
  const mark = wrap === 'plain' ? line('M138 168L162 168M150 156L150 180', w.sealDeep, 6) : wrap === 'wrought' ? flat('M150 144L157 161L174 168L157 175L150 192L143 175L126 168L143 161Z', w.sealDeep) : flat('M150 140L156 158L174 152L164 168L174 184L156 178L150 196L144 178L126 184L136 168L126 152L144 158Z', '#ffe9a8');
  return picture(300, 300, part('body', [150, 300], 0,
    shape('M26 78L150 56L276 82L284 268L152 296L18 264Z', w.face), flat('M150 56L276 82L284 268L152 296L150 168Z', w.fold),
    shape('M26 78L150 168L276 82L268 74L150 50L34 70Z', w.face, 5), cuts([54, 84, 138, 146], [120, 66, 156, 138], 6, 3.6, w.cut), cuts([176, 72, 166, 140], [256, 82, 172, 146], 5, 3.6, w.cut),
    cuts([36, 120, 32, 246], [126, 176, 122, 276], 6, 3.6, w.cut), cuts([184, 176, 186, 272], [264, 124, 270, 250], 6, 3.6, w.cut), line('M26 78L150 168L276 82', ink, 6),
    line('M14 204C60 214 110 222 152 222C196 220 244 212 288 202', ink, 15), line('M14 204C60 214 110 222 152 222C196 220 244 212 288 202', w.tie, 8), line('M150 168L152 296', ink, 15), line('M150 168L152 296', w.tie, 8),
    shape('M150 128C164 124 170 134 182 138C196 146 190 158 196 170C198 186 184 190 178 202C166 212 156 204 144 210C128 210 124 198 112 192C100 180 108 170 104 156C106 142 120 142 126 134C134 126 142 132 150 128Z', w.seal, 5), `<circle cx="150" cy="168" r="30" fill="none" stroke="${w.sealDeep}" stroke-width="4"/>`, mark,
    wrap === 'fabled' ? line('M40 96L66 132L54 164L84 196M262 100L240 130L252 158L226 190M70 250L96 236L112 256', '#ffc04d', 5) + dot(66, 132, 5, '#fff0b8') + dot(240, 130, 5, '#fff0b8') : ''));
}

/** What the beaten left standing: spears in the ground, a torn standard, a shield. */
export const trophy = (cloth: string, deep: string, light: string) => picture(420, 460,
  line('M96 460L60 40M196 460L214 10M322 460L366 60M268 460L240 130', '#1b1830', 15), line('M96 460L60 40M196 460L214 10M322 460L366 60M268 460L240 130', '#6d4630', 7),
  ...[[60, 40, -5], [214, 10, 2], [366, 60, 6], [240, 130, -4]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${shape('M-13 14L0 -46L13 14L0 24Z', '#9aa3b5', 5) + line('M0 -34L0 16', '#4c5466', 3)}</g>`),
  shape('M206 44C250 30 286 66 340 48C330 84 346 110 330 142L300 128L286 166L262 134L238 158L232 128L200 138Z', cloth), cuts([224, 62, 218, 124], [310, 72, 302, 120], 8, 4, deep), flat('M258 72L268 88L286 92L272 104L274 120L260 110L246 118L250 102L238 90L254 88Z', light),
  shape('M70 306C110 320 156 318 190 300C200 372 184 428 134 456C84 434 62 380 70 306Z', cloth), flat('M134 316C156 316 176 310 190 300C200 372 184 428 134 456Z', deep), cuts([88, 326, 94, 406], [122, 328, 122, 436], 4, 4, deep), shape('M132 340L142 372L170 380L142 390L132 424L120 390L94 382L120 372Z', light, 4), line('M76 352L110 340M150 440L176 400', '#1b1830', 5));

/** The hero's bag, open at the top so that things can stand in it. `front` is the part before them. */
export const satchel = (front: boolean) => picture(420, 260, front
  ? shape('M26 92C130 108 290 108 394 92L404 214C400 244 380 252 350 254L70 254C40 252 20 244 16 214Z', '#8a5a32') + flat('M210 104C280 104 350 100 394 92L404 214C400 244 380 252 350 254L250 254C290 210 290 150 210 104Z', '#6a4226') + cuts([48, 118, 42, 226], [176, 124, 172, 240], 10, 4, '#5d3a20') + cuts([270, 124, 276, 238], [376, 112, 386, 222], 8, 4, '#4a2c18')
    + line('M36 108C130 122 290 122 386 108M34 220C60 238 100 240 140 240M386 220C360 238 320 240 280 240', '#e0b070', 3.4) + shape('M182 96L238 96L234 168C228 182 192 182 186 168Z', '#b9854f', 5) + shape('M192 148L228 148L226 186L194 186Z', '#e6ab2f', 5) + flat('M205 158L215 158L215 174L205 174Z', '#1b1830')
  : shape('M40 96C60 20 360 20 380 96C380 130 40 130 40 96Z', '#4a2c18') + shape('M26 92C60 60 360 60 394 92C330 124 90 124 26 92Z', '#2c1810') + line('M30 90C-30 20 60 -40 120 4M390 90C450 20 360 -40 300 4', '#1b1830', 0.1));
