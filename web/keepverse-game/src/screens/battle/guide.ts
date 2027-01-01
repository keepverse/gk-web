import { standing } from '#board';
import type { Text } from '#kit';
import type { BattleCommand, BattlePreview, BattleView } from '#port';

type Lesson = 'charge' | 'move' | 'aim' | 'push' | 'plan' | 'end' | 'troop';
export interface Advice { text: Text; /** An actor, or `end` for the button. */ beside: string }

/** A few words at the moment they help, each until it is understood once. What was learnt is remembered. */
export class Guide {
  readonly #key = 'keepverse.taught';
  readonly #known: Set<string>;
  #last: Lesson | null = null;

  constructor(quiet = false) { this.#known = new Set(quiet ? ['charge', 'move', 'aim', 'push', 'plan', 'end', 'troop'] : []); try { for (const k of (localStorage.getItem(this.#key) ?? '').split(',')) this.#known.add(k); } catch { /* No storage: lessons come back next time. */ } }

  advise(view: BattleView, preview: BattlePreview | null): Advice | null {
    const c = view.choices, me = view.actors.find(a => a.id === c?.actor);
    if (!c || !me) return null;
    const enemy = (at: { q: number; r: number }) => view.actors.find(a => a.side === 'enemy' && standing(a) && a.at.q === at.q && a.at.r === at.r);
    const prey = c.skills.filter(s => s.ready).flatMap(s => s.targets).map(enemy).find(Boolean), thrown = preview?.outcomes.find(o => o.to && view.actors.find(a => a.id === o.actor)?.side === 'enemy'), plan = view.intents.find(i => i.path.length && i.target);
    const run = view.marks.find(m => m.from && m.hexes.some(h => h.q === me.at.q && h.r === me.at.r));
    const lessons: [Lesson, boolean, string | undefined][] = [
      // Who stands in the way of a charge hears of nothing else.
      ['charge', !!run, me.id],
      ['push', !!thrown, thrown?.actor], ['aim', !!prey, prey?.id], ['move', !prey && c.move.length > 0, me.id], ['troop', me.rank === 'troop', me.id], ['plan', this.#known.has('move') && !!plan, plan?.actor],
      ['end', !prey && !c.move.length, 'end'],
    ];
    const found = lessons.find(([lesson, fits]) => fits && !this.#known.has(lesson));
    this.#last = found?.[0] ?? null;
    return found?.[2] ? { text: `battle.hint.${found[0]}`, beside: found[2] } : null;
  }

  /** The player did something: whatever it shows they know is not said again. */
  did(command: BattleCommand): void {
    const shown: Lesson[] = command.do === 'move' ? ['move'] : command.do === 'skill' ? ['aim'] : command.do === 'end' ? ['end'] : [];
    for (const k of [...shown, ...(this.#last && ['charge', 'push', 'plan', 'troop'].includes(this.#last) ? [this.#last] : [])]) this.#known.add(k);
    try { localStorage.setItem(this.#key, [...this.#known].filter(Boolean).join(',')); } catch { /* See above. */ }
  }
}
