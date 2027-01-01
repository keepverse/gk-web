import { expect, test } from 'vitest';
import { part } from './boxes.ts';

test('labels never cover one another', () => {
  const boxes = part([{ x: 0, y: 0, w: 40, h: 10 }, { x: 10, y: 4, w: 40, h: 10 }, { x: 5, y: 6, w: 40, h: 10 }, { x: 200, y: 4, w: 40, h: 10 }], 1);
  for (const a of boxes) for (const b of boxes) if (a !== b) expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
  expect(boxes.at(-1)!.x === 200 || boxes.some(b => b.x === 200 && b.y === 4)).toBe(true);
});
