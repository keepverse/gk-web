import { blot, groundOf, puff, star } from '#art';
import { defineScreen, h, type Cue } from '#kit';
import { Refused, sameHex, type BattleCommand, type BattlePreview, type BattleView, type ContentId, type Hex } from '#port';
import { hexAt, onPage, place, Stage, Vfx } from '#stage';
import css from './battle.css?inline';
import { standing } from './body.ts';
import { Director, spotOf } from './director.ts';
import { Guide } from './guide.ts';
import { absent, noMarks, type AudioLayer, type FigureLayer, type GroundLayer, type HudLayer, type OverlayLayer, type Spot, type TooltipLayer, type WorldLayer } from './layers.ts';
import { Cast } from './layers/cast.ts';
import { Field } from './layers/field.ts';
import { Hud } from './layers/hud.ts';
import { Overlay } from './layers/overlay.ts';
import { Tooltip } from './layers/tooltip.ts';
import { World } from './layers/world.ts';
import { marksOf } from './reading.ts';
import { Wishes } from './wishes.ts';

const PACE = 'keepverse.pace', SKIP = 40;
/** What the port says to a command: what it would do, or why it cannot be given. */
type Answer = { preview: BattlePreview; why: null } | { preview: null; why: string | null };
const nothing: Answer = { preview: null, why: null };

export const mount = defineScreen(css, async ({ root, client, emit, theme, settings, say, sound, signal, onLeave }) => {
  const cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading')));
  const scene = h('div', { class: 'scene', tabindex: '0', role: 'application', 'aria-label': say('battle.field') });
  root.append(scene, cover);
  const arrived = await client.read('battle');
  if (signal.aborted) return;
  // Enemies may have acted before the first choice: the page opens on what was, and plays what happened since.
  let view: BattleView = arrived.before?.from ?? arrived;

  const stage = new Stage(scene, settings, { z: 1.45, y: 0.2, near: 0.95, pitch: 0.8 });
  onLeave(() => stage.dispose());
  // For tools that film or test the scene; the game never reads it.
  (root as HTMLElement & { stage?: Stage }).stage = stage;

  // ---- layers: each can be left out by name, and nothing else changes.
  const on = (name: string) => !settings.off.includes(name), here = () => view.actors.filter(standing);
  const spots = new Map<string, Spot>(here().map(a => [a.id, spotOf(a)]));
  const vfx = on('vfx') ? stage.add(new Vfx(stage.clock, { blot, star, puff })) : absent<Vfx>(), sparks = on('vfx') ? vfx : null;
  const world: WorldLayer = on('world') ? stage.add(new World(stage, view)) : absent<WorldLayer>();
  const ground: GroundLayer = on('ground') ? stage.add(new Field(stage, theme, sparks)) : absent<GroundLayer>();
  const figures: FigureLayer = on('figures') ? stage.add(new Cast(stage, spots, sparks, theme)) : absent<FigureLayer>();
  const overlay: OverlayLayer = on('overlay') ? stage.add(new Overlay(root, stage, spots)) : absent<OverlayLayer>();
  const tooltip: TooltipLayer = on('tooltip') ? stage.add(new Tooltip(root, stage, spots, say)) : absent<TooltipLayer>();
  const audio: AudioLayer = on('audio') ? { play: (cue: Cue, strength?: number) => { if (!skipping) sound.play(cue, strength); } } : absent<AudioLayer>();

  // ---- time: the player sets the pace of the fight and may skip what is being shown.
  let pace = 1, skipping = false, left = false, loud = settings.volume;
  try { pace = Math.min(3, Math.max(1, Number(localStorage.getItem(PACE)) || 1)); } catch { /* No storage: start at normal speed. */ }
  const setPace = () => { root.classList.toggle('playing', busy); stage.clock.rate = skipping ? SKIP : [1, 1.7, 2.8][pace - 1]!; hud.pace(pace, busy && opened); };
  const faster = () => { pace = (pace % 3) + 1; try { localStorage.setItem(PACE, String(pace)); } catch { /* Kept for this fight only. */ } audio.play('select'); setPace(); };
  const skip = () => { if (busy && opened && !view.result) { skipping = true; setPace(); } };

  const hud: HudLayer = on('hud') ? stage.add(new Hud(root, say, {
    choose: skill => wish(skill, () => pick(chosen === skill ? null : skill)),
    hold: () => wish('hold', () => void act({ do: 'hold' })), end: () => wish('end', () => void act({ do: 'end' })), faster, skip,
    leave: () => { if (left) return; left = true; audio.play('page'); client.send('battle.leave', null).then(a => emit({ type: 'go', place: a.place }), error => { left = false; emit({ type: 'failed', why: String(error) }); }); },
    mute: () => { if (sound.volume > 0) { loud = sound.volume; sound.volume = 0; } else sound.volume = loud || 0.8; return sound.volume === 0; },
  }, settings.volume === 0)) : absent<HudLayer>();
  const name = (id: string): string | null => view.words[id]?.name ?? null;

  // ---- the player's choice
  let busy = true, opened = false, chosen: ContentId | null = null, cursor: Hex | null = null, asked = 0;
  const guide = new Guide(), wishes = new Wishes(), seen = new Map<string, Promise<Answer>>();
  /** Where the pointer rests, and whether the player steers with it or with the keys. */
  let pointer: { clientX: number; clientY: number } | null = null, byHand = false;

  await Promise.all([vfx.load(), (world as Partial<World>).load?.(), ground.lay(view.tiles), figures.enter(here())]);
  if (signal.aborted) return;
  overlay.enter(here());
  const director = new Director({ stage, ground, figures, vfx, hud, overlay, audio, spots, theme, name }, view);

  /** What a press on a hex would mean now: a chosen skill, a plain strike on a reachable enemy, or a move. */
  const meaning = (at: Hex): BattleCommand | null => {
    const c = view.choices;
    if (!c) return null;
    const aims = (id: ContentId | null) => !!c.skills.find(s => s.id === id)?.targets.some(t => sameHex(t, at));
    if (chosen) return aims(chosen) ? { do: 'skill', skill: chosen, at } : null;
    const foe = here().some(a => a.side === 'enemy' && sameHex(a.at, at)) ? c.skills.find(s => s.ready && aims(s.id)) : undefined;
    return foe ? { do: 'skill', skill: foe.id, at } : c.move.some(m => sameHex(m, at)) ? { do: 'move', to: at } : null;
  };

  const ask = (command: BattleCommand): Promise<Answer> => {
    const key = JSON.stringify(command);
    let answer = seen.get(key);
    if (!answer) seen.set(key, (answer = client.preview('battle.act', command).then(preview => ({ preview, why: null }), (e: unknown) => ({ preview: null, why: e instanceof Refused ? e.message : null }))));
    return answer;
  };

  /** What the player seems to want at a hex where nothing can be done: the port is asked why not. */
  const attempt = (at: Hex): BattleCommand | null => {
    const c = view.choices, foe = here().find(a => a.side === 'enemy' && sameHex(a.at, at));
    if (!c || here().some(a => a.id === c.actor && sameHex(a.at, at))) return null;
    if (chosen) return { do: 'skill', skill: chosen, at };
    const strike = c.skills.find(s => s.tags.includes('Strike') && s.open);
    return foe ? (strike ? { do: 'skill', skill: strike.id, at } : null) : c.move.length && !here().some(a => sameHex(a.at, at)) ? { do: 'move', to: at } : null;
  };

  /** True while the action of a player's own actor is being shown: its hand stays in sight and keeps what is pressed. */
  let own = false;
  const refresh = () => {
    const c = busy ? null : view.choices, over = cursor ? here().find(a => sameHex(a.at, cursor!)) : undefined, skill = c?.skills.find(s => s.id === chosen) ?? null;
    const command = cursor && c ? meaning(cursor) : null, blow = command?.do === 'skill';
    const draw = (p: BattlePreview | null) => {
      const touched = blow ? (p?.outcomes ?? []).map(o => o.actor).filter(id => id !== c?.actor) : [], aimed = touched.length ? touched : over && over.id !== c?.actor ? [over.id] : [];
      ground.mark(c ? marksOf(view, skill, cursor, command, p) : noMarks);
      tooltip.preview(blow ? p : null);
      figures.warm(aimed);
      overlay.point(c?.actor ?? (own ? view.choices?.actor ?? null : null), blow ? aimed : []);
      overlay.intents(c && !blow ? p?.intents.length ? p.intents : view.intents : []);
      const advice = c ? guide.advise(view, blow ? p : null) : null;
      overlay.hint(advice ? say(advice.text) : null, advice?.beside ?? null);
    };
    hud.choose(c ?? (own ? view.choices : null), chosen ?? (blow ? command.skill : null), !!c && !c.move.length && !c.skills.some(s => s.ready && s.slot === 'Main'), wishes.marks);
    hud.inspect(over ?? null);
    const vain = c && cursor && !command ? attempt(cursor) : null;
    scene.classList.toggle('can', !!command); scene.classList.toggle('cannot', !!vain);
    explain(!busy && cursor && !blow ? cursor : null);
    const turn = ++asked;
    draw(null);
    if (command) void ask(command).then(a => { if (turn === asked && !busy) draw(a.preview); });
    // An enemy, or a hex while a skill is in hand: the answer comes at once. An empty hex too far to walk to waits for a resting pointer.
    else if (vain?.do === 'skill') void ask(vain).then(a => { if (turn === asked && !busy && cursor && a.why) explain(cursor, a.why); });
  };

  /** What the statuses of an actor, or the ground, mean: told after the pointer has rested there. */
  let resting = 0;
  const explain = (at: Hex | null, why: string | null = null) => {
    clearTimeout(resting);
    tooltip.explain(null, []);
    if (!at) return;
    const over = here().find(a => sameHex(a.at, at)), ground = view.tiles.find(t => sameHex(t.at, at))!.ground, spot = () => stage.project(place(at, 0.1).setZ(place(at).z + 1.05));
    const words = [...(over?.statuses ?? []).map(s => s.id), ...(groundOf(ground) === groundOf('ground.open') ? [] : [ground])].map(id => view.words[id]).filter(w => w !== undefined);
    if (why) { tooltip.explain(spot(), [], why); return; }
    const vain = meaning(at) ? null : attempt(at);
    resting = window.setTimeout(() => void (vain ? ask(vain) : Promise.resolve(nothing)).then(a => { if (cursor && sameHex(cursor, at) && !busy && (words.length || a.why)) tooltip.explain(spot(), words, a.why); }), 420);
  };
  onLeave(() => clearTimeout(resting));

  const act = async (command: BattleCommand): Promise<void> => {
    if (busy || !view.choices) return;
    own = command.do === 'move' || command.do === 'skill';
    wishes.watch(own ? view.choices.actor : null);
    busy = true; cursor = null; chosen = null;
    audio.play('select');
    guide.did(command);
    refresh(); setPace();
    try {
      const step = await client.send('battle.act', command);
      await director.play(step);
      view = step.view;
      seen.clear();
    } finally { busy = false; own = false; skipping = false; setPace(); }
    settle();
  };

  /** Does what was pressed, now or, while something is being shown, right after it. */
  const wish = (mark: string, run: () => void): void => {
    if (!busy) run();
    else if (wishes.keep(mark, run)) { audio.play('hover'); refresh(); }
  };

  /** Takes a skill in hand, or says why it stays where it is. */
  const pick = (id: ContentId | null): void => {
    const s = view.choices?.skills.find(s => s.id === id);
    if (id && !s?.ready) { audio.play('denied'); hud.refuse(id); return; }
    chosen = id;
    audio.play(id ? 'select' : 'hover');
    // The mouse keeps pointing at what it points at; with the keys the first target is taken.
    cursor = byHand && pointer ? under(pointer) : id ? s!.targets[0] ?? null : null;
    scene.focus({ preventScroll: true });
    refresh();
  };

  /** The board is at rest: show it, and either ask for the next choice or close the fight. */
  const settle = () => {
    hud.show(view);
    ground.doom(view.marks.flatMap(m => m.hexes));
    if (view.result) { busy = true; hud.choose(null, null, false, []); overlay.hint(null, null); hud.end(view.result); return; }
    wishes.grant(view.choices?.actor ?? null, () => !busy);
    refresh();
  };

  const press = (at: Hex) => {
    const command = meaning(at), vain = command ? null : attempt(at);
    if (command) { void act(command); return; }
    // The skill stays in hand: the player sees why this target will not do and can take another.
    audio.play('denied');
    if (vain) void ask(vain).then(a => { if (a.why && !busy) explain(at, a.why); });
  };
  const aim = (at: Hex | null) => { if (busy || (at && cursor ? sameHex(at, cursor) : at === cursor)) return; cursor = at; if (at && meaning(at)) audio.play('hover'); refresh(); };

  /** The hex under the pointer. Only the page counts, never what is drawn over it. */
  const under = (e: { clientX: number; clientY: number }): Hex | null => { const p = stage.pick(e.clientX, e.clientY, 0.1), at = p && hexAt(p.x, p.z); return at && onPage(at, view.radius) ? at : null; };
  scene.addEventListener('pointermove', e => { const b = scene.getBoundingClientRect(); stage.lean(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1); hud.clear(e.clientX, e.clientY); if (e.pointerType !== 'touch') { pointer = { clientX: e.clientX, clientY: e.clientY }; byHand = true; aim(under(e)); } }, { signal });
  scene.addEventListener('pointerleave', () => { pointer = null; aim(null); }, { signal });
  // Touch has no hover: the first tap shows the result, the second does it.
  scene.addEventListener('pointerdown', e => {
    // What is lit is what is meant, even if the page has drifted under a resting pointer.
    const at = (e.pointerType !== 'touch' && byHand ? cursor : null) ?? under(e);
    if (!at) return;
    if (busy) { wish('field', () => press(at)); return; }
    if (e.pointerType === 'touch' && !(cursor && sameHex(cursor, at))) { aim(at); return; }
    press(at);
  }, { signal });

  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'f') { faster(); e.preventDefault(); return; }
    if (busy && e.key === ' ' && !view.result) { skip(); e.preventDefault(); return; }
    const c = view.choices, typed = e.key === '0' ? 10 : Number(e.key), skill = typed ? c?.skills[typed - 1] : undefined;
    if (skill) { byHand = byHand && !!pointer; wish(skill.id, () => pick(skill.id)); e.preventDefault(); return; }
    if (e.key === 'e') { wish('end', () => void act({ do: 'end' })); e.preventDefault(); return; }
    if (e.key === 'h' && (busy || c?.canHold)) { wish('hold', () => void act({ do: 'hold' })); e.preventDefault(); return; }
    if (busy) return;
    const ways: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (ways[e.key]) {
      const from = place(cursor ?? view.actors.find(a => a.id === c?.actor)?.at ?? { q: 0, r: 0 }), [dx, dz] = ways[e.key]!;
      const next = view.tiles.map(t => ({ at: t.at, p: place(t.at).sub(from) })).filter(t => t.p.x * dx + t.p.z * dz > 0.7 && t.p.length() < 2.2).sort((a, b) => Math.abs(a.p.x * dz) + Math.abs(a.p.z * dx) - Math.abs(b.p.x * dz) - Math.abs(b.p.z * dx))[0];
      byHand = false;
      if (next) aim(next.at);
    } else if (e.key === 'Enter' && e.target === scene) { if (cursor) press(cursor); }
    else if (e.key === 'Escape') { chosen = null; cursor = null; refresh(); }
    else return;
    e.preventDefault();
  }, { signal });

  // ---- the page opens
  hud.show(view); hud.choose(null, null, false, []); hud.pace(pace, false);
  stage.start();
  cover.classList.add('open');
  setTimeout(() => cover.remove(), 900);
  root.classList.add('ready', 'playing');
  // The page is ready before it unfolds, so that a leaf turned over it uncovers the land standing up.
  void unfold().catch(error => { console.error(error); emit({ type: 'failed', why: String(error) }); });

  async function unfold(): Promise<void> {
    await stage.clock.wait(260);
    audio.play('unfold');
    void world.open();
    await ground.open();
    await figures.open();
    overlay.open();
    opened = true;
    scene.focus({ preventScroll: true });
    setPace();
    // Said once, when the fight begins; not when the player comes back to it.
    if (arrived.before) { overlay.announce(arrived.opening.name, arrived.opening.text); await director.play({ events: arrived.before.events, view: arrived }); view = arrived; }
    busy = false; skipping = false;
    setPace();
    settle();
  }
});
export default mount;
