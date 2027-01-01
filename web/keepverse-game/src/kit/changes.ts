import type { ChangeView } from '#port';

/** One change with its subject taken off: "Cinder Sweep cooldown" belongs to Cinder Sweep and says "cooldown". */
export interface ChangeLine extends ChangeView { label: string }
/** Changes about one thing. `skill` is set when it is a skill; `words` when a rule is gained or lost, not a number. */
export interface ChangeGroup<S> { title: string; skill: S | null; words: boolean; lines: ChangeLine[] }

const numberIn = (text: string) => { const m = /-?\d+(\.\d+)?/.exec(text.replace('\u2212', '-')); return m ? Number(m[0]) : null; };
/** How much a player will notice a change, 0 to 1: something new or gone is 1, a number counts by its share. Only for what is shown first. */
export function loudness(c: ChangeView): number {
  const a = numberIn(c.before), b = numberIn(c.after);
  return a === null || b === null ? (c.better === null ? 0.9 : 1) : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-9);
}

const long = (c: ChangeView) => Math.max(c.before.length, c.after.length) > 26;

/** Sorts a flat list of changes by what they are about, the loudest first. */
export function groupChanges<S extends { name: string }>(changes: readonly ChangeView[], skills: readonly S[]): ChangeGroup<S>[] {
  const groups = new Map<string, ChangeGroup<S>>();
  const into = (key: string, title: string, skill: S | null, words: boolean, line: ChangeLine) => { const g = groups.get(key); if (g) g.lines.push(line); else groups.set(key, { title, skill, words, lines: [line] }); };
  const named = [...skills].sort((a, b) => b.name.length - a.name.length);
  for (const c of changes) {
    const skill = named.find(s => c.name === s.name || c.name.startsWith(`${s.name} `)), colon = c.name.indexOf(': ');
    if (long(c)) into(`words ${c.name}`, c.name, null, true, { ...c, label: '' });
    else if (skill) into(`skill ${skill.name}`, skill.name, skill, false, { ...c, label: c.name.slice(skill.name.length + 1) });
    else if (colon > 0) into(`of ${c.name.slice(0, colon)}`, c.name.slice(0, colon), null, false, { ...c, label: c.name.slice(colon + 2) });
    else into('', '', null, false, { ...c, label: c.name });
  }
  const loud = (g: ChangeGroup<S>) => Math.max(...g.lines.map(loudness));
  for (const g of groups.values()) g.lines.sort((a, b) => loudness(b) - loudness(a));
  return [...groups.values()].sort((a, b) => loud(b) - loud(a));
}
