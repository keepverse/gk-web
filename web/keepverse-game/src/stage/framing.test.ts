import { expect, test } from 'vitest';
import { Vector3, PerspectiveCamera } from 'three';
import { framing } from './framing.ts';

test('a field of any size lies between what is at the top of the page and what is at its foot', () => {
  for (const radius of [4, 5, 7]) for (const [top, bottom] of [[0.103, 0.86], [0.14, 0.81]] as const) {
    const framed = { far: -1.5 * radius - 1, near: 1.5 * radius + 1, top, bottom }, { away, z } = framing(framed, { pitch: 0.8, tan: Math.tan((13 * Math.PI) / 180), least: 29 });
    const camera = new PerspectiveCamera(26, 16 / 9, 4, 120);
    camera.position.set(0, Math.sin(0.8) * away, z + Math.cos(0.8) * away); camera.lookAt(0, 0, z); camera.updateMatrixWorld();
    const height = (at: number) => 0.5 - new Vector3(0, 0, at).project(camera).y / 2;
    expect(height(framed.far)).toBeGreaterThanOrEqual(top - 0.002);
    expect(height(framed.near)).toBeLessThanOrEqual(bottom + 0.002);
    expect(away).toBeGreaterThanOrEqual(29);
  }
});
