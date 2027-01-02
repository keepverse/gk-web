import { expect, test } from 'vitest';
import type { GraveView, LegionView, StackView, WoundsView } from '#port';
import { deedsOf, meet, mourn, relicsHome, toMeet, toMourn, troubleOf, type Bond } from './bond.ts';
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

test('what somebody did is told the newest first, and who will not march is told before who is hurt', () => {
  const tell = ((key: string, v?: Record<string, unknown>) => [key, v?.name, v?.n].filter(Boolean).join(' ')) as never;
  const deeds = deedsOf({ who: 'a', name: 'A', fights: 3, won: 2, felled: 4, fell: 1, memories: [{ kind: 'captain', name: 'Ivo', of: 'species.x', where: 'One', contract: 2 }, { kind: 'fell', name: null, of: null, where: 'Two', contract: 5 }] }, tell);
  expect(deeds.map(d => d.text)).toEqual(['bond.fought 3 bond.felled', 'bond.fellAlone', 'bond.captain Ivo']);
  expect(deedsOf(undefined, tell).map(d => d.text)).toEqual(['bond.noFights']);
  const wound = (who: string) => ({ who, name: who, tier: 3, tiers: 3, word: { name: 'Near death', text: '' }, health: 50, until: 6, left: 3, deadly: true, price: 1, falls: null }), pact = (who: string, bound: boolean, refuses: boolean) => ({ who, bound, refuses }) as never;
  const bond: Bond = { wounds: { hurt: ['a', 'b', 'c'].map(wound), graves: [], new: [], over: null, falls: '', below: 0, low: '' }, pacts: { places: { now: 2, max: 6 }, price: 1, won: 1, lost: 1, ranks: [], dead: [], people: [pact('a', true, false), pact('b', true, true), pact('c', false, false)] }, renown: [] };
  expect(['a', 'b', 'c', 'd'].map(id => troubleOf(bond, id, tell))).toEqual([{ text: 'Near death', stays: false }, { text: 'bond.refuses', stays: true }, { text: 'bond.free', stays: true }, null]);
});

test('who died is mourned once, and somebody of another tale with the same id again', () => {
  const grave = (id: string, where: string): GraveView => ({ id, kind: 'species.x', name: id, level: 1, contract: 1, where, by: null, traits: [], worn: null, left: [] }), wounds = (...graves: GraveView[]) => ({ hurt: [], graves, new: graves.map(g => g.id), over: null, falls: '', below: 0, low: '' }), one = grave('p', 'Here');
  expect(toMourn(wounds(one)).map(g => g.id)).toEqual(['p']);
  mourn([one]);
  expect(toMourn(wounds(one))).toEqual([]);
  expect(toMourn(wounds(grave('p', 'There'))).length).toBe(1);
  expect(toMourn({ ...wounds(grave('q', 'Here')), new: [] })).toEqual([]);
});

test('lets a captive stand before the hero once', () => {
  const one = { name: 'Hask', kind: 'species.seraph', chance: 26, who: 'person-9' }, other = { ...one, who: null }, last = (...all: (typeof one | typeof other)[]) => ({ here: [], last: all, likelier: 0, perStatus: 0 });
  expect(toMeet(last(one, other))).toEqual([one, other]);
  meet([one]);
  expect(toMeet(last(one, other))).toEqual([other]);
});

test('what a dead one wore is told when it comes home, and only then', () => {
  const grave = (where: 'home' | 'field' | 'captain') => ({ name: 'Vigdis', left: [{ item: { id: 'drum', name: 'Drum' }, where, by: null, offer: null }] }), at = (where: 'home' | 'field' | 'captain') => ({ graves: [grave(where)] }) as unknown as WoundsView;
  expect(relicsHome(at('field'), at('home')).map(r => [r.who, r.item.name])).toEqual([['Vigdis', 'Drum']]);
  for (const [before, after] of [['home', 'home'], ['field', 'captain'], ['field', 'field']] as const) expect(relicsHome(at(before), at(after))).toEqual([]);
  // Whoever dies in the very fight that is won did not lose it to anybody.
  expect(relicsHome({ graves: [] } as unknown as WoundsView, at('home'))).toEqual([]);
});
