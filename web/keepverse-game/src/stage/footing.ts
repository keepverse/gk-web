import { MathUtils, Vector3 } from 'three';
import type { Stage } from './stage.ts';

/** Where to stand a thing so that it is seen in a given place of the screen, at a given height in CSS pixels. */
export interface Footing { at: Vector3; /** World units that fill the height asked for. */ tall: number }

/** `x`, `foot` and `tall` are CSS pixels on the canvas; `foot` is where it touches the page. Ask while the camera rests. */
export function footing(stage: Stage, x: number, foot: number, tall: number): Footing {
  const box = stage.canvas.getBoundingClientRect(), at = stage.pick(box.left + x, box.top + foot, 0) ?? new Vector3();
  const far = stage.camera.position.distanceTo(at), perUnit = stage.canvas.clientHeight / (2 * far * Math.tan(MathUtils.degToRad(stage.camera.fov / 2)));
  return { at, tall: tall / perUnit };
}
