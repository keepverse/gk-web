/** Shifts boxes down, or up, until none covers another. Order is kept; `gap` is left between them. */
export function part<B extends { x: number; y: number; w: number; h: number }>(boxes: readonly B[], way: 1 | -1, gap = 2): B[] {
  const placed: B[] = [];
  for (const box of [...boxes].sort((a, b) => (a.y - b.y) * way)) {
    const b = { ...box };
    for (let again = true, n = 0; again && n < 20; n++) {
      again = false;
      for (const o of placed) if (Math.abs(b.x - o.x) < (b.w + o.w) / 2 + gap && b.y < o.y + o.h + gap && b.y + b.h + gap > o.y) { b.y = way > 0 ? o.y + o.h + gap : o.y - b.h - gap; again = true; }
    }
    placed.push(b);
  }
  return placed;
}
