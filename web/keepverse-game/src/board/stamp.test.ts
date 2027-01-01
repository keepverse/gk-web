import { Group, Matrix4, MeshBasicMaterial, PlaneGeometry } from 'three';
import { expect, test } from 'vitest';
import { Stamp } from './stamp.ts';

test('a mark makes room for as many copies as are asked for, in the place it stands in', () => {
  const scene = new Group(), stamp = new Stamp(new PlaneGeometry(), new MeshBasicMaterial(), 3, 4), many = Array.from({ length: 900 }, (_, i) => new Matrix4().makeTranslation(i, 0, 0));
  scene.add(stamp.mesh);
  stamp.set(many.slice(0, 3), ['#f00', '#0f0', '#00f']);
  const { material } = stamp;
  stamp.set(many);
  expect(scene.children).toEqual([stamp.mesh]);
  expect([stamp.mesh.count, stamp.mesh.renderOrder, stamp.material === material]).toEqual([900, 3, true]);
  const last = new Matrix4();
  stamp.mesh.getMatrixAt(899, last);
  expect(last.elements[12]).toBe(899);
  stamp.set([]);
  expect(stamp.mesh.visible).toBe(false);
});
