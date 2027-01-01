import { portraitOf, skillArtOf } from '#art';
import { elementOf } from '#kit';
import { sameHex, type ActorView, type BattleCommand, type BattlePreview, type BattleView, type Hex, type IntentView, type SkillChoice } from '#port';
import { bodyOf, standing } from './body.ts';
import { noMarks, type Marks, type Plan } from './layers.ts';
import { score, type Walk } from './score.ts';

/** Turns the port's answers into marks for the page. It only chooses what to draw; every value is the port's. */
export function marksOf(view: BattleView, chosen: SkillChoice | null, cursor: Hex | null, command: BattleCommand | null, preview: BattlePreview | null): Marks {
  const c = view.choices, actors = view.actors.filter(standing), me = actors.find(a => a.id === c?.actor);
  if (!c || !me) return noMarks;
  const used = command?.do === 'skill' ? c.skills.find(s => s.id === command.skill) ?? null : chosen, tags = used?.tags ?? c.skills[0]?.tags ?? [], over = cursor ? actors.find(a => sameHex(a.at, cursor)) : undefined;
  const marks: Marks = { ...noMarks, active: me.at, cursor, ink: elementOf(tags).ink, reach: chosen ? [] : c.move, targets: chosen ? chosen.targets : c.skills.find(s => s.ready && s.targets.length && s.tags.includes('Strike'))?.targets ?? [] };
  const moving = command?.do === 'move' ? command.to : null, intents = preview?.intents.length ? preview.intents : view.intents;
  // While a skill is being aimed the page belongs to the skill; otherwise it tells what the enemies plan.
  const plans = chosen || command?.do === 'skill' ? [] : over?.side === 'enemy' ? intents.filter(i => i.actor === over.id) : over ? intents.filter(i => i.target === over.id) : intents;
  return {
    ...marks, plans: plans.flatMap(i => planOf(i, actors, me.id, moving)),
    ...(moving && preview ? { path: [me.at, ...preview.path] } : {}),
    ...(command?.do === 'skill' && preview ? blowOf(command, me, actors, used, preview) : {}),
  };
}

function planOf(i: IntentView, actors: readonly ActorView[], me: string, moving: Hex | null): Plan[] {
  const who = actors.find(a => a.id === i.actor), target = actors.find(a => a.id === i.target);
  if (!who || (!i.path.length && !target)) return [];
  return [{ actor: i.actor, kind: bodyOf(who), path: [who.at, ...i.path], target: target ? (target.id === me && moving ? moving : target.at) : null, sure: i.sure ?? true }];
}

function blowOf(command: Extract<BattleCommand, { do: 'skill' }>, me: ActorView, actors: readonly ActorView[], skill: SkillChoice | null, preview: BattlePreview): Partial<Marks> {
  const places = new Map(actors.map(a => [a.id, a.at])), cues = score(preview.events, places).flat(), find = (id: string) => actors.find(a => a.id === id);
  const walks = cues.filter((c): c is Walk => c.type === 'Moved'), dash = walks.filter(w => w.actor === me.id && w.how !== 'pushed').flatMap((w, n) => (n ? w.path.slice(1) : w.path));
  const trace = skill ? skillArtOf(skill.id, skill.tags).trace : undefined, struck = cues.flatMap(c => (c.type === 'Hit' && c.by === me.id && c.source === command.skill ? [find(c.actor)?.at] : [])).filter((h): h is Hex => !!h);
  // Each one who is thrown: the hexes it crosses, and what it runs into.
  const thrown = new Map<string, { path: Hex[]; into: Hex | null }>();
  for (const c of cues) {
    if (c.type === 'Moved' && c.how === 'pushed') { const had = thrown.get(c.actor); thrown.set(c.actor, { path: had ? [...had.path, ...c.path.slice(1)] : [...c.path], into: null }); }
    if (c.type === 'Impact') { const had = thrown.get(c.actor) ?? { path: [find(c.actor)?.at ?? c.into], into: null }, end = had.path.at(-1)!; if (!sameHex(end, c.into)) thrown.set(c.actor, { ...had, into: c.into }); }
  }
  const through = trace === 'chain' ? (struck.length ? struck : [command.at]) : trace === 'arc' ? preview.area : [command.at];
  return {
    area: preview.area, grounds: preview.grounds, path: dash, targets: [],
    shape: trace && !(trace === 'rope' && sameHex(command.at, me.at)) ? { kind: trace, from: dash.at(-1) ?? me.at, through } : null,
    throws: [...thrown].flatMap(([id, t]) => { const a = find(id); return a ? [{ kind: bodyOf(a), side: a.side, ...t }] : []; }),
  };
}

/** Plans for the labels over the enemies, each with the face of the one it is aimed at. */
export const facesOf = (view: BattleView, intents: readonly IntentView[]): (IntentView & { face: string | null })[] =>
  intents.map(i => { const t = view.actors.find(a => a.id === i.target); return { ...i, face: t ? portraitOf(bodyOf(t), t.side) : null }; });
