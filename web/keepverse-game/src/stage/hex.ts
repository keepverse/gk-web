import type { Hex } from '#port';
import { Shape, ShapeGeometry, Vector2, Vector3, type BufferGeometry } from 'three';

const ROOT3 = Math.sqrt(3);

/** Centre of a hex on the page, pointed side up, one unit from centre to corner. */
export const place = (h: Hex, y = 0): Vector3 => new Vector3(ROOT3 * (h.q + h.r / 2), y, 1.5 * h.r);

/** The hex under a point on the page. */
export function hexAt(x: number, z: number): Hex {
  const r = z / 1.5, q = x / ROOT3 - r / 2, s = -q - r;
  let rq = Math.round(q), rr = Math.round(r);
  const rs = Math.round(s), dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return { q: rq + 0, r: rr + 0 };
}

export const onPage = (h: Hex, radius: number): boolean => Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r)) <= radius;

/** A hexagon ring or plate, lying flat. */
export function hexShape(outer: number, inner = 0): BufferGeometry {
  const ring = (r: number) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + (i * Math.PI) / 3; return new Vector2(Math.cos(a) * r, Math.sin(a) * r); });
  const s = new Shape(ring(outer));
  if (inner) s.holes.push(new Shape(ring(inner).reverse()));
  return new ShapeGeometry(s).rotateX(-Math.PI / 2);
}
