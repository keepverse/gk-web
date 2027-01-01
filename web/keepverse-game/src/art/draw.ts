/** Woodcut drawing helpers. They return SVG text; every picture in the game is made of these. */

export interface Inks { ink: string; paper: string; cloth: string; deep: string; metal: string; metalDeep: string; wood: string; skin: string; gold: string; accent: string }

export const plainInks: Inks = {
  ink: '#1b1830', paper: '#fbf1da', cloth: '#1f8c7c', deep: '#0e4c4b', metal: '#c3ccd2', metalDeep: '#63717f', wood: '#8a5a32', skin: '#f0cfa4', gold: '#e6ab2f', accent: '#ea4f24',
};
/** Enemies wear other cloth; the cut is the same. */
export const enemyInks: Inks = { ...plainInks, cloth: '#b22f4d', deep: '#5c1230', metal: '#b9b6c9', metalDeep: '#5f5876', gold: '#d9c9a4' };

const n = (v: number) => Math.round(v * 10) / 10;

/** A shape with an ink line around it. */
export const shape = (d: string, fill: string, line = 6, ink = '#1b1830') =>
  `<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="${line}" stroke-linejoin="round" stroke-linecap="round"/>`;
export const flat = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
export const line = (d: string, ink: string, width: number) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

type Stroke = readonly [x1: number, y1: number, x2: number, y2: number];

function cutPath([x1, y1, x2, y2]: Stroke, width: number, bend: number): string {
  const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  const mx = (x1 + x2) / 2 + nx * bend, my = (y1 + y2) / 2 + ny * bend, w = width;
  return `M${n(x1)} ${n(y1)}Q${n(mx + nx * w)} ${n(my + ny * w)} ${n(x2)} ${n(y2)}Q${n(mx - nx * w)} ${n(my - ny * w)} ${n(x1)} ${n(y1)}Z`;
}

/** A row of tapered gouge marks, blended from the first stroke to the last: the shading of a woodcut. */
export function cuts(from: Stroke, to: Stroke, count: number, width: number, fill: string, bend = 0): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const k = count === 1 ? 0 : i / (count - 1);
    const mix = (a: number, b: number) => a + (b - a) * k;
    // Alternate lengths, as a hand does.
    const short = i % 2 ? 0.14 : 0;
    const x1 = mix(from[0], to[0]), y1 = mix(from[1], to[1]), x2 = mix(from[2], to[2]), y2 = mix(from[3], to[3]);
    d += cutPath([x1 + (x2 - x1) * short, y1 + (y2 - y1) * short, x2 - (x2 - x1) * short * 0.7, y2 - (y2 - y1) * short * 0.7], width, bend);
  }
  return flat(d, fill);
}

/** One moving piece of a figure. Pieces are separate cards joined at `pin`; `z` is its place in the stack. */
export const part = (name: string, pin: readonly [number, number], z: number, ...content: string[]) =>
  `<g data-part="${name}" data-pin="${pin[0]},${pin[1]}" data-z="${z}">${content.join('')}</g>`;

/** Marks the drawing in a fist, so that `dressed` can put another thing there. Its grip is at 0,0, upright. */
export const inHand = (drawing: string) => `<g data-held="">${drawing}</g><!--held-->`;

export const picture = (width: number, height: number, ...content: string[]) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${content.join('')}</svg>`;
