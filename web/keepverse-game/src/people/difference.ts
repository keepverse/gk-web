import type { ChangeLine, Say } from '#kit';
import type { LegionView, StackView } from '#port';

/** What is different about one stack between two looks at a legion. Only what differs is set. */
export interface Shift { stack: StackView; fresh: boolean; gone: boolean; bodies?: readonly [number, number]; control?: readonly [number, number]; leaves?: readonly [number, number]; level?: readonly [number, number] }

const everyone = (v: LegionView): StackView[] => [...v.stacks, ...v.others.flatMap(l => l.stacks)];
const pair = (a: number, b: number): readonly [number, number] | undefined => (a === b ? undefined : [a, b]);

/** Who changes, in the order they stand. */
export function shifts(before: LegionView, after: LegionView): Shift[] {
  const was = new Map(everyone(before).map(s => [s.id, s])), now = everyone(after), is = new Set(now.map(s => s.id)), out: Shift[] = [];
  for (const s of now) {
    const old = was.get(s.id);
    if (!old) { out.push({ stack: s, fresh: true, gone: false, ...(s.control < 100 ? { control: [100, s.control] as const } : {}), ...(s.leaves ? { leaves: [0, s.leaves] as const } : {}), level: [0, s.level] }); continue; }
    const bodies = pair(old.bodies, s.bodies), control = pair(old.control, s.control), leaves = pair(old.leaves, s.leaves), level = pair(old.level, s.level);
    if (bodies || control || leaves || level) out.push({ stack: s, fresh: false, gone: false, ...(bodies ? { bodies } : {}), ...(control ? { control } : {}), ...(leaves ? { leaves } : {}), ...(level ? { level } : {}) });
  }
  for (const s of was.values()) if (!is.has(s.id)) out.push({ stack: s, fresh: false, gone: true });
  return out;
}

const percent = (n: number) => `${Math.round(n)}%`;
/** The same in lines, what hurts first. Numbers of bodies are left out: the player has just chosen them. */
export function shiftLines(list: readonly Shift[], say: Say): (ChangeLine & { stack: StackView | null })[] {
  const line = (stack: StackView | null, label: string, [a, b]: readonly [number, number], more: boolean) => ({ stack, name: label, label, before: percent(a), after: percent(b), better: (b > a) === more, of: null });
  // The unrest in a legion touches many alike. They are told together, after those who have a trouble of their own.
  const touched = list.filter(s => s.control && !s.leaves && !s.fresh && !s.stack.short), alike = new Map<string, Shift[]>();
  for (const s of touched) { const key = s.control!.map(percent).join(); alike.set(key, [...(alike.get(key) ?? []), s]); }
  const many = [...alike.values()].filter(l => l.length > 1), told = new Set(many.flat()), others = touched.length === list.filter(s => !s.gone).length;
  const together = many.map(l => line(null, say(others ? 'people.everyone' : 'people.others'), l[0]!.control!, true));
  // What they know: whoever is new waters it down, and a stack of its own begins with what it brings.
  const learnt = list.filter(s => s.level).map(({ stack, level, fresh }) => ({ stack, name: say('people.levelOf', { name: stack.name }), label: say('people.levelOf', { name: stack.name }), before: fresh ? '' : String(level![0]), after: String(level![1]), better: fresh ? null : level![1] > level![0], of: null }));
  return [...learnt.filter(l => l.better !== null), ...list.filter(s => !s.gone && !told.has(s)).flatMap(s => [...(s.control ? [{ ...line(s.stack, say('legion.obey', { name: s.stack.name }), s.control, true), ...(s.fresh ? { before: '' } : {}) }] : []), ...(s.leaves ? [{ ...line(s.stack, say('legion.mayLeave', { name: s.stack.name }), s.leaves, false), ...(s.fresh ? { before: '' } : {}) }] : [])])
    .sort((a, b) => Number(a.better) - Number(b.better)), ...learnt.filter(l => l.better === null), ...together];
}
