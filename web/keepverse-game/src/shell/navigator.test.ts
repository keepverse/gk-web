import { expect, test } from 'vitest';
import type { Place } from '#port';
import { Navigator, type Leaf } from './navigator.ts';

const places: readonly Place[] = ['title', 'creation', 'camp', 'contracts', 'battle', 'drop', 'hero', 'tree', 'hero/person-3'];
interface Page extends Leaf<Place> { ask: (next: Place) => void }

/** A book whose every step waits until the test lets it go on. */
function book(broken: ReadonlySet<Place> = new Set()) {
  const steps: (() => void)[] = [], lying: Page[] = [], failures: unknown[] = [];
  const step = () => new Promise<void>(done => steps.push(done));
  const nav = new Navigator<Place, Page>({
    open: async (place, ask) => { const page = { place, ask }; lying.push(page); await step(); if (broken.has(place)) { lying.splice(lying.indexOf(page), 1); throw new Error('torn'); } return page; },
    turn: step, close: page => { lying.splice(lying.indexOf(page), 1); }, failed: why => failures.push(why),
  });
  const settle = async () => { for (let i = 0; i < 12; i++) await null; };
  const on = async () => { await settle(); steps.shift()?.(); await settle(); };
  const rest = async () => { do await on(); while (steps.length || nav.turning); };
  return { nav, lying, failures, on, rest };
}

const pairs = places.flatMap(a => places.map(b => [a, b] as const));

test.each(pairs)('from %s, what %s asks while it is being uncovered is done after the turn', async (from, to) => {
  for (const next of places) for (const early of [0, 1]) {
    const b = book();
    b.nav.go(from); await b.rest();
    b.lying[0]!.ask(to); await Promise.resolve();
    if (early) await b.on();
    b.lying.at(-1)!.ask(next);
    await b.rest();
    expect(b.nav.at).toBe(next);
    expect(b.lying).toHaveLength(1);
  }
});

test.each(pairs)('from %s to %s, a second press on the page that is leaving changes nothing', async (from, to) => {
  const b = book();
  b.nav.go(from); await b.rest();
  const leaving = b.lying[0]!;
  leaving.ask(to); leaving.ask('title'); await b.on(); leaving.ask('title');
  await b.rest();
  expect(b.nav.at).toBe(to);
  expect(b.lying).toHaveLength(1);
});

test('a page that cannot be opened leads back to a fresh copy of the one before it', async () => {
  const b = book(new Set(['tree']));
  b.nav.go('camp'); await b.rest();
  const first = b.lying[0]!;
  first.ask('tree'); await b.rest();
  expect(b.nav.at).toBe('camp');
  expect(b.failures).toHaveLength(1);
  expect(b.lying[0]).not.toBe(first);
  b.lying[0]!.ask('contracts'); await b.rest();
  expect(b.nav.at).toBe('contracts');
});
