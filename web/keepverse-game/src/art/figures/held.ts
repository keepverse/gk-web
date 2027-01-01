import { line, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';

/** How large each kind of weapon is in a hand. */
const sizes: Record<Held['way'], number> = { axe: 0.9, bow: 0.84, staff: 0.72 };

/** The thing in the fist at `x`, `y`, leaning by `turn` degrees. `pull` is where a bowstring is held, from the fist. */
export function held(what: Held | null, c: Inks, x: number, y: number, turn: number, more: { size?: number; pull?: readonly [number, number] } = {}): string {
  if (!what) return '';
  const size = sizes[what.way] * (more.size ?? 1), pull = more.pull;
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${what.layers(c, pull ? [pull[0] / size, pull[1] / size] : undefined).join('')}</g>`;
}

/** An arrow on the string, from the drawing hand to the bow. */
export const nocked = (c: Inks, from: number, to: number, y: number) => line(`M${from} ${y}L${to} ${y}`, c.ink, 8) + line(`M${from} ${y}L${to} ${y}`, c.wood, 3)
  + shape(`M${to - 4} ${y - 12}L${to + 28} ${y}L${to - 4} ${y + 12}Z`, c.metal, 4) + shape(`M${from + 4} ${y - 11}L${from + 34} ${y - 11}L${from + 42} ${y}L${from + 34} ${y + 11}L${from + 4} ${y + 11}L${from + 12} ${y}Z`, c.accent, 4);
