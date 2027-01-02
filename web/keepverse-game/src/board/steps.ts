import type { Hex } from '#port';
import { place } from '#stage';
import { Matrix4, Quaternion, Vector3 } from 'three';

/** A flat mark at a point of the page, turned by an angle. */
export const turned = (at: Vector3, angle: number, scale = 1): Matrix4 => new Matrix4().compose(at, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), angle), new Vector3(scale, 1, scale));

/** Dashes along a way, `step` of them from one hex to the next. The last piece ends `short` of its hex. */
export const along = (path: readonly Hex[], step: number, short = 0): Matrix4[] => path.slice(1).flatMap((h, i) => {
  const a = place(path[i]!, 0.215), b = place(h, 0.215), angle = Math.atan2(-(b.z - a.z), b.x - a.x), last = i === path.length - 2 ? 1 - short : 1, n = Math.max(1, Math.round((a.distanceTo(b) / 1.732) * step * last));
  return Array.from({ length: n }, (_, j) => turned(a.clone().lerp(b, ((j + 0.6) / n) * last), angle));
});
