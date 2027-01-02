import { fixtureClient } from '#fixture';
import { speaker } from '#kit';
import { expect, test } from 'vitest';
import { chapters, tell } from './telling.ts';

const view = await fixtureClient().read('chronicle'), say = speaker('en');

test('every recorded fact finds its words, and no id is left in them', () => {
  const told = view.facts.filter(f => f.kind !== 'went').map(f => [f.kind, tell(f, view, say)?.text] as const);
  for (const [kind, text] of told) expect(text, kind).toMatch(/^[^{}]+$/);
  expect(told.filter(([, text]) => /(species|ground|good|thing|trait|rule|deed|base)\./.test(text!))).toEqual([]);
});
test('a fact nobody here has heard of is left out', () => expect(tell({ ...view.facts[0]!, kind: 'sang' }, view, say)).toBeNull());
test('the days are cut where the player went out and came home, and nothing is lost', () => {
  const all = chapters(view);
  expect(all.flatMap(c => c.facts).filter(f => f.kind !== 'saw')).toHaveLength(view.facts.filter(f => f.kind !== 'went' && f.kind !== 'saw').length);
  for (const [i, c] of all.entries()) { expect(c.facts.length).toBeGreaterThan(0); if (i) expect(c.out || all[i - 1]!.out).toBe(true); }
});
