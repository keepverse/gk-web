import type { BattleEvent, Hex } from '#port';

/** A blow that came without a skill of its own: a parting blow, a brace, a riposte, an ordered strike. */
export interface Swing { type: 'Swing'; actor: string; target: string; source: string; tags: readonly string[] }
/** A move with the hex it started from. */
export type Walk = Omit<Extract<BattleEvent, { type: 'Moved' }>, 'path'> & { path: readonly [Hex, ...Hex[]] };
export type Cue = Exclude<BattleEvent, { type: 'Moved' }> | Walk | Swing;

/** Turns what happened into what is played. Nothing is added and nothing is lost: steps of one walk become one
 *  walk, things in one beat stay together, and a blow without a skill gets its swing. */
export function score(events: readonly BattleEvent[], places: ReadonlyMap<string, Hex>): Cue[][] {
  const at = new Map(places), out: Cue[][] = [];
  let acting = '', open: Walk | null = null, beat = -1, together: Cue[] = [];
  const close = () => { if (together.length) out.push(together); together = []; };
  for (const e of events) {
    if (e.beat !== beat && e.type !== 'Moved') { close(); open = null; }
    beat = e.beat;
    if (e.type === 'Moved') {
      if (open && open.actor === e.actor && open.how === e.how) open.path = [...open.path, ...e.path];
      else { close(); open = { ...e, path: [at.get(e.actor) ?? e.path[0]!, ...e.path] }; out.push([open]); }
      at.set(e.actor, e.path.at(-1)!);
      continue;
    }
    if (open) { close(); open = null; }
    if (e.type === 'Arrived') at.set(e.actor, e.at);
    if (e.type === 'Acted') acting = `${e.actor} ${e.source}`;
    if (e.type === 'Hit' && e.by && `${e.by} ${e.source}` !== acting && !together.some(c => c.type === 'Hit' && c.by === e.by)) {
      const swing: Swing = { type: 'Swing', actor: e.by, target: e.actor, source: e.source, tags: e.tags };
      close(); out.push([swing]);
    }
    together.push(e);
  }
  close();
  return out;
}

/** Shifts boxes down, or up, until none covers another. Order is kept; `gap` is left between them. */
export function part<B extends { x: number; y: number; w: number; h: number }>(boxes: readonly B[], way: 1 | -1, gap = 2): B[] {
  const placed: B[] = [];
  for (const box of [...boxes].sort((a, b) => (a.y - b.y) * way)) {
    const b = { ...box };
    for (let again = true, n = 0; again && n < 20; n++) {
      again = false;
      for (const o of placed) if (Math.abs(b.x - o.x) < (b.w + o.w) / 2 + gap && b.y < o.y + o.h + gap && b.y + b.h + gap > o.y) { b.y = way > 0 ? o.y + o.h + gap : o.y - b.h - gap; again = true; }
    }
    placed.push(b);
  }
  return placed;
}

/** About how long a cue takes at normal speed, in milliseconds. */
function lengthOf(c: Cue): number {
  switch (c.type) {
    case 'Turn': return 170;
    case 'Moved': return c.how === 'walk' ? 200 + (c.path.length - 1) * 165 : 300 + (c.path.length - 1) * 70;
    case 'Swing': return c.tags.includes('Ranged') ? 520 : 260;
    case 'Acted': return c.tags.includes('Ranged') ? 760 : 440;
    case 'Hit': return 260;
    case 'Impact': return 360;
    case 'BodyFell': return 240;
    case 'ActorFell': return 300;
    case 'Arrived': return 900;
    case 'Tick': case 'Healed': case 'Ward': return 270;
    case 'Triggered': case 'Ground': return 190;
    default: return 0;
  }
}
/** The same for cues that follow one another; what shares a beat happens at once. */
export const lengthOfAll = (cues: readonly (readonly Cue[])[]): number => cues.reduce((sum, together) => sum + Math.max(0, ...together.map(lengthOf)), 0);
