import { expect, test } from 'vitest';
import type { LegionView, StackView } from '#port';
import { shiftLines, shifts } from './difference.ts';
import { often, uneasy, warning } from './terms.ts';

const say = ((key: string, v?: Record<string, unknown>) => `${key} ${v?.name ?? ''}`.trim()) as never;
const stack = (id: string, bodies: number, led: number, control: number, more: Partial<StackView> = {}): StackView => ({ level: 3, xp: 0, xpToNext: 100, lent: 0, lacks: [], id, kind: `species.${id}`, name: id, text: '', bodies, tier: 1, asks: [{ id: 'might', name: 'Might', amount: 10 }], covered: 0, led, short: bodies - led, control, astray: null, wild: false, late: false, leaves: 0, facts: [], ...more });
const legion = (stacks: StackView[]): LegionView => ({ stacks, places: 8, free: { now: 0, max: 80 }, freeBelow: 5, leaders: [], commanders: 4, others: [], splitOff: 10, after: null });

test('one turn in so many is told as people tell it', () => {
  expect(often(1.3)).toEqual({ n: 3, of: 4 }); expect(often(1.1)).toEqual({ n: 9, of: 10 }); expect(often(2.2)).toEqual({ n: 1, of: 2 }); expect(often(4)).toEqual({ n: 1, of: 4 }); expect(often(17.9)).toEqual({ n: 1, of: 18 });
});

test('having nobody to lead one and being troubled by others are two reasons', () => {
  const alone = stack('a', 10, 5, 50), troubled = stack('b', 10, 10, 94), both = stack('c', 10, 5, 47);
  expect([alone, troubled, both].map(uneasy)).toEqual([false, true, true]);
});

test('before a fight only a real lack is told, not slight unrest', () => {
  expect(warning(legion([stack('a', 10, 10, 94), stack('b', 10, 10, 94)]), say)).toBeNull();
  expect(warning(legion([stack('a', 10, 4, 38, { leaves: 24 }), stack('b', 10, 8, 76)]), say)).toBe('people.unrulyNames legion.and people.mayLeave a');
});

test('only what differs is told, and what touches many alike is told once', () => {
  const before = legion([stack('a', 10, 10, 100), stack('b', 10, 10, 100), stack('c', 10, 10, 100)]), after = legion([stack('a', 10, 10, 94), stack('b', 10, 10, 94), stack('c', 10, 2, 19, { leaves: 62 }), stack('d', 4, 0, 10, { leaves: 80 })]);
  expect(shifts(before, before)).toEqual([]);
  expect(shiftLines(shifts(before, after), say).map(l => `${l.label}: ${l.before} > ${l.after}${l.better ? ' +' : ''}`)).toEqual(['legion.obey c: 100% > 19%', 'legion.mayLeave c: 0% > 62%', 'legion.obey d:  > 10%', 'legion.mayLeave d:  > 80%', 'people.levelOf d:  > 3', 'people.others: 100% > 94%']);
});

test('bodies who join and know less are seen to water a stack down', () => {
  const before = legion([stack('a', 30, 30, 100, { level: 9 })]), after = legion([stack('a', 50, 50, 100, { level: 7 })]);
  expect(shiftLines(shifts(before, after), say).map(l => `${l.label}: ${l.before} > ${l.after} ${l.better}`)).toEqual(['people.levelOf a: 9 > 7 false']);
});
