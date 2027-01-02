import type { AttributeView, ChangeView, GiftView } from '#port';
import { h, svg } from './dom.ts';

/** One change; `label` is its name without its subject, which stands beside it: "cooldown" under Cinder Sweep. */
export interface ChangeLine extends ChangeView { label: string }
/** Changes about one thing. `skill` is set when it is a skill, `troop` when it is the troop; `words` when a rule is gained or lost, not a number. */
export interface ChangeGroup<S> { title: string; skill: S | null; troop: boolean; words: boolean; lines: ChangeLine[] }

const numberIn = (text: string) => { const m = /-?\d+(\.\d+)?/.exec(text.replace('\u2212', '-')); return m ? Number(m[0]) : null; };
/** How much a player will notice a change, 0 to 1: something new or gone is 1, a number counts by its share. Only for what is shown first. */
export function loudness(c: ChangeView): number {
  const a = numberIn(c.before), b = numberIn(c.after);
  return a === null || b === null ? (c.better === null ? 0.9 : 1) : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-9);
}

/** "Swift: Acts sooner" as a name and what it means. */
export const halves = (text: string): [name: string, means: string] => { const at = text.indexOf(': '); return at < 0 ? [text, ''] : [text.slice(0, at), text.slice(at + 2)]; };

const long = (c: ChangeView) => Math.max(c.before.length, c.after.length) > 26;

/** Sorts a flat list of changes by what they are about, the loudest first. */
export function groupChanges<S extends { id: string; name: string }>(changes: readonly ChangeView[], skills: readonly S[], troop: string | null): ChangeGroup<S>[] {
  const groups = new Map<string, ChangeGroup<S>>();
  for (const c of changes) {
    const skill = skills.find(s => s.id === c.of) ?? null, others = !skill && c.of !== null, words = long(c), key = words ? `words ${c.name}` : (c.of ?? '');
    const title = words ? c.name : skill ? skill.name : others ? (troop ?? c.name.split(':')[0]!) : '', own = skill ? skill.name : others ? `${c.name.split(':')[0]}:` : '';
    const line: ChangeLine = { ...c, label: words ? '' : own && c.name.startsWith(own) ? c.name.slice(own.length).replace(/^[:\s]+/, '') : c.name }, had = groups.get(key);
    if (had) had.lines.push(line); else groups.set(key, { title, skill, troop: others, words, lines: [line] });
  }
  const loud = (g: ChangeGroup<S>) => Math.max(...g.lines.map(loudness));
  for (const g of groups.values()) g.lines.sort((a, b) => loudness(b) - loudness(a));
  return [...groups.values()].sort((a, b) => loud(b) - loud(a));
}

const arrow = '<svg viewBox="0 0 12 12"><path d="M6 0L12 11L6 8.5L0 11Z" fill="currentColor"/></svg>';
/** "damage 23.8 > 33", green or red. */
export const changeLine = (l: ChangeLine): HTMLElement => h('span', { class: `chg ${l.better === null ? 'same' : l.better ? 'better' : 'worse'}` }, `${l.label} `, h('span', { class: `chg-n${/[a-z] [A-Z]/.test(l.before + l.after) ? ' words' : ''}` }, h('span', { class: 'was' }, l.before), svg(arrow), h('b', null, l.after)));

export interface Need { score: string; minimum: number; have: number }
/** What is still missing, told together for gifts that wait for the same thing. */
export function waiting(gifts: readonly GiftView[], attributes: readonly AttributeView[]): { text: string; needs: Need[] }[] {
  const sets = new Map<string, { text: string; needs: Need[] }>();
  for (const g of gifts) {
    const needs = g.needs.filter(n => !n.met).map(n => ({ score: n.score, minimum: n.minimum, have: attributes.find(a => a.id === n.score)?.score ?? 0 }));
    if (!needs.length) continue;
    const key = JSON.stringify(needs), known = sets.get(key);
    if (known) known.text += `, ${g.text}`; else sets.set(key, { text: g.text, needs });
  }
  return [...sets.values()];
}
/** A need as an emblem and pips, filled as far as the hero has come. */
export const needPips = (n: Need, { icon, ink }: { icon: string; ink: string }, short: string | null): HTMLElement =>
  h('span', { class: 'need', style: `--at:${ink}`, title: `${n.score} ${n.minimum}` }, svg(icon), h('span', { class: 'sr' }, `${n.score} ${n.minimum}`), ...Array.from({ length: n.minimum }, (_, i) => h('i', { class: i < n.have ? 'have' : '' })), short ? h('em', null, short) : null);
