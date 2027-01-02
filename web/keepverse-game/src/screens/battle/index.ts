import { afterFight, bandCss, packOn, sent } from '#band';
import { blot, groundOf, puff, star } from '#art';
import { absent, boardCss, Cast, Field, Framing, noMarks, PITCH, Overlay, Pointing, standing, Tooltip, type FigureLayer, type GroundLayer, type OverlayLayer, type Captive, type Reach, type Spot, type TooltipLayer } from '#board';
import { defineScreen, h, type Cue } from '#kit';
import { hexKey, Refused, sameHex, type BattleCommand, type BattlePreview, type BattleView, type ContentId, type Hex, type Word } from '#port';
import { leaveFight, placeAfter } from '#people';
import { underTheirNames } from './called.ts';
import { hexAt, onPage, place, Stage, Vfx } from '#stage';
import css from './battle.css?inline';
import { Director, spotOf } from './director.ts';
import { burdened, packsDown, pileWords } from './gate.ts';
import { Guide } from './guide.ts';
import type { AudioLayer, HudLayer, PileLayer, WorldLayer } from './layers.ts';
import { Hud, KEYS } from './layers/hud.ts';
import { Piles } from './layers/piles.ts';
import { World } from './layers/world.ts';
import { marksOf, reachOf } from './reading.ts';
import { Wishes } from './wishes.ts';

const PACE = 'keepverse.pace', SKIP = 40;
/** What the port says to a command: what it would do, or why it cannot be given. */
type Answer = { preview: BattlePreview; why: null } | { preview: null; why: string | null };
const nothing: Answer = { preview: null, why: null };

export const mount = defineScreen(bandCss + boardCss + css, async ({ root, client: port, emit, theme, settings, say, sound, signal, onLeave }) => {
  const cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading')));
  const scene = h('div', { class: 'scene', tabindex: '0', role: 'application', 'aria-label': say('battle.field') });
  root.append(scene, cover);
  const client = underTheirNames(port);
  let arrived = await client.read('battle');
  if (signal.aborted) return;
  // Enemies may have acted before the first choice: the page opens on what was, and plays what happened since.
  let view: BattleView = arrived.before?.from ?? arrived;

  const stage = new Stage(scene, settings, { z: 1.2, y: 0, near: 1, pitch: PITCH });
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
  const piles: PileLayer = on('piles') ? stage.add(new Piles(root, stage, spots, theme)) : absent<PileLayer>();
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
    auto: () => wish('auto', () => void act({ do: 'auto' })), loosen: on => loosen(on),
    back: () => takeBack(), hold: () => hold(), end: () => wish('end', () => void act({ do: 'end' })), flee: () => void act({ do: 'leave' }), down: () => putDown(), weigh: on => { const next: BattleCommand | null = on && view.choices?.canPutDown ? { do: 'down' } : null; if (!busy && performance.now() > heard && next?.do !== peek?.do) { peek = next; refresh(); } }, why: what => ask({ do: what }).then(a => a.why), faster, skip,
    leave: () => { if (left) return; left = true; audio.play('page'); leaveFight(client).then(place => afterFight(client, place)).then(place => placeAfter(client, place)).then(place => emit({ type: 'go', place }), error => { left = false; emit({ type: 'failed', why: String(error) }); }); },
    mute: () => { if (sound.volume > 0) { loud = sound.volume; sound.volume = 0; } else sound.volume = loud || 0.8; return sound.volume === 0; },
  }, settings.volume === 0)) : absent<HudLayer>();
  const name = (id: string): string | null => view.words[id]?.name ?? null;
  // What lies over the board: the line of turns above, the hand below, a card and the buttons in the corners. All of it grows with the letters.
  const ruler = h('i', { style: 'position:absolute;height:var(--rem)' });
  root.append(ruler);
  const framing = stage.add(new Framing(stage, spots, () => {
    const rem = ruler.getBoundingClientRect().height, wide = Math.max(1, root.clientWidth), high = Math.max(1, root.clientHeight);
    overlay.under(rem * 5.1);
    const gate = root.querySelector<HTMLElement>('.gate:not(.over)');
    if (gate) return { window: { left: 0.03, right: 0.97, top: (rem * 5.6) / high, bottom: gate.offsetTop / high }, taken: [] };
    return { window: { left: 0.03, right: 0.97, top: (rem * 5.6) / high, bottom: 1 - (rem * 7.1) / high }, taken: [{ left: 0, right: (rem * 23.5) / wide, top: 1 - (rem * 15) / high, bottom: 1 }, { left: 1 - (rem * 11.6) / wide, right: 1, top: 1 - (rem * 16.6) / high, bottom: 1 }] };
  }));

  // ---- the player's choice
  let captives: readonly Captive[] = [], perIll = 0;
  let busy = true, heard = 0, opened = false, chosen: ContentId | null = null, asked = 0;
  /** An order that is only looked at, because the pointer rests on its button. */
  let peek: BattleCommand | null = null;
  const guide = new Guide(), wishes = new Wishes(), seen = new Map<string, Promise<Answer>>();

  await Promise.all([vfx.load(), (world as Partial<World>).load?.(), ground.lay(view.tiles), figures.enter(here())]);
  if (signal.aborted) return;
  overlay.enter(here());
  /** Who bears what, and what lies there. */
  const laden = (v: BattleView) => { piles.show(v.piles); for (const a of v.actors.filter(standing)) figures.bear(a.id, packOn(a, v.piles)); };
  laden(view);
  const director = new Director({ stage, ground, figures, vfx, piles, hud, overlay, audio, spots, theme, name, say, words: view.words }, view);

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
    const c = busy ? null : view.choices, { cursor } = hand, over = cursor ? here().find(a => sameHex(a.at, cursor)) : undefined, skill = c?.skills.find(s => s.id === chosen) ?? null;
    const command = cursor && c ? meaning(cursor) : c ? peek : null, blow = command?.do === 'skill';
    const draw = (p: BattlePreview | null, reach: readonly Reach[] | null = null, then: readonly Captive[] = []) => {
      const touched = blow ? (p?.outcomes ?? []).map(o => o.actor).filter(id => id !== c?.actor) : [], aimed = touched.length ? touched : over && over.id !== c?.actor ? [over.id] : [];
      ground.mark(c ? marksOf(view, skill, cursor, command, p, reach) : noMarks);
      tooltip.preview(blow ? p : null, then, perIll);
      figures.warm(aimed);
      overlay.point(c?.actor ?? (own ? view.choices?.actor ?? null : null), blow ? aimed : []);
      overlay.intents(c ? (p ?? view).intents : [], skill ? null : over?.id ?? null);
      piles.threaten(c ? (p ?? view).intents : []);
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
    const still = () => turn === asked && !busy;
    if (command) void ask(command).then(async ({ preview }) => {
      if (!still()) return;
      draw(preview);
      if (!preview) return;
      if (command.do === 'skill') { const then = await takenBy(command, preview); if (still() && then.length) draw(preview, null, then); }
      if (command.do !== 'move') return;
      const price = priceOf(preview);
      if (price) explain(command.to, price.why, price.also);
      // A pointer that only passes asks for nothing more.
      await new Promise(done => setTimeout(done, 130));
      if (!still()) return;
      const reach = await reachFrom(command.to);
      if (still() && reach) { draw(preview, reach); explain(command.to, price?.why, price?.also, reach); }
    });
    // An enemy, or a hex while a skill is in hand: the answer comes at once. An empty hex too far to walk to waits for a resting pointer.
    else if (vain?.do === 'skill') void ask(vain).then(a => { if (turn === asked && !busy && hand.cursor && a.why) explain(hand.cursor, a.why, pileWords(view, hand.cursor, say)); });
  };

  /** What a blow does to the chance of taking those it touches: whoever falls of it falls as they are bound now, everybody else is as the rules foresee them. */
  const takenBy = async (command: BattleCommand, p: BattlePreview): Promise<readonly Captive[]> => {
    const touched = captives.filter(c => p.outcomes.some(o => o.actor === c.actor)), falls = (c: Captive) => p.outcomes.some(o => o.actor === c.actor && o.falls);
    if (!touched.length) return [];
    const then = touched.every(falls) ? [] : await client.preview('battle.act', command, 'captures').then(v => v.here, () => []);
    return touched.map(c => (falls(c) ? c : then.find(t => t.actor === c.actor) ?? c));
  };
  const readCaptives = () => client.read('captures').then(v => { perIll = v.perStatus; return v.here; }, () => []);

  /** Whom the one whose turn it is could strike from a hex: the rules show the field as it would be then. Null where they will not say. */
  const reachFrom = (to: Hex): Promise<readonly Reach[] | null> => {
    const key = hexKey(to), me = view.choices?.actor ?? '';
    let answer = reaches.get(key);
    if (!answer) reaches.set(key, (answer = client.preview('battle.act', { do: 'move', to }, 'battle').then(then => reachOf(then, me), () => null)));
    return answer;
  };
  const reaches = new Map<string, Promise<readonly Reach[] | null>>();

  /** What the way to a hex does to whoever walks it is said there before the press, and not after. */
  const priceOf = (p: BattlePreview): { why: string; also: readonly Word[] } | null => {
    const me = view.choices?.actor, o = p.outcomes.find(x => x.actor === me), lost = o ? o.hp.before - o.hp.after : 0, bodies = o ? o.bodies.before - o.bodies.after : 0;
    const marks = p.events.flatMap(e => (e.type === 'Status' && e.actor === me && !e.gone ? [e] : [])), hits = p.events.flatMap(e => ((e.type === 'Hit' || e.type === 'Tick') && e.actor === me ? [e.source] : [])), where = marks.map(e => view.words[e.source]?.name).find(Boolean);
    if (lost <= 0 && !where) return null;
    const why = lost > 0 ? (bodies > 0 ? say('battle.wayCostsBodies', { n: lost, bodies }) : say('battle.wayCosts', { n: lost })) : say('battle.wayThrough', { what: where! });
    return { why, also: [...new Set([...hits, ...marks.map(e => e.status.id)])].map(id => view.words[id]).filter(w => w !== undefined) };
  };

  /** What the statuses of an actor, or the ground, mean: told after the pointer has rested there. */
  let resting = 0;
  const explain = (at: Hex | null, why: string | null = null, also: readonly Word[] = [], reach: readonly Reach[] | null = null) => {
    clearTimeout(resting);
    tooltip.explain(null, []);
    if (!at) return;
    const over = here().find(a => sameHex(a.at, at)), ground = view.tiles.find(t => sameHex(t.at, at))!.ground, spot = () => stage.project(place(at, 0.1).setZ(place(at).z + 1.05));
    // What is about to land here, and what it would do as everybody stands now.
    const doom = view.marks.filter(m => m.hexes.some(h => sameHex(h, at))).map(m => ({ ...view.words[m.skill]!, text: m.harms.length ? say('battle.doom', { who: m.harms.map(x => `${view.actors.find(a => a.id === x.actor)?.name ?? ''} \u2212${x.amount}`).join(', ') }) : say('battle.doomNobody') }));
    const taken = captives.find(c => c.actor === over?.id), words = [...doom, ...pileWords(view, at, say), ...(taken ? [{ name: say('battle.captive'), text: `${say(taken.bound ? 'battle.captiveBound' : 'battle.captiveOpen', { n: taken.chance })}${perIll ? ` ${say('battle.perIll', { n: perIll })}.` : ''}` }] : []), ...[...new Set([...(over?.statuses ?? []).map(s => s.id), ...(groundOf(ground) === groundOf('ground.open') ? [] : [ground])])].map(id => view.words[id]).filter(w => w !== undefined)];
    if (why || reach) { tooltip.explain(spot(), why ? also : words, why, reach); return; }
    const vain = meaning(at) ? null : attempt(at);
    resting = window.setTimeout(() => void (vain ? ask(vain) : Promise.resolve(nothing)).then(a => { if (hand.cursor && sameHex(hand.cursor, at) && !busy && (words.length || a.why)) tooltip.explain(spot(), words, a.why); }), 420);
  };
  onLeave(() => clearTimeout(resting));

  const act = async (command: BattleCommand): Promise<void> => {
    if (busy || !view.choices) return;
    own = command.do === 'move' || command.do === 'skill' || command.do === 'back';
    wishes.watch(own ? view.choices.actor : null);
    busy = true; hand.cursor = null; chosen = null; warned = null; peek = null;
    audio.play('select');
    guide.did();
    refresh(); setPace();
    let why = '';
    try {
      const step = await client.send('battle.act', command);
      await director.play(step);
      view = step.view;
    } catch (error) {
      // Refused, or lost on the way: the field shows what is true now and says why, and the fight goes on.
      why = error instanceof Error ? error.message : String(error);
      audio.play('denied');
      view = await client.read('battle').catch(() => view);
    }
    seen.clear(); reaches.clear();
    captives = await readCaptives();
    busy = false; own = false; skipping = false; setPace();
    settle();
    complain(why);
  };
  /** Says over whoever chooses next why the last order was not followed. Until `heard` a button that comes back under the pointer does not talk over it. */
  const complain = (why: string | null) => { const at = view.actors.find(a => a.id === view.choices?.actor)?.at; if (why && at) { explain(at, why); heard = performance.now() + 2500; } };

  /** Does what was pressed, now or, while something is being shown, right after it. */
  const wish = (mark: string, run: () => void): void => {
    if (!busy) run();
    else if (wishes.keep(mark, run)) { audio.play('hover'); refresh(); }
  };

  /** Takes a skill in hand, or says why it stays where it is. */
  const pick = (id: ContentId | null): void => {
    const s = view.choices?.skills.find(s => s.id === id);
    if (id && !(s?.open && !s.cooldown)) { audio.play('denied'); hud.refuse(id); return; }
    // One that only lacks a target, or its turn, is taken in hand all the same: it says why, and so does every hex pointed at.
    if (id && !s?.ready) hud.refuse(id);
    chosen = id;
    audio.play(id ? 'select' : 'hover');
    hand.take(id ? s!.targets[0] ?? null : null);
    scene.focus({ preventScroll: true });
    refresh();
  };

  /** All of them decide for themselves, one turn after another, until the fight ends or the player takes the reins again. */
  let loose = false, unasked: (() => void) | null = null;
  const loosen = (on: boolean) => { if (loose === on || view.result) return; loose = on; hud.loose(on); audio.play(on ? 'turn' : 'select'); if (on) { unasked?.(); onward(); } else scene.focus({ preventScroll: true }); };
  const onward = () => { if (loose && !busy && view.choices && !view.result) setTimeout(() => { if (loose && !busy && !signal.aborted) void act({ do: 'auto' }); }, 160); };

  /** The board is at rest: show it, and either ask for the next choice or close the fight. */
  const settle = () => {
    overlay.captives(captives);
    hud.show(view);
    ground.doom(view.marks);
    if (view.result) { busy = true; loose = false; hud.loose(false); hud.choose(null, null, false, []); overlay.hint(null, null); hud.end(view.result); return; }
    framing.show([...(view.choices?.move ?? []), ...(view.choices?.skills.flatMap(s => s.targets) ?? [])]);
    wishes.grant(view.choices?.actor ?? null, () => !busy);
    refresh();
    onward();
  };

  /** A walk that kills whoever walks is done only when it is pressed twice. */
  let warned: string | null = null;
  const walk = async (command: Extract<BattleCommand, { do: 'move' }>): Promise<void> => {
    const key = JSON.stringify(command), { preview } = await ask(command);
    if (busy) return;
    if (warned !== key && preview?.outcomes.some(o => o.actor === view.choices?.actor && o.falls)) { warned = key; audio.play('denied'); explain(command.to, say('battle.deadly')); return; }
    await act(command);
  };
  /** Pressed while a skill is still being shown, they may not be allowed any more when its time comes. */
  const hold = () => wish('hold', () => { if (view.choices?.canHold) void act({ do: 'hold' }); });
  const putDown = () => wish('down', () => { if (view.choices?.canPutDown) void act({ do: 'down' }); });
  const takeBack = () => { if (!busy && view.choices?.canTakeBack) void act({ do: 'back' }); };

  const press = (at: Hex) => {
    const command = meaning(at), vain = command ? null : attempt(at);
    if (command) { void (command.do === 'move' ? walk(command) : act(command)); return; }
    // The skill stays in hand: the player sees why this target will not do and can take another.
    audio.play('denied');
    if (vain) void ask(vain).then(a => { if (a.why && !busy) explain(at, a.why); });
  };
  const hand = new Pointing(stage, scene, {
    has: at => onPage(at, view.radius), from: () => view.actors.find(a => a.id === view.choices?.actor)?.at ?? null, free: () => !busy, press, later: at => wish('field', () => press(at)),
    who: (x, y) => {
      const id = overlay.at(x, y) ?? figures.at(x, y), a = typeof id === 'string' ? here().find(a => a.id === id) : undefined;
      // A friend is no aim while no skill is in hand, so it does not stand in the way of a hex one could walk to. An enemy always counts.
      if (a?.side === 'warband' && !chosen) { const p = stage.pick(x, y, 0.1), at = p && hexAt(p.x, p.z); if (at && view.choices?.move.some(m => sameHex(m, at))) return null; }
      return a?.at ?? null;
    },
    over: at => { if (at && meaning(at)) audio.play('hover'); refresh(); }, moved: (x, y) => { hud.clear(x, y); const b = scene.getBoundingClientRect(); framing.turn(x - b.left, y - b.top); },
  }, signal);

  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'f') { faster(); e.preventDefault(); return; }
    if (loose && e.key === 'Escape') { loosen(false); e.preventDefault(); return; }
    if (e.key === 'a') { wish('auto', () => void act({ do: 'auto' })); e.preventDefault(); return; }
    if (e.key === 'A') { loosen(!loose); e.preventDefault(); return; }
    if (busy && e.key === ' ' && !view.result) { skip(); e.preventDefault(); return; }
    const c = view.choices, typed = e.code === 'Minus' ? KEYS.indexOf('-') : e.key.length === 1 ? KEYS.indexOf(e.key) : -1, skill = c?.skills[typed];
    if (skill) { hand.keyed(); wish(skill.id, () => pick(skill.id)); e.preventDefault(); return; }
    if (e.key === 'e') { wish('end', () => void act({ do: 'end' })); e.preventDefault(); return; }
    if (e.key === 'z' || e.key === 'Backspace') { takeBack(); e.preventDefault(); return; }
    if (e.key === 'p' && (busy || c?.canPutDown)) { putDown(); e.preventDefault(); return; }
    if (e.key === 'h' && (busy || c?.canHold)) { hold(); e.preventDefault(); return; }
    if (busy) return;
    if (hand.key(e.key, e.target === scene)) { /* The board took it. */ }
    else if (e.key === 'Escape') { chosen = null; hand.cursor = null; refresh(); }
    else return;
    e.preventDefault();
  }, { signal });

  // ---- the page opens
  hud.show(view); hud.choose(null, null, false, []); hud.pace(pace, false); ground.doom(view.marks);
  framing.all(view.tiles.map(t => t.at));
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
    let no: string | null = null;
    // What weighs on somebody can be put down before the fight, and only then without losing a turn.
    if (!loose && arrived.before && burdened(arrived).length) no = await gate();
    opened = true;
    scene.focus({ preventScroll: true });
    setPace();
    // Said once, when the fight begins; not when the player comes back to it.
    if (arrived.before) { overlay.announce(arrived.opening.name, arrived.opening.text); await director.play({ events: arrived.before.events, view: arrived }); view = arrived; }
    captives = await readCaptives();
    busy = false; skipping = false;
    setPace();
    settle();
    complain(no);
  }

  /** Resolves with why the packs stay where they are, when that was refused. The fight begins all the same. */
  async function gate(): Promise<string | null> {
    const ask = (who: readonly string[]) => client.preview('battle.down', { who }).catch(() => null);
    const show = (v: BattleView) => { laden(v); hud.show({ ...v, order: v.order }); overlay.intents(v.intents); piles.threaten(v.intents); };
    root.classList.add('at-gate'); show(view);
    const frame = () => framing.all(view.tiles.map(t => t.at)), who = await packsDown(root, arrived, { say, signal, sound, ask, show, laid: frame, asks: go => { unasked = go; if (loose) go(); } }), had = arrived.actors.filter(a => a.down).map(a => a.id);
    unasked = null;
    if (signal.aborted) return null;
    root.classList.remove('at-gate'); frame();
    let why: string | null = null;
    if (who.length !== had.length || who.some(id => !had.includes(id))) ({ now: arrived, why } = await sent(client.send('battle.down', { who }).then(s => s.view), () => client.read('battle'), arrived));
    if (why) audio.play('denied');
    view = arrived.before?.from ?? arrived;
    laden(view); hud.show(view); director.begin(view); overlay.intents([]);
    return why;
  }
}, 'land');
export default mount;
