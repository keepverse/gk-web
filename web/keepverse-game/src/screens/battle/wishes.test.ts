import { expect, test } from 'vitest';
import { Wishes } from './wishes.ts';

test('what is pressed during an action is done after it, in order, once', () => {
  const w = new Wishes(), done: string[] = [];
  w.watch('hero');
  for (const k of ['skill', 'aim', 'aim', 'end']) expect(w.keep(k, () => done.push(k))).toBe(true);
  expect(w.marks).toEqual(['skill', 'aim', 'end']);
  w.grant('hero', () => true);
  expect(done).toEqual(['skill', 'aim', 'end']);
  expect(w.marks).toEqual([]);
});

test('when a wish starts another action, the rest waits for that one', () => {
  const w = new Wishes(), done: string[] = [];
  let busy = false;
  w.watch('hero');
  w.keep('strike', () => { done.push('strike'); busy = true; w.watch('hero'); });
  w.keep('end', () => done.push('end'));
  w.grant('hero', () => !busy);
  expect(done).toEqual(['strike']);
  expect(w.marks).toEqual(['end']);
  busy = false;
  w.grant('hero', () => !busy);
  expect(done).toEqual(['strike', 'end']);
});

test('nothing is kept while others act, and nothing is done for another actor', () => {
  const w = new Wishes();
  w.watch(null);
  expect(w.keep('end', () => { throw new Error('never'); })).toBe(false);
  w.watch('hero'); w.keep('end', () => { throw new Error('never'); });
  w.grant('troops', () => true);
  expect(w.marks).toEqual([]);
});
