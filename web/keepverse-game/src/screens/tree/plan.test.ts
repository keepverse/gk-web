import { expect, test } from 'vitest';
import type { AttributeView, TreeView } from '#port';
import { needsOf, needsOfAll, Paths } from './plan.ts';

const attributes: AttributeView[] = [{ id: 'might', name: 'Might', score: 4, gives: '' }, { id: 'vigour', name: 'Vigour', score: 3, gives: '' }];
const node = (id: string, x: number, y: number, state: 'owned' | 'open' | 'closed', ...needs: [string, number][]) => ({ id, name: id, text: '', x, y, state, needs: '', missing: needs.map(([score, minimum]) => ({ score, minimum, met: (attributes.find(a => a.id === score)?.score ?? 0) >= minimum })), arm: null });
const view: TreeView = {
  points: 0, most: 9,
  nodes: [node('you', 0, 0, 'owned'), node('m1', 0, -100, 'open'), node('m2', 0, -200, 'closed', ['might', 4]), node('v1', 95, -31, 'open'), node('v2', 190, -62, 'closed', ['vigour', 4]), node('bridge', 135, -186, 'closed', ['might', 3], ['vigour', 3])],
  links: [['you', 'm1'], ['m1', 'm2'], ['you', 'v1'], ['v1', 'v2'], ['v2', 'bridge'], ['m2', 'bridge']],
};

test('needs stand beside what the hero has', () => {
  expect(needsOf(view.nodes[5]!, attributes).map(n => [n.id, n.have, n.need])).toEqual([['might', 4, 3], ['vigour', 3, 3]]);
});
test('the way to a far node is the shortest, and of two equal ones the one the hero can nearly walk', () => {
  const paths = new Paths(view, attributes);
  expect(paths.way('bridge')).toEqual(['m1', 'm2', 'bridge']);
  expect(paths.way('you')).toEqual([]);
  expect(paths.plan(['bridge', 'v2'])).toEqual(['m1', 'm2', 'bridge', 'v2']);
  expect(needsOfAll(['m2', 'bridge'].map(id => paths.nodes.get(id)!), attributes).map(n => n.need)).toEqual([4, 3]);
});
test('arrow keys follow branches', () => {
  const paths = new Paths(view, attributes);
  expect(paths.step('you', 0, -1)).toBe('m1');
  expect(paths.step('you', 1, 0)).toBe('v1');
  expect(paths.step('m1', 1, 0)).toBe('v1');
});
