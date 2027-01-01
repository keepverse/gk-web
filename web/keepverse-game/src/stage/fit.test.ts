import { Vector3 } from 'three';
import { expect, test } from 'vitest';
import { fit, seen } from './fit.ts';

const window = { left: 0.04, right: 0.96, top: 0.12, bottom: 0.84 };
test('everything asked for is inside the window and fills it, whatever its size and place', () => {
  for (const aspect of [1.25, 16 / 9, 2.3]) for (const size of [2, 7, 12, 40]) for (const off of [0, 15]) {
    const points = [[-1, -1], [1, -1], [0.3, 0.8], [-0.6, 0.2], [1, 0.4]].map(([x, z]) => new Vector3(x! * size + off, 0, z! * size - off)), at = seen(points, fit(points, window, aspect, 26, 0.95), aspect, 26);
    const xs = at.map(p => p.x), ys = at.map(p => p.y), e = 0.01;
    expect(Math.min(...xs)).toBeGreaterThan(window.left - e); expect(Math.max(...xs)).toBeLessThan(window.right + e);
    expect(Math.min(...ys)).toBeGreaterThan(window.top - e); expect(Math.max(...ys)).toBeLessThan(window.bottom + e);
    expect(Math.max((Math.max(...xs) - Math.min(...xs)) / 0.92, (Math.max(...ys) - Math.min(...ys)) / 0.72)).toBeGreaterThan(0.98);
  }
});

test('it does not come closer than it may', () => { expect(fit([new Vector3(3, 0, 2)], window, 1.78, 26, 0.95, 0.5)).toMatchObject({ near: 0.5 }); });
