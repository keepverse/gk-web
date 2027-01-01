import { PerspectiveCamera, Vector3 } from 'three';
import type { View } from './stage.ts';

/** A part of the picture, in shares of it: 0 is left and top, 1 right and bottom. */
export interface Window { left: number; right: number; top: number; bottom: number }
/** How far the eye is from what it looks at, for a view and the shape of the picture. */
export const distance = (near: number, aspect: number): number => 30.5 * near * Math.max(1, 1.62 / aspect);

type Place = Pick<View, 'x' | 'y' | 'z' | 'near' | 'pitch'>;
/** Where points would be in the picture, in shares of it, if the camera rested there. */
export function seen(points: readonly Vector3[], v: Place, aspect: number, fov: number): { x: number; y: number }[] {
  const camera = new PerspectiveCamera(fov, aspect, 0.1, 1000), away = distance(v.near, aspect);
  camera.position.set(v.x, v.y + Math.sin(v.pitch) * away, v.z + Math.cos(v.pitch) * away);
  camera.lookAt(v.x, v.y, v.z); camera.updateMatrixWorld();
  return points.map(q => { const p = q.clone().project(camera); return { x: p.x / 2 + 0.5, y: 0.5 - p.y / 2 }; });
}

/** The closest view that shows all `points` inside `window`. It takes any number of points, however far apart. */
export function fit(points: readonly Vector3[], window: Window, aspect: number, fov: number, pitch: number, least = 0): Place {
  const wide = window.right - window.left, high = window.bottom - window.top, v = { x: 0, y: 0, z: 0, near: 1, pitch };
  for (const q of points) { v.x += q.x / points.length; v.z += q.z / points.length; }
  // What is nearer to the eye is larger, so the answer is approached in steps; each makes the error many times smaller.
  for (let n = 0; n < 14; n++) {
    const at = seen(points, v, aspect, fov), xs = at.map(p => p.x), ys = at.map(p => p.y), tall = 2 * distance(v.near, aspect) * Math.tan((fov * Math.PI) / 360);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    v.x += ((left + right) / 2 - (window.left + window.right) / 2) * tall * aspect;
    v.z += (((top + bottom) / 2 - (window.top + window.bottom) / 2) * tall) / Math.sin(pitch);
    v.near = Math.max(least, v.near * Math.max((right - left) / wide, (bottom - top) / high));
  }
  return v;
}
