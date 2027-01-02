import { standing } from '#board';
import type { Text } from '#kit';
import type { BattlePreview, BattleView } from '#port';

type Lesson = 'charge' | 'pack' | 'move' | 'aim' | 'push' | 'plan' | 'end' | 'troop';
export interface Advice { text: Text; /** An actor, or `end` for the button. */ beside: string }
type Memory = Pick<Storage, 'getItem' | 'setItem'>;
const KEY = 'keepverse.taught';

/** A few words at the moment they help, each for one choice only. What was shown once is not shown again in this browser,
 *  whatever the player did next and whenever the page is opened again. */
export class Guide {
  readonly #known = new Set<string>();
  readonly #memory: Memory | null;
  /** What is being said now; it stays until the player has done something. */
  #now: Lesson | null = null;

  constructor(memory: Memory | null = browser()) {
    this.#memory = memory;
    try { for (const k of (memory?.getItem(KEY) ?? '').split(',')) if (k) this.#known.add(k); } catch { /* No storage: each is said once in every fight. */ }
  }

  advise(view: BattleView, preview: BattlePreview | null): Advice | null {
    const c = view.choices, me = view.actors.find(a => a.id === c?.actor);
    if (!c || !me) return null;
    const enemy = (at: { q: number; r: number }) => view.actors.find(a => a.side === 'enemy' && standing(a) && a.at.q === at.q && a.at.r === at.r);
    const prey = c.skills.filter(s => s.ready).flatMap(s => s.targets).map(enemy).find(Boolean), thrown = preview?.outcomes.find(o => o.to && view.actors.find(a => a.id === o.actor)?.side === 'enemy'), plan = view.intents.find(i => i.path.length && i.target), lies = (owner: string) => view.piles.some(p => p.owner === owner && p.left > 0), thief = view.intents.find(i => i.spoils.some(s => lies(s.owner)));
    const run = view.marks.some(m => m.from && m.hexes.some(h => h.q === me.at.q && h.r === me.at.r));
    // Who stands in the way of a charge hears of nothing else.
    const fits: Record<Lesson, string | null | undefined> = {
      charge: run ? me.id : null, pack: thief?.actor, push: thrown?.actor, aim: prey?.id, move: !prey && c.move.length ? me.id : null, troop: me.rank === 'troop' ? me.id : null, plan: this.#known.has('move') ? plan?.actor : null, end: !prey && !c.move.length ? 'end' : null,
    };
    if (!this.#now || !fits[this.#now]) {
      const next = (Object.keys(fits) as Lesson[]).find(k => fits[k] && !this.#known.has(k));
      if (!next) return null;
      this.#now = next;
      this.#known.add(next);
      try { this.#memory?.setItem(KEY, [...this.#known].join(',')); } catch { /* See above. */ }
    }
    return { text: `battle.hint.${this.#now}`, beside: fits[this.#now]! };
  }

  /** The player did something: what was being said has been read. */
  did(): void { this.#now = null; }
}

function browser(): Memory | null { try { return localStorage; } catch { return null; } }
