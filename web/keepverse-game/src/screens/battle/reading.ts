import { skillArtOf } from '#art';
import { bodyOf, noMarks, standing, type Marks, type Plan, type Reach } from '#board';
import { elementOf } from '#kit';
import { place } from '#stage';
import { sameHex, type ActorView, type BattleCommand, type BattlePreview, type BattleView, type Hex, type IntentView, type SkillChoice } from '#port';
import { score, type Walk } from './score.ts';

/** Whom an actor could strike in a view of the field, and with what: every enemy who stands where a skill of theirs may be aimed. */
export function reachOf(view: BattleView, actor: string): Reach[] {
  if (view.choices?.actor !== actor) return [];
  const ready = view.choices.skills.filter(s => s.ready);
  return view.actors.filter(a => a.side === 'enemy' && standing(a)).map(who => ({ who, by: ready.filter(s => s.targets.some(t => sameHex(t, who.at))) })).filter(r => r.by.length).sort((a, b) => b.by.length - a.by.length);
}

/** Turns the port's answers into marks for the page. It only chooses what to draw; every value is the port's. */
export function marksOf(view: BattleView, chosen: SkillChoice | null, cursor: Hex | null, command: BattleCommand | null, preview: BattlePreview | null, reach: readonly Reach[] | null = null): Marks {
  const c = view.choices, actors = view.actors.filter(standing), me = actors.find(a => a.id === c?.actor);
  if (!c || !me) return noMarks;
  const used = command?.do === 'skill' ? c.skills.find(s => s.id === command.skill) ?? null : chosen, tags = used?.tags ?? c.skills[0]?.tags ?? [], over = cursor ? actors.find(a => sameHex(a.at, cursor)) : undefined;
  const marks: Marks = { ...noMarks, active: me.at, cursor, ink: elementOf(tags).ink, reach: chosen ? [] : c.move, targets: reach ? reach.map(r => r.who.at) : chosen ? chosen.targets : c.skills.find(s => s.ready && s.targets.length && s.tags.includes('Strike'))?.targets ?? [] };
  const moving = command?.do === 'move' ? command.to : null, { intents } = preview ?? view;
  // Lines are drawn for the one pointed at, and for nobody else: those of all together cannot be told apart. While a skill is in hand the page belongs to it.
  const pack = cursor && (!over || over.side === 'warband') && view.piles.some(p => !p.by && sameHex(p.at, cursor)) ? intents.filter(i => i.takes.some(t => sameHex(t.at, cursor))) : [];
  const plans = chosen ? [] : pack.length ? pack : over?.side === 'enemy' ? intents.filter(i => i.actor === over.id) : over ? intents.filter(i => i.target === over.id || i.actor === over.id || i.harms.some(x => x.actor === over.id)) : [];
  return {
    ...marks, plans: plans.flatMap(i => planOf(i, actors, me.id, moving)),
    ...(moving && preview ? { path: [me.at, ...preview.path] } : {}),
    ...(command?.do === 'skill' && preview ? blowOf(command, me, actors, used, preview) : {}),
  };
}

/** The hex beyond the rim, straight out from one that lies on it. */
function beyond(at: Hex): Hex {
  const from = place(at), out = (h: Hex) => { const p = place(h); return (p.x - from.x) * from.x + (p.z - from.z) * from.z; };
  return [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]].map(([q, r]) => ({ q: at.q + q!, r: at.r + r! })).reduce((a, b) => (out(b) > out(a) + 1e-6 ? b : a));
}

function planOf(i: IntentView, actors: readonly ActorView[], me: string, moving: Hex | null): Plan[] {
  const who = actors.find(a => a.id === i.actor), target = actors.find(a => a.id === i.target);
  // A quick skill that carries its owner is a part of the way; the port gives its steps apart.
  const steps = i.quick && ['go', 'leap'].includes(skillArtOf(i.quick.skill, []).form) ? i.quick.hexes : [], path = i.quick?.first ? [...steps, ...i.path] : [...i.path, ...steps];
  if (!who || (!path.length && !target && !i.leaves)) return [];
  return [{ actor: i.actor, kind: bodyOf(who), side: who.side, friend: who.side === 'warband' && target?.side === 'warband', path: [who.at, ...path], target: i.leaves ? beyond(path.at(-1) ?? who.at) : target ? (target.id === me && moving ? moving : target.at) : null, sure: i.sure }];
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
