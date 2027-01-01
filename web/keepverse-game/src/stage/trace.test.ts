import { expect, test } from 'vitest';
import { area, inside, trace } from './trace.ts';

const grid = (rows: string[]) => ({ alpha: rows.flatMap(r => [...r].map(c => (c === '#' ? 255 : 0))), width: rows[0]!.length, height: rows.length });

test('a ring has one rim and one hole', () => {
  const g = grid(['########', '########', '##....##', '##....##', '##....##', '########', '########']);
  const [ring, ...rest] = trace(g.alpha, g.width, g.height, 128, 0.1, 1);
  expect(rest).toHaveLength(0);
  expect(ring!.holes).toHaveLength(1);
  expect(Math.abs(area(ring!.rim))).toBeGreaterThan(Math.abs(area(ring!.holes[0]!)));
  expect(inside([4, 3], ring!.holes[0]!)).toBe(true);
});

test('separate pieces and touching corners stay separate', () => {
  const g = grid(['###...', '###...', '###...', '...###', '...###', '...###']);
  expect(trace(g.alpha, g.width, g.height, 128, 0.1, 1)).toHaveLength(2);
});

test('straight edges keep few points', () => {
  const g = grid(Array.from({ length: 40 }, () => '#'.repeat(40)));
  expect(trace(g.alpha, g.width, g.height)[0]!.rim.length).toBeLessThan(12);
});
