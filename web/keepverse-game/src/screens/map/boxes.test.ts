import { expect, test } from 'vitest';
import { beside, shared } from './boxes.ts';

test('a slip never lies on what it tells of, and keeps off the rest where there is room', () => {
  const size = { w: 300, h: 100 }, picture = { w: 1600, h: 900 }, about = { w: 120, h: 130 };
  for (const x of [20, 300, 800, 1400, 1590]) for (const y of [0, 60, 400, 760]) {
    const thing = { ...about, x, y }, at = beside(size, [thing], [], picture);
    expect(shared(at, thing)).toBe(0);
    expect(at.x - at.w / 2).toBeGreaterThanOrEqual(0); expect(at.x + at.w / 2).toBeLessThanOrEqual(picture.w); expect(at.y).toBeGreaterThanOrEqual(0); expect(at.y + at.h).toBeLessThanOrEqual(picture.h);
  }
  const thing = { ...about, x: 800, y: 400 }, legion = { x: 800, y: 300, w: 200, h: 90 }, at = beside(size, [thing], [legion], picture);
  expect(shared(at, legion)).toBe(0);
});
