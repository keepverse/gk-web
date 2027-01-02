import { expect, test } from 'vitest';
import { armed, dressed, dressedParts, figureOf, hasPicture, heldOf, homeOf, lookOf, packPlace, peddlerPicture, plainInks, rungArtOf } from '#art';
import { fixtureClient } from '#fixture';
import { PARTS } from '#stage';

// Not everybody the game knows may be begun as, so the creation page alone does not name them all.
const everybody = async () => {
  const client = fixtureClient(), [creation, contracts, camp, battle] = await Promise.all([client.read('creation'), client.read('contracts'), client.read('camp'), client.read('battle')]);
  return { creation, kinds: [...new Set([...creation.species.map(s => s.id), ...creation.stacks.map(s => s.kind), ...contracts.flatMap(c => c.foes.map(f => f.kind)), ...camp.troops.map(t => t.kind), ...battle.actors.map(a => a.kind)])] };
};

test('everyone the recorded game names has a figure of its own, and nobody else gets one', async () => {
  const { creation, kinds } = await everybody();
  for (const kind of kinds) for (const weapon of [undefined, ...creation.weapons.map(w => w.base)]) expect(figureOf(weapon ? armed(kind, weapon) : kind).poses.rest).toBeDefined();
  expect(new Set(kinds.map(k => figureOf(k).draw)).size).toBe(kinds.length);
  expect(new Set(kinds.map(homeOf)).size).toBe(kinds.length);
  for (const kind of ['species.nobody', 'unit.spearman', '', 'species.nobody+base.hook-axe']) expect(() => figureOf(kind)).toThrow('no figure');
});

test('a hero can be made of every people with every stack, with a weapon or none', async () => {
  const client = fixtureClient(), { species, stacks, weapons, attributes } = await client.read('creation'), scores = Object.fromEntries(attributes.map(a => [a.id, a.score]));
  for (const s of species) for (const k of stacks) for (const weapon of [null, ...weapons.map(w => w.base)]) {
    const numbers = await client.preview('hero.create', { name: '', species: s.id, stack: k.kind, weapon, attributes: scores });
    expect(numbers.filter(n => n.of === k.kind).length).toBeGreaterThan(3);
    expect(Number(numbers.find(n => n.id === 'troop/bodies')!.value)).toBe(s.bodies[k.kind]);
    for (const n of numbers) expect(Number.isFinite(Number(n.value))).toBe(true);
  }
});

test('everyone holds what it was given, in all it may wear, and a body of a stack keeps what it was born with', async () => {
  const { kinds } = await everybody(), weapons = ['base.hook-axe', 'unique.glass-anvil', 'base.long-bow', 'unique.the-long-quarrel', 'base.ember-staff'];
  const thing = (id: string | null) => id && { base: id, fabled: id };
  for (const id of kinds) {
    expect(new Set([...weapons.map(w => figureOf(armed(id, w)).draw(plainInks)), figureOf(armed(id)).draw(plainInks)]).size).toBe(6);
    // Who has no arm holds it with the head.
    const arms = dressedParts(id, { Weapon: null, Armour: null, Charm: null } as never).some(p => p.name === 'arm');
    for (const w of [null, ...weapons]) for (const a of [null, 'base.coat', 'base.plate', 'unique.widows-kettle']) for (const c of [null, 'base.drum', 'base.lens', 'unique.the-empty-banner']) {
      const parts = dressedParts(id, { Weapon: thing(w), Armour: thing(a), Charm: thing(c) } as never), names = parts.map(p => p.name), way = w && heldOf(w)!.way;
      expect(new Set(names).size).toBe(names.length);
      expect(names.length).toBeLessThanOrEqual(PARTS);
      expect(names).toEqual(expect.arrayContaining(['body', ...(!arms ? ['head'] : way === 'bow' ? ['bow', 'draw'] : way ? ['arm'] : []), ...(c ? ['charm'] : [])]));
      for (const p of parts) expect(p.picture).not.toMatch(/NaN|undefined/);
    }
  }
}, 30_000);

test('the recorded board has captains, and each is drawn in its own colours with what it will hit you with', async () => {
  const board = await fixtureClient().read('contracts'), captains = board.flatMap(c => c.foes.filter(f => f.elite).map(f => ({ ...f, item: c.promised })));
  // One of them wears what is promised; the others came as they are.
  for (const c of board) expect(c.foes.filter(f => f.facts.some(x => x.kind === 'carries')).length).toBe(1);
  for (const { kind, item, facts } of captains) {
    expect(facts.map(f => f.kind)).toEqual(expect.arrayContaining(['trait', 'scores']));
    const foe = dressed(kind, { [item.slot]: item }, 'enemy');
    // A plain coat is the cloth most bodies have on anyway: only its picture on the notice tells of it.
    if (item.base !== 'base.coat' || item.fabled) expect(foe).not.toBe(dressed(kind, {}, 'enemy'));
    expect(foe).not.toBe(dressed(kind, { [item.slot]: item }));
    expect(foe).not.toContain(plainInks.cloth);
  }
});

test('every good, every piece of gear and everybody who comes to barter has a picture of its own', async () => {
  const client = fixtureClient(), [burden, market] = await Promise.all([client.read('burden'), client.read('market')]);
  for (const g of burden.goods) expect(hasPicture(g.id), g.id).toBe(true);
  for (const { base } of [...burden.gear.map(g => g.item!), ...market.gear.map(g => g.item), ...market.spare.map(s => s.item)]) expect(lookOf({ base })).toBe(base);
  const names = ['Hob Cartwright', 'Maren Saltfoot', 'Dorrin Half-ear', 'Widow Pash', 'Jory Lantern', 'Nan Brindle', 'Tobin Crate', 'Sela Longroad'];
  expect(names).toContain(market.peddler.name);
  expect(new Set(names.map(peddlerPicture)).size).toBe(names.length);
  for (const b of burden.line) expect(packPlace(b.kind).every(Number.isFinite)).toBe(true);
});

test('every rung at the altar has a light of its own, and the rarer the more rays', async () => {
  const ranks = (await fixtureClient().read('altar')).rungs.map(r => rungArtOf(r.id).rank);
  expect(ranks).toEqual([...new Set(ranks)].sort((a, b) => b - a));
});
