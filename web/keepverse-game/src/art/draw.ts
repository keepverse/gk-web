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

export const picture = (width: number, height: number, ...content: string[]) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${content.join('')}</svg>`;

/** A picture with a filter that is part of it, so it is worked out once. The same look made by a style sheet is worked
 *  out again in every frame in which something in it moves, and that alone can stop a weak machine. */
const filtered = (svg: string, steps: string): string => svg.replace(/(<svg [^>]*>)([^]*)(<\/svg>)$/, (_, open: string, body: string, end: string) =>
  `${open}<filter id="once" x="-12%" y="-12%" width="124%" height="130%" color-interpolation-filters="sRGB">${steps}</filter><g filter="url(#once)">${body}</g>${end}`);
/** Out of focus: what is far behind the page or close before the eye. `soft` is in the units of the drawing. */
export const blurred = (svg: string, soft: number): string => filtered(svg, `<feGaussianBlur stdDeviation="${soft}"/>`);
/** With its own shadow under it. */
export const shaded = (svg: string, x: number, y: number, soft: number, strong: number): string => filtered(svg, `<feDropShadow dx="${x}" dy="${y}" stdDeviation="${soft}" flood-color="#08030f" flood-opacity="${strong}"/>`);
/** Cut out of paper: a rim of `colour` all around and a soft shadow, or a glow. */
export const rimmed = (svg: string, colour = '#fdf5e3', width = 7, glow?: string): string => filtered(svg,
  `<feMorphology in="SourceAlpha" operator="dilate" radius="${width}" result="wide"/><feGaussianBlur in="wide" stdDeviation="1" result="round"/><feComponentTransfer in="round" result="edge"><feFuncA type="linear" slope="3" intercept="-.8"/></feComponentTransfer><feFlood flood-color="${colour}"/><feComposite in2="edge" operator="in" result="paper"/><feGaussianBlur in="edge" stdDeviation="${glow ? 14 : 6}"/><feOffset dx="${glow ? 0 : 9}" dy="${glow ? 0 : 9}" result="soft"/><feFlood flood-color="${glow ?? '#28141e'}" flood-opacity="${glow ? 0.85 : 0.45}"/><feComposite in2="soft" operator="in" result="shade"/><feMerge><feMergeNode in="shade"/><feMergeNode in="paper"/><feMergeNode in="SourceGraphic"/></feMerge>`);
/** The rim of a find tells how rare it is. */
export const rareRim: Readonly<Record<string, readonly [colour: string, glow?: string]>> = { plain: ['#fff8e6'], wrought: ['#8fd6ff'], fabled: ['#ffe08a', '#ffb13d'] };
/** The same picture in bare grey paper: every colour in it loses its hue, and the ink stays dark. */
export const greyPaper = (svg: string): string => svg.replace(/#([0-9a-f]{6})\b/gi, (_, hex: string) => {
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)), v = Math.round(52 + (0.3 * r! + 0.59 * g! + 0.11 * b!) * 0.6).toString(16).padStart(2, '0');
  return `#${v}${v}${v}`;
});
