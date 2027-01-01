/** Finds the outline of a picture so that paper can be cut along it. Pure arithmetic, no browser. */
export type Point = readonly [x: number, y: number];
export interface Outline { rim: Point[]; holes: Point[][] }

/** Walks the line where `alpha` crosses `level` on a width x height grid; joins the pieces into closed loops. */
export function trace(alpha: ArrayLike<number>, width: number, height: number, level = 128, tolerance = 0.45, smallest = 30): Outline[] {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : alpha[y * width + x]!);
  // Each crossing is a grid edge: key = 2 * cell + (0 across, 1 down), on a grid one wider on every side.
  const w = width + 2;
  const across = (x: number, y: number) => 2 * ((y + 1) * w + x + 1);
  const down = (x: number, y: number) => across(x, y) + 1;
  const spot = new Map<number, Point>();
  const next = new Map<number, number>();
  const cross = (key: number, x1: number, y1: number, x2: number, y2: number) => {
    if (spot.has(key)) return key;
    const a = at(x1, y1), b = at(x2, y2), k = (level - a) / (b - a);
    spot.set(key, [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k]);
    return key;
  };
  for (let y = -1; y < height; y++) for (let x = -1; x < width; x++) {
    const a = at(x, y) >= level, b = at(x + 1, y) >= level, c = at(x + 1, y + 1) >= level, d = at(x, y + 1) >= level;
    if (a === b && b === c && c === d) continue;
    const top = () => cross(across(x, y), x, y, x + 1, y), bottom = () => cross(across(x, y + 1), x, y + 1, x + 1, y + 1);
    const left = () => cross(down(x, y), x, y, x, y + 1), right = () => cross(down(x + 1, y), x + 1, y, x + 1, y + 1);
    // The inside is kept on the right of the walking direction.
    const sides: [inside: boolean, before: boolean, edge: () => number][] = [[a, d, left], [b, a, top], [c, b, right], [d, c, bottom]];
    const enter: number[] = [], leave: number[] = [];
    for (const [now, before, edge] of sides) { if (now && !before) leave.push(edge()); else if (!now && before) enter.push(edge()); }
    if (enter.length === 1) next.set(enter[0]!, leave[0]!);
    else {
      // Two corners touch: keep them apart.
      const [l, t, r, o] = [left(), top(), right(), bottom()];
      if (a) { next.set(t, l); next.set(o, r); } else { next.set(l, o); next.set(r, t); }
    }
  }
  const loops: Point[][] = [];
  while (next.size) {
    const first = next.keys().next().value!;
    const loop: Point[] = [];
    for (let key: number | undefined = first; key !== undefined && next.has(key);) {
      loop.push(spot.get(key)!);
      const to: number = next.get(key)!;
      next.delete(key);
      key = to;
    }
    if (loop.length > 3 && Math.abs(area(loop)) >= smallest) loops.push(simplify(loop, tolerance));
  }
  const biggest = loops.reduce((best, l) => (Math.abs(area(l)) > Math.abs(area(best)) ? l : best), loops[0] ?? []);
  const turn = Math.sign(area(biggest));
  const outlines = loops.filter(l => Math.sign(area(l)) === turn).map(rim => ({ rim, holes: [] as Point[][] }));
  for (const hole of loops) {
    if (Math.sign(area(hole)) === turn) continue;
    outlines.filter(o => inside(hole[0]!, o.rim)).sort((p, q) => Math.abs(area(p.rim)) - Math.abs(area(q.rim)))[0]?.holes.push(hole);
  }
  return outlines;
}

export function area(loop: readonly Point[]): number {
  let sum = 0;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) sum += loop[j]![0] * loop[i]![1] - loop[i]![0] * loop[j]![1];
  return sum / 2;
}

export function inside([x, y]: Point, loop: readonly Point[]): boolean {
  let odd = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [ax, ay] = loop[i]!, [bx, by] = loop[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

/** Drops points that lie within `tolerance` of the line between their neighbours. */
function simplify(loop: Point[], tolerance: number): Point[] {
  const keep = new Uint8Array(loop.length);
  const half = loop.length >> 1;
  keep[0] = keep[half] = 1;
  const work: [number, number][] = [[0, half], [half, loop.length]];
  while (work.length) {
    const [from, to] = work.pop()!;
    const [ax, ay] = loop[from]!, [bx, by] = loop[to % loop.length]!;
    const length = Math.hypot(bx - ax, by - ay) || 1;
    let far = 0, where = -1;
    for (let i = from + 1; i < to; i++) {
      const off = Math.abs((bx - ax) * (ay - loop[i]![1]) - (ax - loop[i]![0]) * (by - ay)) / length;
      if (off > far) { far = off; where = i; }
    }
    if (far > tolerance) { keep[where] = 1; work.push([from, where], [where, to]); }
  }
  return loop.filter((_, i) => keep[i]);
}
