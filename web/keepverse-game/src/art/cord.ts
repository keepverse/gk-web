/** The cord between two hands: three strands, plaited as far as they trust each other and loose beyond it, with a knot for every
 *  rank. All of it is drawn along a hanging line, in the units of the page it lies on. */
export interface Hang { from: readonly [x: number, y: number]; to: readonly [x: number, y: number]; /** How far its middle hangs below. */ sag: number }
const STRANDS = ['#a52a48', '#e3a72c', '#1f8c7c'] as const, INK = '#1b1830', TAU = Math.PI * 2, n = (v: number) => v.toFixed(1);

/** The point a share `u` of the way along, and the way across there. */
export function along({ from: [x1, y1], to: [x2, y2], sag }: Hang, u: number): readonly [x: number, y: number, ax: number, ay: number] {
  const dx = x2 - x1, dy = y2 - y1 + Math.cos(Math.PI * u) * sag * Math.PI, l = Math.hypot(dx, dy) || 1;
  return [x1 + (x2 - x1) * u, y1 + (y2 - y1) * u + Math.sin(Math.PI * u) * sag, -dy / l, dx / l];
}
export interface CordLook { /** 0 to 1: so far it is plaited. */ plaited: number; /** So far it would be, where that is further. */ would?: number; knots: readonly { at: number; tied: boolean }[]; /** Half the width of the plait. */ thick: number; /** Cut through: the loose ends fall. */ cut?: boolean }
export function cord(hang: Hang, { plaited, would = plaited, knots, thick, cut = false }: CordLook): string {
  const long = Math.hypot(hang.to[0] - hang.from[0], hang.to[1] - hang.from[1]) + hang.sag, turns = long / (thick * 5.2), steps = Math.max(40, Math.round(long / 5));
  const strand = (j: number, upTo: number, fray: number) => { let d = ''; for (let i = 0; i <= steps; i++) { const u = i / steps, [x, y, ax, ay] = along(hang, u), loose = Math.max(0, u - upTo), a = Math.sin(Math.min(u, upTo) * turns * TAU + (j * TAU) / 3) * (1 - Math.min(1, loose * 5)) + (j - 1) * Math.sqrt(loose) * fray; d += `${i ? 'L' : 'M'}${n(x + ax * a * thick)} ${n(y + ay * a * thick)}`; } return d; };
  const wide = thick * 0.62, part = (upTo: number, fray: number, opacity: number) => STRANDS.map((ink, j) => { const d = strand(j, upTo, fray); return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${n(wide + thick * 0.34)}" stroke-linecap="round" opacity="${opacity}"/><path d="${d}" fill="none" stroke="${ink}" stroke-width="${n(wide)}" stroke-linecap="round" opacity="${opacity}"/>`; }).join('');
  const ties = knots.map(k => { const [x, y] = along(hang, k.at), r = thick * (k.tied ? 1.5 : 1.15); return k.tied ? `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="#e3a72c" stroke="${INK}" stroke-width="${n(thick * 0.34)}"/><path d="M${n(x - r * 0.62)} ${n(y - r * 0.3)}Q${n(x)} ${n(y + r * 0.35)} ${n(x + r * 0.62)} ${n(y - r * 0.3)}M${n(x - r * 0.62)} ${n(y + r * 0.35)}Q${n(x)} ${n(y - r * 0.3)} ${n(x + r * 0.62)} ${n(y + r * 0.35)}" fill="none" stroke="#8f5b0e" stroke-width="${n(thick * 0.24)}"/>` : `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="rgba(27,24,48,.55)" stroke="#fdf5e3" stroke-width="${n(thick * 0.2)}" stroke-dasharray="${n(thick * 0.5)} ${n(thick * 0.42)}"/>`; }).join('');
  return `${part(plaited, cut ? 5 : 3.1, 1)}${would > plaited ? `<g class="would">${part(would, 3.1, 0.62)}</g>` : ''}${ties}`;
}
/** A roll of linen, for what ails somebody: the worse, the more of it is red. */
export const bandage = (worse: number): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M6 24L50 12L60 34L16 50Z" fill="#fbf1da" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M20 21L29 45M34 17L43 40" stroke="#b9a98a" stroke-width="3"/><path d="M${n(33 - 11 * worse)} 30C${n(33 - 6 * worse)} ${n(30 - 11 * worse)} ${n(33 + 9 * worse)} ${n(30 - 10 * worse)} ${n(33 + 12 * worse)} 30C${n(33 + 8 * worse)} ${n(30 + 11 * worse)} ${n(33 - 7 * worse)} ${n(30 + 10 * worse)} ${n(33 - 11 * worse)} 30Z" fill="#a52a48"/></svg>`;
