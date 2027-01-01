/** What must be seen: two places on the page, by how far back they are, and the heights of the canvas they may reach, 0 at its top and 1 at its foot. */
export interface Framed { far: number; near: number; top: number; bottom: number }

/** The view that shows all of it as large as it can: how far away the eye is, and the place on the page it looks at.
 *  `least` is how close it may come; `tan` is that of half the angle of the lens, `pitch` the height of the eye. */
export function framing({ far, near, top, bottom }: Framed, { pitch, tan, least, y = 0 }: { pitch: number; tan: number; least: number; y?: number }): { away: number; z: number } {
  const s = Math.sin(pitch), c = Math.cos(pitch);
  const height = (at: number, away: number, z: number) => 0.5 - (-y * c - (at - z) * s) / (away + y * s - (at - z) * c) / tan / 2;
  const search = (from: number, to: number, low: (v: number) => boolean) => { let a = from, b = to; for (let i = 0; i < 44; i++) { const m = (a + b) / 2; if (low(m)) a = m; else b = m; } return (a + b) / 2; };
  // For every distance one place to look at leaves as much room over the field as under it.
  const middle = (away: number) => search(far, near, z => height(far, away, z) + height(near, away, z) > top + bottom);
  const away = search(least, least * 3, d => { const z = middle(d); return height(near, d, z) - height(far, d, z) > bottom - top; });
  return { away, z: middle(away) };
}
