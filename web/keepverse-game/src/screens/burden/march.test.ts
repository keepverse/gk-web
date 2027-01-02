import { expect, test } from 'vitest';
import type { BackView } from '#port';
import { places } from './march.ts';

const line = (people: number, stacks: number): BackView[] => Array.from({ length: people + stacks }, (_, i) => ({ id: i ? `back-${i}` : 'hero', named: i < people }) as BackView);

test('everyone up to thirteen has room of their own, and those who lead go behind once the line is long', () => {
  for (const [people, stacks] of [[1, 0], [1, 3], [1, 5], [1, 6], [3, 6], [5, 8]] as const) {
    const all = line(people, stacks), p = places(all), at = [...p.at.values(), p.ground], long = all.length > 6;
    expect(p.at.size).toBe(all.length);
    expect(p.behind.size).toBe(long ? people : 0);
    for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) expect(a.z !== b.z || Math.abs(a.x - b.x) > p.step * 0.99).toBe(true);
    for (const b of all) expect(p.at.get(b.id)!.y > 1).toBe(long && b.named);
  }
});
