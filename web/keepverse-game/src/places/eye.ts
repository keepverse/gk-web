import { seen, type Stage, type View, type Window } from '#stage';
import type { Vector3 } from 'three';

/** How an eye looks that stands low before something tall. */
export const LOW = 0.17;
/** The closest view from low down that has all points in a part of the picture. */
export function lowEye(stage: Stage, points: readonly Vector3[], w: Window): Partial<View> {
  const { aspect, fov } = stage.camera, v = { x: 0, y: 1.9, z: 0, near: 0.5, pitch: LOW };
  for (let n = 0; n < 16; n++) {
    const at = seen(points, v, aspect, fov), xs = at.map(p => p.x), ys = at.map(p => p.y), tall = 61 * v.near * Math.max(1, 1.62 / aspect) * Math.tan((fov * Math.PI) / 360), [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    v.x += ((l + r) / 2 - (w.left + w.right) / 2) * tall * aspect; v.y -= ((t + b) / 2 - (w.top + w.bottom) / 2) * tall;
    v.near *= Math.max((r - l) / (w.right - w.left), (b - t) / (w.bottom - w.top));
  }
  return v;
}
