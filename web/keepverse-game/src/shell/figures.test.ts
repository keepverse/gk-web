import { expect, test } from 'vitest';
import { armed, dressedParts, figureOf, heldOf, homeOf, plainInks } from '#art';
import { fixtureClient } from '#fixture';
import { PARTS } from '#stage';

test('everyone the recorded game names has a figure of its own, and nobody else gets one', async () => {
  const client = fixtureClient(), [creation, contracts, camp, battle] = await Promise.all([client.read('creation'), client.read('contracts'), client.read('camp'), client.read('battle')]);
  const kinds = new Set([...creation.species.map(s => s.id), ...creation.stacks.map(s => s.kind), ...contracts.flatMap(c => c.foes.map(f => f.kind)), camp.troop.kind, ...battle.actors.map(a => a.kind)]);
  expect(kinds.size).toBe(11);
  for (const kind of kinds) for (const weapon of [undefined, ...creation.weapons.map(w => w.base)]) expect(figureOf(weapon ? armed(kind, weapon) : kind).poses.rest).toBeDefined();
  expect(new Set(creation.species.map(s => figureOf(s.id).draw)).size).toBe(11);
  expect(new Set(creation.species.map(s => homeOf(s.id))).size).toBe(11);
  for (const kind of ['species.nobody', 'unit.spearman', '', 'species.nobody+base.hook-axe']) expect(() => figureOf(kind)).toThrow('no figure');
});

test('a hero can be made of every people with every stack', async () => {
  const client = fixtureClient(), { species, stacks, weapons, attributes } = await client.read('creation'), scores = Object.fromEntries(attributes.map(a => [a.id, a.score]));
  for (const s of species) for (const k of stacks) {
    const numbers = await client.preview('hero.create', { name: '', species: s.id, stack: k.kind, weapon: weapons[0]!.base, attributes: scores });
    expect(numbers.filter(n => n.of === k.kind).length).toBeGreaterThan(3);
    for (const n of numbers) expect(Number.isFinite(Number(n.value))).toBe(true);
  }
});

test('everyone holds what it was given, in all it may wear, and a body of a stack keeps what it was born with', async () => {
  const { species } = await fixtureClient().read('creation'), weapons = ['base.hook-axe', 'unique.glass-anvil', 'base.long-bow', 'unique.the-long-quarrel', 'base.ember-staff'];
  const thing = (id: string | null) => id && { base: id, fabled: id };
  for (const { id } of species) {
    expect(new Set([...weapons.map(w => figureOf(armed(id, w)).draw(plainInks)), figureOf(armed(id)).draw(plainInks)]).size).toBe(6);
    for (const w of [null, ...weapons]) for (const a of [null, 'base.coat', 'base.plate', 'unique.widows-kettle']) for (const c of [null, 'base.drum', 'base.lens', 'unique.the-empty-banner']) {
      const parts = dressedParts(id, { Weapon: thing(w), Armour: thing(a), Charm: thing(c) } as never), names = parts.map(p => p.name), way = w && heldOf(w)!.way;
      expect(new Set(names).size).toBe(names.length);
      expect(names.length).toBeLessThanOrEqual(PARTS);
      expect(names).toEqual(expect.arrayContaining(['body', ...(way === 'bow' ? ['bow', 'draw'] : way ? ['arm'] : []), ...(c ? ['charm'] : [])]));
      for (const p of parts) expect(p.picture).not.toMatch(/NaN|undefined/);
    }
  }
});
