import { expect, test } from 'vitest';
import { borneBy, packOn } from '#band';
import { speaker } from '#kit';
import type { ActorView, BattleView, Fact } from '#port';
import { noMarks } from '#board';
import { burdened, differences, pileWords } from './gate.ts';
import { marksOf } from './reading.ts';

const fact = (name: string, value: string, kind: string | null = null): Fact => ({ name, value, kind });
const ore = fact('Ore', '9', 'good.ore'), salt = fact('Salt', '30', 'good.salt'), laden = fact('Laden', 'Its pack is heavy.', 'burden.laden');
const actor = (id: string, more: Partial<ActorView>) => ({ id, side: 'warband', name: id, kind: 'species.lancer', weapon: null, worn: null, rank: 'troop', at: { q: 0, r: 0 }, hp: { now: 9, max: 9 }, facts: [], carries: false, down: false, ...more }) as unknown as ActorView;

test('only those ask on the way in whom a pack costs something, or who have put it down', () => {
  const view = { actors: [actor('light', { carries: true, facts: [ore] }), actor('heavy', { carries: true, facts: [laden, ore] }), actor('free', { down: true }), actor('bare', {}), actor('foe', { side: 'enemy', carries: true, facts: [laden, ore] }), actor('dead', { carries: true, facts: [laden], hp: { now: 0, max: 9 } })] } as unknown as BattleView;
  expect(burdened(view).map(a => a.id)).toEqual(['heavy', 'free']);
});

test('what one gains is read from the facts: numbers that changed, and nothing else', () => {
  const lines = differences([fact('Speed', '8'), fact('Strike', '260.2 at range 4'), fact('Move', '3'), fact('Special', 'Flies.'), laden], [fact('Speed', '12'), fact('Strike', '289.1 at range 4'), fact('Move', '3'), fact('Special', 'Flies.')]);
  expect(lines.map(l => [l.label, l.before, l.after, l.better])).toEqual([['Speed', '8', '12', true], ['Strike', '260.2', '289.1', true]]);
});

test('a pack is drawn with what there is most of first, by the level it makes, and not when it is down', () => {
  expect(borneBy([fact('Armour', '2'), laden, ore, salt, fact('Spare gear', '4', 'gear')])).toMatchObject({ goods: [{ id: 'good.salt', n: 30 }, { id: 'good.ore', n: 9 }, { id: 'gear', n: 4 }], level: laden, size: 1 });
  expect(packOn({ id: 'a', carries: true, facts: [ore] })).not.toBe(packOn({ id: 'a', carries: true, facts: [laden, ore] }));
  expect(packOn({ id: 'a', carries: false, facts: [ore] })).toBeNull();
  // What one took is seen on the back of whoever has it, and on no other.
  const taken = [{ by: 'thief', holds: [salt] }];
  expect(packOn({ id: 'thief', carries: false, facts: [] }, taken)).not.toBeNull();
  expect(packOn({ id: 'a', carries: false, facts: [] }, taken)).toBeNull();
});

test('pointing at a pack tells what is in it and draws the way of whoever goes for it', () => {
  const at = { q: 2, r: 0 }, plan = (id: string, takes: object[]) => ({ actor: id, path: [{ q: 1, r: 1 }, at], target: null, skill: null, amount: 0, sure: true, leaves: false, quick: null, harms: [], takes, off: null });
  const view = { actors: [actor('hero', { rank: 'hero' }), actor('Boars', { side: 'enemy', at: { q: 1, r: 2 } }), actor('Bowmen', { side: 'enemy', at: { q: 3, r: 2 } })], choices: { actor: 'hero', move: [], skills: [] }, marks: [], piles: [{ at, owner: 'hero', side: 'warband', holds: [salt], by: null, off: null }], intents: [plan('Boars', [{ owner: 'hero', at }]), plan('Bowmen', [])] } as unknown as BattleView;
  const marks = marksOf(view, null, at, null, null);
  expect(marks.plans.map(p => p.actor)).toEqual(['Boars']);
  expect(marksOf(view, null, { q: 0, r: 2 }, null, null).plans).toEqual(noMarks.plans);
  // Who goes over the rim has a line that leads beyond it, also from the very rim.
  const off = marksOf({ ...view, intents: [{ ...view.intents[1]!, path: [], leaves: true, off: 1 }] }, null, { q: 3, r: 2 }, null, null).plans[0]!;
  expect(off.path).toEqual([{ q: 3, r: 2 }]); expect(Math.hypot(off.target!.q - 3, off.target!.r - 2)).toBe(1); expect(off.target!.q + off.target!.r).toBeGreaterThan(5);
  const [words] = pileWords(view, at, speaker('en'));
  expect(words!.text).toContain('30 Salt'); expect(words!.text).toContain('Boars');
  // Once somebody has it, it is told when that one is gone with it.
  const [borne] = pileWords({ ...view, piles: [{ ...view.piles[0]!, by: 'Bowmen', off: 2 }] }, at, speaker('en'));
  expect(borne!.text).toContain('Bowmen'); expect(borne!.text).toContain('2 turns');
});
