import { blot, figureOf, puff, star } from '#art';
import { defineScreen, elementOf, h, type Cue } from '#kit';
import { hexKey, sameHex, type BattleCommand, type BattlePreview, type BattleView, type ContentId, type Hex } from '#port';
import { hexAt, onPage, place, Stage, Vfx } from '#stage';
import css from './battle.css?inline';
import { Director, spotOf } from './director.ts';
import { absent, type AudioLayer, type FigureLayer, type GroundLayer, type HudLayer, type OverlayLayer, type Spot, type TooltipLayer, type WorldLayer } from './layers.ts';
import { Cast } from './layers/cast.ts';
import { Field } from './layers/field.ts';
import { Hud } from './layers/hud.ts';
import { Overlay } from './layers/overlay.ts';
import { Tooltip } from './layers/tooltip.ts';
import { World } from './layers/world.ts';

export const mount = defineScreen(css, async ({ root, client, emit, theme, settings, say, sound, signal, onLeave }) => {
  const cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading')));
  const scene = h('div', { class: 'scene', tabindex: '0', role: 'application', 'aria-label': say('battle.field') });
  root.append(scene, cover);
  let view: BattleView = await client.read('battle');
  if (signal.aborted) return;

  const stage = new Stage(scene, settings, { z: 0.25, y: 0.3, near: 0.9 });
  onLeave(() => stage.dispose());
  // For tools that film or test the scene; the game never reads it.
  (root as HTMLElement & { stage?: Stage }).stage = stage;

  // ---- layers: each can be left out by name, and nothing else changes.
  const on = (name: string) => !settings.off.includes(name);
  const spots = new Map<string, Spot>(view.actors.map(a => [a.id, spotOf(a, figureOf(a.kind).size * (figureOf(a.kind).hover ? 2.5 : 2.3) + figureOf(a.kind).hover)]));
  const vfx = on('vfx') ? stage.add(new Vfx(stage.clock, { blot, star, puff })) : absent<Vfx>();
  const world: WorldLayer = on('world') ? stage.add(new World(stage)) : absent<WorldLayer>();
  const ground: GroundLayer = on('ground') ? stage.add(new Field(stage, theme, on('vfx') ? vfx : null)) : absent<GroundLayer>();
  const figures: FigureLayer = on('figures') ? stage.add(new Cast(stage, spots)) : absent<FigureLayer>();
  const overlay: OverlayLayer = on('overlay') ? stage.add(new Overlay(root, stage, spots, say)) : absent<OverlayLayer>();
  const tooltip: TooltipLayer = on('tooltip') ? stage.add(new Tooltip(root, stage, spots, say)) : absent<TooltipLayer>();
  const audio: AudioLayer = on('audio') ? { play: (cue: Cue, strength?: number) => sound.play(cue, strength) } : absent<AudioLayer>();
  let loud = settings.volume;
  const hud: HudLayer = on('hud') ? stage.add(new Hud(root, say, {
    choose: skill => { chosen = skill; audio.play(skill ? 'select' : 'hover'); cursor = null; refresh(); scene.focus({ preventScroll: true }); },
    hold: () => void act({ do: 'hold' }), end: () => void act({ do: 'end' }),
    leave: () => { audio.play('page'); void client.send('battle.leave', null).then(a => emit({ type: 'go', place: a.place })); },
    mute: () => { if (sound.volume > 0) { loud = sound.volume; sound.volume = 0; } else sound.volume = loud || 0.8; return sound.volume === 0; },
  })) : absent<HudLayer>();

  await Promise.all([vfx.load(), (world as Partial<World>).load?.(), ground.lay(view.tiles), figures.enter(view.actors)]);
  if (signal.aborted) return;
  overlay.enter(view.actors);
  const director = new Director({ stage, ground, figures, vfx, hud, overlay, audio, spots, theme, words: { ward: say('battle.ward', { n: '' }) } }, view);

  // ---- the player's choice
  let busy = true, chosen: ContentId | null = null, cursor: Hex | null = null, preview: BattlePreview | null = null, asked = 0;
  const seen = new Map<string, Promise<BattlePreview | null>>();

  /** What a press on a hex would mean now: a chosen skill, a plain strike on a reachable enemy, or a move. */
  const meaning = (at: Hex): BattleCommand | null => {
    const c = view.choices;
    if (!c) return null;
    const aims = (id: ContentId | null) => !!c.skills.find(s => s.id === id)?.targets.some(t => sameHex(t, at));
    if (chosen) return aims(chosen) ? { do: 'skill', skill: chosen, at } : null;
    const foe = view.actors.some(a => a.side === 'enemy' && sameHex(a.at, at)) ? c.skills.find(s => s.ready && aims(s.id)) : undefined;
    return foe ? { do: 'skill', skill: foe.id, at } : c.move.some(m => sameHex(m, at)) ? { do: 'move', to: at } : null;
  };

  const ask = (command: BattleCommand): Promise<BattlePreview | null> => {
    const key = JSON.stringify(command);
    let answer = seen.get(key);
    if (!answer) seen.set(key, (answer = client.preview('battle.act', command).catch(() => null)));
    return answer;
  };

  const refresh = () => {
    const c = busy ? null : view.choices, me = view.actors.find(a => a.id === c?.actor), skill = c?.skills.find(s => s.id === chosen);
    const command = cursor && c ? meaning(cursor) : null, over = cursor ? view.actors.find(a => sameHex(a.at, cursor!)) : undefined;
    const shown = command?.do === 'skill' ? c?.skills.find(s => s.id === command.skill) : skill;
    const draw = (p: BattlePreview | null) => {
      preview = p;
      const plans = (p && command?.do === 'move' ? p.intents : view.intents).filter(i => over ? i.actor === over.id : command?.do === 'move' && i.target === me?.id);
      ground.mark({
        reach: c && !skill ? c.move : [], targets: skill ? skill.targets : (c?.skills[0]?.targets ?? []), ink: elementOf((shown ?? c?.skills[0])?.tags ?? []).ink, cursor: c ? cursor : null, active: me?.at ?? null,
        path: command?.do === 'move' ? p?.path ?? [] : [], area: command?.do === 'skill' ? p?.area ?? [] : [],
        arrows: !c ? [] : [...(p?.outcomes ?? []).filter(o => o.to).map(o => ({ path: [view.actors.find(a => a.id === o.actor)!.at, o.to!], plan: false })), ...plans.map(i => { const end = view.actors.find(a => a.id === i.target); const to = i.target === me?.id && command?.do === 'move' ? command.to : end?.at; return { path: [...(i.path.length ? i.path : [view.actors.find(a => a.id === i.actor)?.at ?? { q: 0, r: 0 }]), ...(to ? [to] : [])], plan: true }; })],
      });
      tooltip.preview(command?.do === 'skill' ? p : null);
      figures.warm(p && command?.do === 'skill' ? p.outcomes.map(o => o.actor) : over ? [over.id] : []);
      overlay.intents(c ? (command && p?.intents.length ? p.intents : view.intents) : []);
    };
    hud.choose(c ?? null, chosen ?? (command?.do === 'skill' ? command.skill : null));
    hud.inspect(over ?? null);
    scene.classList.toggle('can', !!command);
    const turn = ++asked;
    draw(null);
    if (command) void ask(command).then(p => { if (turn === asked && !busy) draw(p); });
  };

  const act = async (command: BattleCommand): Promise<void> => {
    if (busy || !view.choices) return;
    busy = true; cursor = null; chosen = null;
    audio.play('select');
    refresh();
    try {
      const step = await client.send('battle.act', command);
      await director.play(step);
      view = step.view;
      seen.clear();
    } finally { busy = false; }
    hud.show(view);
    if (view.result) { busy = true; hud.choose(null, null); hud.end(view.result); return; }
    refresh();
  };

  const press = (at: Hex) => { const command = meaning(at); if (command) void act(command); else { if (chosen) chosen = null; audio.play('denied'); refresh(); } };
  const aim = (at: Hex | null) => { if (busy || (at && cursor ? sameHex(at, cursor) : at === cursor)) return; cursor = at; if (at && meaning(at)) audio.play('hover'); refresh(); };

  // A figure is taller than its hex, so the pointer first looks for the body it touches.
  const under = (e: PointerEvent): Hex | null => {
    const box = stage.canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    const hit = view.actors.map(a => { const s = spots.get(a.id), p = place(a.at); if (!s) return null; const foot = stage.project(p.clone().setY(0.1)), head = stage.project(p.clone().setY(s.tall * 0.86)); const half = Math.abs(foot.y - head.y) * 0.3; return y < foot.y + 6 && y > head.y && Math.abs(x - foot.x) < half ? { at: a.at, z: p.z } : null; }).filter(v => v !== null).sort((a, b) => b.z - a.z)[0];
    if (hit) return hit.at;
    const p = stage.pick(e.clientX, e.clientY, 0.1);
    const at = p && hexAt(p.x, p.z);
    return at && onPage(at, view.radius) ? at : null;
  };
  scene.addEventListener('pointermove', e => { const b = scene.getBoundingClientRect(); stage.lean(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1); if (e.pointerType !== 'touch') aim(under(e)); }, { signal });
  scene.addEventListener('pointerleave', () => aim(null), { signal });
  // Touch has no hover: the first tap shows the result, the second does it.
  scene.addEventListener('pointerdown', e => { const at = under(e); if (!at || busy) return; if (e.pointerType === 'touch' && !(cursor && sameHex(cursor, at))) { aim(at); return; } press(at); }, { signal });

  root.addEventListener('keydown', e => {
    if (busy || e.ctrlKey || e.metaKey || e.altKey) return;
    const c = view.choices, typed = Number(e.key);
    const ways: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (ways[e.key]) {
      const from = place(cursor ?? view.actors.find(a => a.id === c?.actor)?.at ?? { q: 0, r: 0 }), [dx, dz] = ways[e.key]!;
      const next = view.tiles.map(t => ({ at: t.at, p: place(t.at).sub(from) })).filter(t => t.p.x * dx + t.p.z * dz > 0.7 && t.p.length() < 2.2).sort((a, b) => Math.abs(a.p.x * dz) + Math.abs(a.p.z * dx) - Math.abs(b.p.x * dz) - Math.abs(b.p.z * dx))[0];
      if (next) aim(next.at);
    } else if (e.key === 'Enter' && e.target === scene) { if (cursor) press(cursor); }
    else if (e.key === 'Escape') { chosen = null; cursor = null; refresh(); }
    else if (typed && c?.skills[typed - 1]) { const s = c.skills[typed - 1]!; if (!s.ready) { audio.play('denied'); return; } chosen = chosen === s.id ? null : s.id; cursor = chosen ? s.targets[0] ?? null : null; audio.play('select'); scene.focus({ preventScroll: true }); refresh(); }
    else if (e.key === 'e') void act({ do: 'end' });
    else if (e.key === 'h' && c?.canHold) void act({ do: 'hold' });
    else return;
    e.preventDefault();
  }, { signal });

  // ---- the page opens
  hud.show(view); hud.choose(null, null);
  stage.start();
  cover.classList.add('open');
  setTimeout(() => cover.remove(), 900);
  root.classList.add('ready');
  audio.play('unfold');
  void world.open();
  await ground.open();
  await figures.open();
  overlay.open();
  busy = false;
  scene.focus({ preventScroll: true });
  refresh();
  void hexKey; void preview;
});
export default mount;
