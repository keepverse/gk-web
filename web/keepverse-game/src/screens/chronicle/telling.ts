import type { Say } from '#kit';
import type { ChronicleView, Happened } from '#port';

/** One time out on the land, or the days between two of them in camp. */
export interface Chapter { out: boolean; from: number; to: number; facts: Happened[] }

/** The chronicle cut where the player left the camp and came back to it. Going itself is the heading, so it is no line of its own. */
export function chapters({ facts }: ChronicleView): Chapter[] {
  const all: Chapter[] = [];
  const open = (out: boolean, day: number) => { all.push({ out, from: day, to: day, facts: [] }); return all.at(-1)!; };
  for (const f of facts) {
    let now = all.at(-1);
    if (f.kind === 'went') {
      if (now) now.to = Math.max(now.to, f.day);
      open(f.words.way === 'out', f.day);
      continue;
    }
    now ??= open(false, f.day);
    // Who stays in sight is seen anew every day; once an outing is enough, unless something has become of them.
    if (f.kind === 'saw' && now.facts.some(x => x.kind === 'saw' && x.who[1] === f.who[1] && x.words.trait === f.words.trait)) continue;
    now.facts.push(f); now.to = Math.max(now.to, f.day);
  }
  // A step out of the camp and back in with nothing told of it is no outing, and two stretches in camp are one.
  return all.filter(c => c.facts.length).reduce<Chapter[]>((kept, c) => { const last = kept.at(-1); if (last && !last.out && !c.out) { last.facts.push(...c.facts); last.to = c.to; } else kept.push(c); return kept; }, []);
}

/** What the lines are about, for the little picture beside them. */
export type About = { kind: 'species' | 'good' | 'item' | 'ground' | 'mark'; id: string };
export interface Line { text: string; more: string; why: string | null; about: About; great: boolean }

const marks: Record<string, 'chronicle.first' | 'chronicle.longest' | 'chronicle.narrowest' | 'chronicle.largest' | undefined> = { first: 'chronicle.first', longest: 'chronicle.longest', narrowest: 'chronicle.narrowest', largest: 'chronicle.largest' };

/** A fact in words. What this page does not know stays untold, so a system that adds facts breaks nothing here. */
export function tell(f: Happened, { facts, names }: ChronicleView, say: Say): Line | null {
  const called = (id: string | undefined) => (id ? names[id] ?? id : ''), n = f.numbers, w = f.words, what = called(w.what);
  const line = (text: string, about: About, more: readonly (string | null)[] = []): Line => {
    const why = f.notable.map(x => marks[x]).filter(x => x !== undefined), best = why.find(x => x !== 'chronicle.first') ?? (f.kind === 'fight' || f.kind === 'made' ? why[0] : undefined);
    return { text, more: more.filter(Boolean).join(', '), why: best ? say(best) : null, about, great: f.kind === 'fight' || f.kind === 'made' || f.kind === 'joined' };
  };
  const mark = (id: string): About => ({ kind: 'mark', id }), species = (id: string | undefined): About => ({ kind: 'species', id: id ?? '' });
  switch (f.kind) {
    case 'saw': return line(w.trait ? say('chronicle.sawLed', { n: n.bodies!, what, trait: called(w.trait) }) : say('chronicle.saw', { n: n.bodies!, what }), species(w.what));
    case 'met': return w.did === 'fled' || w.did === 'attacked' || w.did === 'cornered' || w.did === 'held' || w.did === 'shook' ? line(say(`chronicle.${w.did}`, { n: n.bodies!, what }), species(w.what)) : null;
    case 'eaten': return line(say('chronicle.eaten', { n: n.bodies!, what, by: called(w.by) }), species(w.by));
    case 'joined': return line(say('chronicle.joined', { n: n.bodies!, what }), species(w.what));
    case 'did': return line(say('chronicle.did', { deed: called(w.deed), ground: called(w.ground) }), { kind: 'ground', id: w.ground ?? '' });
    case 'took': return line(say('chronicle.took', { n: n.count!, good: called(w.good), thing: called(w.thing) }), { kind: 'good', id: w.good ?? '' });
    case 'spoils': return line(say('chronicle.spoils', { n: n.count!, good: called(w.good), what }), { kind: 'good', id: w.good ?? '' });
    case 'made': return line(say('chronicle.made', { made: called(w.made) }), { kind: 'item', id: w.made ?? '' });
    case 'fortune': return line(say('chronicle.fortune', { what, thing: called(w.thing), trait: called(w.trait) }), species(w.what));
    case 'quest': return w.result === 'given' || w.result === 'kept' || w.result === 'broken' ? line(say(`chronicle.${w.result}`, { quest: called(w.quest), n: n.count ?? 0, of: called(w.of) }), mark(w.result)) : null;
    case 'omen': return w.what === 'foretold' || w.what === 'came' || w.what === 'averted' ? line(say(`chronicle.${w.what}`, { rule: called(f.who[0]), n: n.days ?? 0 }), mark(w.what)) : null;
    case 'heard': { const of = facts.find(x => x.key === f.because), told = of && tell(of, { facts, names }, say); return told ? line(say('chronicle.heard', { fact: told.text, n: n.ago ?? 0 }), told.about) : null; }
    case 'fight': return line(say(w.result === 'won' ? 'chronicle.won' : 'chronicle.lost', { foe: called(w.foe), fell: n.fell! }), species(w.foe), [w.captain ? say('chronicle.captain', { name: w.captain }) : null, n.escaped ? say('chronicle.escaped', { n: n.escaped }) : null,
      n.lost ? say('chronicle.fallen', { n: n.lost }) : null, n.dodged ? say('chronicle.dodged', { n: n.dodged }) : null, n.walled ? say('chronicle.walled', { n: n.walled }) : null]);
    default: return null;
  }
}
