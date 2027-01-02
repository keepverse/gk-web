import type { BattleView } from '#port';
import { expect, test } from 'vitest';
import { Guide } from './guide.ts';

const view = (move: number, prey: boolean, spoils: readonly object[] = [], piles: readonly object[] = []) => ({
  actors: [{ id: 'hero', side: 'warband', rank: 'hero', at: { q: 0, r: 0 }, hp: { now: 9, max: 9 } }, { id: 'foe', side: 'enemy', rank: 'troop', at: { q: 1, r: 0 }, hp: { now: 9, max: 9 } }],
  intents: [{ actor: 'foe', path: [{ q: 0, r: 1 }], target: 'hero', skill: null, amount: 1, sure: true, spoils }],
  marks: [], piles,
  choices: { actor: 'hero', move: Array.from({ length: move }, (_, q) => ({ q, r: 2 })), skills: [{ id: 's', ready: true, targets: prey ? [{ q: 1, r: 0 }] : [] }], canHold: true },
}) as unknown as BattleView;
const storage = () => { const kept = new Map<string, string>(); return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }; };

test('a hint stays for the choice it helps with and never comes back, not even after a reload', () => {
  const memory = storage(), guide = new Guide(memory);
  expect(guide.advise(view(3, false), null)?.text).toBe('battle.hint.move');
  expect(guide.advise(view(3, false), null)?.text).toBe('battle.hint.move');
  // The page is opened again before anything was done.
  expect(new Guide(memory).advise(view(3, false), null)?.text).not.toBe('battle.hint.move');
  guide.did();
  const said = new Set<string>();
  for (let n = 0; n < 9; n++) { const a = new Guide(memory).advise(view(n % 2, n % 3 === 0), null); if (a) { expect(said.has(a.text)).toBe(false); said.add(a.text); } }
  expect(new Guide(memory).advise(view(3, true), null)).toBeNull();
  // Somebody goes for a pack for the first time; but not before one lies there.
  const theft = [{ owner: 'hero', at: { q: 0, r: 1 }, left: 25 }], pile = { owner: 'hero', at: { q: 0, r: 1 }, left: 100 };
  for (const piles of [[], [{ ...pile, owner: 'troop' }], [{ ...pile, left: 0 }]]) expect(new Guide(memory).advise(view(3, true, theft, piles), null)).toBeNull();
  expect(new Guide(memory).advise(view(3, true, theft, [pile]), null)).toEqual({ text: 'battle.hint.pack', beside: 'foe' });
});
