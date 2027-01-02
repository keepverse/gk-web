import { crest, elementArtOf, figureOf, groundOf, iconOf, inkOf, shaft, skillArtOf, spring, type SkillArt } from '#art';
import { packOn } from '#band';
import { bodyOf, standing, type FigureLayer, type GroundLayer, type OverlayLayer, type Spot } from '#board';
import { chance, ease, elementOf, isCue, motion, type Theme, type Say } from '#kit';
import type { ActorView, BattleStep, BattleView, Hex, MarkView, PileView, StatusView } from '#port';
import { place, type Stage, type Vfx } from '#stage';
import { Vector3 } from 'three';
import type { AudioLayer, HudLayer, PileLayer } from './layers.ts';
import { lengthOfAll, score, type Cue, type Walk } from './score.ts';

export interface Stagehands {
  stage: Stage; ground: GroundLayer; figures: FigureLayer; vfx: Vfx; piles: PileLayer; hud: HudLayer; overlay: OverlayLayer; audio: AudioLayer; spots: Map<string, Spot>; theme: Theme;
  /** Name of a source or boost, or null when nobody knows it. */
  name: (id: string) => string | null;
  say: Say;
  /** What statuses and sources mean, in the words of the rules. */
  words: BattleView['words'];
}
type Of<T extends Cue['type']> = T extends 'Moved' ? Walk : Extract<Cue, { type: T }>;
type Shown = Omit<ActorView, 'statuses'> & { statuses: StatusView[] };
interface Blow { art: SkillArt; tags: readonly string[]; from: Vector3; by: string; source: string; last: Vector3 | null }

const FLOOR = 0.12;
/** The longest the player should wait for all enemies together, in milliseconds. */
const ENEMIES = 2500;
export const spotOf = (a: ActorView): Spot => { const p = place(a.at), art = figureOf(bodyOf(a)); return { x: p.x, y: FLOOR, z: p.z, tall: 1.8 + art.hover * 0.6, facing: a.side === 'enemy' ? -1 : 1 }; };

/** Plays what the port says happened, beat by beat. It adds weight and timing, never facts. */
export class Director {
  readonly #c: Stagehands;
  readonly #dice = chance(8);
  /** The state on show; events change it, the view at the end confirms it. */
  #shown = new Map<string, Shown>();
  #view: BattleView;
  #next: BattleView;
  #blow: Blow | null = null;
  #settling: Promise<unknown>[] = [];
  #said = new Set<string>();
  #swing = 0;
  /** Who was named as the cause of what comes next, and the name that was said. */
  #cause: string | null = null;
  #named: string | null = null;
  /** The turn that is played is its owner's own. */
  #stray = false;

  constructor(crew: Stagehands, view: BattleView) { this.#c = crew; this.#view = this.#next = view; this.#learn(view); }

  #marks: readonly Omit<MarkView, 'harms'>[] = [];
  /** Every pack that is off its owner's back, by that owner. */
  #packs = new Map<string, PileView>();
  /** Also of those who are gone. */
  readonly #names = new Map<string, string>();

  #learn(view: BattleView): void { this.#view = view; this.#packs = new Map(view.piles.map(p => [p.owner, p])); for (const a of view.actors) this.#names.set(a.id, a.name); this.#marks = view.marks; this.#shown = new Map(view.actors.filter(standing).map(a => [a.id, { ...a, hp: { ...a.hp }, bodies: { ...a.bodies }, statuses: [...a.statuses] }])); }
  /** The fight begins anew, from this. */
  begin(view: BattleView): void { this.#next = view; this.#learn(view); }
  get #hurried(): boolean { return this.#c.stage.clock.rate > 4; }

  async play(step: BattleStep): Promise<void> {
    this.#next = step.view; this.#said.clear();
    const places = new Map([...this.#shown.values()].map(a => [a.id, a.at]));
    this.#view = { ...step.view, order: this.#view.order, round: this.#view.round };
    const cues = score(step.events, places), { clock } = this.#c.stage;
    // A turn one of the player's own takes for itself is watched like an enemy's.
    const strays = (k: number) => cues.slice(k, k + 3).flat().some(e => e.type === 'Triggered' && e.source === 'astray' && e.actor === (cues[k]![0] as { actor?: string }).actor), theirs = (k: number) => cues[k]![0]?.type === 'Turn' && (this.#shown.get((cues[k]![0] as { actor: string }).actor)?.side === 'enemy' || strays(k));
    for (const [n, together] of cues.entries()) {
      const turn = together[0]?.type === 'Turn' ? this.#shown.get(together[0].actor) : undefined;
      if (turn) this.#stray = strays(n);
      if (turn?.side === 'warband' && !this.#stray) clock.hurry = 1;
      // Everything the enemies do until the player's next turn fits into a few seconds, however many they are.
      if (turn && theirs(n) && clock.hurry === 1) {
        const end = cues.findIndex((c, k) => k > n && c[0]?.type === 'Turn' && !theirs(k));
        clock.hurry = Math.min(3.2, Math.max(1, (lengthOfAll(cues.slice(n, end < 0 ? undefined : end)) + 450) / ENEMIES));
      }
      await Promise.all(together.map((e, i) => this.#one(e, i)));
    }
    await Promise.all(this.#settling.splice(0));
    clock.hurry = 1;
    this.#learn(step.view);
    this.#c.piles.show(step.view.piles);
    for (const a of this.#shown.values()) this.#c.figures.bear(a.id, packOn(a, step.view.piles));
    for (const a of this.#shown.values()) { const p = place(a.at), s = this.#c.spots.get(a.id); if (s) Object.assign(s, { x: p.x, y: FLOOR, z: p.z }); this.#label(a.id); }
    this.#c.figures.warm([]);
    if (!step.view.result) { this.#swing = 0; this.#c.stage.look(); }
  }

  /** What a newer server tells and this page cannot show yet goes by unseen. */
  async #one(e: Cue, i: number): Promise<void> { await (this.#plays[e.type] as ((e: Cue, i: number) => Promise<unknown> | void) | undefined)?.call(this, e, i); }

  #spot(id: string): Vector3 { const s = this.#c.spots.get(id); return s ? new Vector3(s.x, s.y, s.z) : new Vector3(); }
  #chest(id: string): Vector3 { return this.#spot(id).add(new Vector3(0, (this.#c.spots.get(id)?.tall ?? 2) * 0.5, 0.35)); }
  #label(id: string): void { const a = this.#shown.get(id); if (!a) return; this.#c.overlay.set(id, { hp: a.hp.now, max: a.hp.max, ward: a.ward, bodies: a.bodies.now, statuses: a.statuses.filter(s => s.id !== 'status.ward'), control: a.control }); this.#c.figures.wear(id, a.statuses, a.ward); }
  #at(h: Hex): string | null { const p = place(h); for (const [id, s] of this.#c.spots) if (this.#shown.has(id) && Math.hypot(s.x - p.x, s.z - p.z) < 0.6) return id; return null; }
  #why(ids: readonly string[]): string | undefined { return [...new Set(ids.map(b => this.#c.name(b)).filter(n => n && n !== this.#named))].join(', ') || undefined; }

  /** Brings the camera to two places and turns it until one no longer stands before the other. */
  #focus(a: Vector3, b: Vector3, near: number): void {
    const dx = b.x - a.x, dz = b.z - a.z, flat = Math.hypot(dx, dz);
    this.#swing = flat > 0.5 && Math.abs(dx) < Math.abs(dz) * 1.4 ? 0.4 * Math.sign(-dz * (dx || 1)) : 0;
    this.#c.stage.look({ x: (a.x + b.x) * 0.47, z: (a.z + b.z) * 0.46, y: 0.95, near: Math.max(near, flat * 0.085), swing: this.#swing, pitch: 0.84 });
  }

  /** Steps aside before a blow by hand, so that the one who is struck stays in sight. Returns the way back. */
  #aside(id: string, to: Vector3, ms: number): () => void {
    const s = this.#c.spots.get(id), a = this.#shown.get(id), { clock } = this.#c.stage;
    if (!s || !a) return () => {};
    const c = Math.cos(this.#swing), n = Math.sin(this.#swing), gap = (to.x - s.x) * c - (to.z - s.z) * n, art = figureOf(bodyOf(a)), lunge = (art.poses.strike?.reach ?? 0) * 1.7 * art.size;
    const need = Math.min(0.85, Math.max(0, 1.3 + lunge - Math.abs(gap))) * -Math.sign(gap || 1), from = { x: s.x, z: s.z };
    void clock.tween(ms, k => { s.x = from.x + need * c * k; s.z = from.z - need * n * k; }, ease.out);
    return () => void clock.tween(240, k => { s.x = from.x + need * c * (1 - k); s.z = from.z - need * n * (1 - k); }, ease.inOut);
  }

  async #swingAt(by: string, to: Vector3, art: SkillArt, quick: boolean): Promise<void> {
    const c = this.#c, { clock } = c.stage, from = this.#spot(by), way = to.x - from.x || (c.spots.get(by)?.facing ?? 1), close = from.distanceTo(to) < 2.2;
    await c.figures.face(by, way);
    const back = close ? this.#aside(by, to, quick ? 130 : 210) : () => {};
    await c.figures.pose(by, art.before, quick ? 130 : 210);
    c.audio.play(art.form === 'shot' ? 'arrow' : 'swing', art.weight);
    const act = c.figures.pose(by, art.action, 85), chest = this.#chest(by), angle = Math.atan2(-(to.z - from.z) * 0.6, to.x - from.x);
    if (art.form === 'blow') void c.vfx.stroke(chest, angle + 1.5 * Math.sign(way), angle - 1.1 * Math.sign(way), 1.15, 0.5, c.theme.paperLight, '#ffffff', -0.35, 220);
    await act;
    this.#settling.push(clock.wait(quick ? 170 : 240).then(() => { back(); return c.figures.pose(by, 'rest', 300); }));
  }

  async #shoot(by: string, target: Vector3, tags: readonly string[]): Promise<void> {
    const c = this.#c, chest = this.#chest(by), el = elementArtOf(tags), far = chest.distanceTo(target), shots = Math.max(1, this.#shown.get(by)?.bodies.now ?? 1);
    await Promise.all(Array.from({ length: shots }, (_, i) => c.stage.clock.wait(i * 55).then(() => c.vfx.fly(el.rise ? el.rise(this.#dice) : shaft(elementOf(tags).ink), chest.clone(), target.clone().add(new Vector3((i - 1) * 0.16, i * 0.12, 0)), 0.5 + far * 0.1, 120 + far * 30, { trail: el.sparks ?? c.theme.paperLight, size: el.rise ? 0.34 : 0.62, glow: el.glow }))));
  }

  /** One entry per thing that can be played. A new event needs one more here and nothing else. */
  readonly #plays: { [T in Cue['type']]: (e: Of<T>, i: number) => Promise<unknown> | void } = {
    RoundStart: e => { this.#view = { ...this.#view, round: e.round }; },
    RoundEnd: () => {},
    StoodUp: () => {},
    Pool: () => {},

    Turn: async e => {
      const a = this.#shown.get(e.actor), c = this.#c;
      if (!a) return;
      const order = this.#view.order, at = order.findIndex(t => t.actor === e.actor && t.state !== 'done');
      const rest = [...order.slice(at + 1).filter(t => this.#shown.has(t.actor)), ...(order.length < 12 ? [...this.#shown.keys()].map(actor => ({ actor, round: 'next' as const, state: 'waiting' as const, astray: false })) : [])];
      this.#view = { ...this.#view, order: [{ actor: e.actor, round: 'now', state: 'active', astray: this.#stray }, ...rest] };
      c.hud.turn(this.#view.order, this.#view.round);
      c.overlay.point(e.actor, []);
      if (a.side === 'warband' && !this.#stray) { c.audio.play('turn'); this.#swing = 0; c.stage.look(); return; }
      await c.stage.clock.wait(170);
    },

    Arrived: e => this.#arrive(e.actor, e.at, e.source),

    Moved: async e => {
      const c = this.#c, { clock } = c.stage, { figures, audio, vfx } = c;
      const s = c.spots.get(e.actor), a = this.#shown.get(e.actor);
      if (!s || !a) return;
      const points = e.path.map(h => place(h, FLOOR)), first = points[0]!, last = points.at(-1)!;
      a.at = e.path.at(-1)!;
      if (points.length < 2) return;
      const glide = (ms: number, curve: typeof ease.out, lift: (k: number) => number) => clock.tween(ms, k => {
        const along = k * (points.length - 1), i = Math.min(points.length - 2, Math.floor(along)), p = points[i]!.clone().lerp(points[i + 1]!, along - i);
        s.x = p.x; s.z = p.z; s.y = FLOOR + lift(k);
      }, curve);
      if (e.how === 'pushed') { vfx.dust(this.#spot(e.actor), 4, 1); await glide(110 + 70 * (points.length - 1), ease.out, k => Math.sin(k * Math.PI) * 0.12); vfx.dust(this.#spot(e.actor), 2, 0.8); return; }
      if (e.how === 'back') { audio.play('rustle'); await glide(200, ease.inOut, k => Math.sin(k * Math.PI) * 0.35); return; }
      // Two change places: both are on their way at the same time.
      if (e.how === 'swap') { audio.play('unfold'); vfx.dust(first, 3, 0.9); this.#settling.push(glide(360, ease.inOut, k => Math.sin(k * Math.PI) * 0.8).then(() => vfx.dust(last, 3, 0.9))); await clock.wait(60); return; }
      if (e.how === 'leap') { vfx.dust(first, 6, 1); audio.play('unfold'); await figures.fold(e.actor, () => { s.x = last.x; s.z = last.z; vfx.dust(last, 6, 1); }); return; }
      await figures.face(e.actor, last.x - first.x);
      if (e.how === 'charge') {
        this.#focus(first, last, 0.62);
        void figures.pose(e.actor, 'strike', 90);
        audio.play('swing', 1.2);
        const puffs = clock.every(() => { if (this.#dice() < 0.4) vfx.dust(this.#spot(e.actor), 2, 1.1); });
        await glide(110 + 62 * points.length, ease.in, k => Math.abs(Math.sin(k * Math.PI * (points.length - 1))) * 0.1);
        puffs();
        if (!this.#hurried) c.stage.kick(last.x - first.x > 0 ? 1 : -1, 0.3, 0.8);
        this.#settling.push(clock.wait(260).then(() => figures.pose(e.actor, 'rest', 300)));
        return;
      }
      if (e.how === 'dash') {
        this.#focus(first, last, 0.56);
        void figures.pose(e.actor, 'ready', 110);
        audio.play('swing', 1);
        await clock.wait(120);
        vfx.dust(first, 6, 1.2);
        await glide(90 + 50 * points.length, ease.in, () => 0);
        return;
      }
      if (e.how === 'fly') { audio.play('unfold'); await glide(240 + 70 * points.length, ease.inOut, k => Math.sin(k * Math.PI) * 1.1); audio.play('step'); return; }
      const step = Math.max(110, motion.step - points.length * 14);
      for (let i = 1; i < points.length; i++) {
        const from = points[i - 1]!, to = points[i]!;
        await clock.tween(step, k => { s.x = from.x + (to.x - from.x) * k; s.z = from.z + (to.z - from.z) * k; s.y = FLOOR + Math.sin(Math.PI * k) * 0.26; }, ease.inOut);
        audio.play('step');
        vfx.dust(to, 2, 0.6);
      }
      s.y = FLOOR;
    },

    Swing: async e => {
      const c = this.#c, name = c.name(e.source), to = this.#spot(e.target), art = skillArtOf('', e.tags);
      this.#blow = { art: { ...art, weight: 0.75 }, tags: e.tags, from: this.#spot(e.actor), by: e.actor, source: e.source, last: null };
      // A trigger has already said its name.
      if (name && this.#cause !== e.actor) c.overlay.caption(e.actor, name);
      this.#cause = null;
      this.#focus(this.#spot(e.actor), to, 0.58);
      this.#aim(e.actor, [e.target]);
      await this.#swingAt(e.actor, to, { ...art, weight: 0.75 }, true);
      if (art.form === 'shot') await this.#shoot(e.actor, this.#chest(e.target), e.tags);
    },

    Acted: async e => {
      const c = this.#c, { clock } = c.stage, art = skillArtOf(e.skill, e.tags), el = elementArtOf(e.tags), ink = elementOf(e.tags);
      const from = this.#spot(e.actor), to = place(e.at, FLOOR), target = this.#at(e.at), struck = [...new Set([e.at, ...e.area].map(h => this.#at(h)).filter((t): t is string => !!t && t !== e.actor))];
      this.#blow = { art, tags: e.tags, from, by: e.actor, source: e.source, last: null }; this.#named = null;
      // The player knows what he chose himself. What the other side does is named, unless it is the blow everyone has.
      const word = this.#shown.get(e.actor)?.side === 'enemy' && !e.tags.includes('Strike') ? c.name(e.skill) : null;
      if (word) c.overlay.caption(e.actor, word);
      // What was marked comes true: the ground lets go of it, and the run itself is a move.
      this.#marks = this.#marks.filter(m => m.actor !== e.actor); c.ground.doom(this.#marks);
      if (art.form === 'rush') { this.#focus(from, place(e.area.at(-1) ?? e.at, FLOOR), 0.62); await c.figures.face(e.actor, to.x - from.x || 1); await c.figures.pose(e.actor, 'ready', 170); return; }
      if (art.form === 'leap' || art.form === 'go') { void c.figures.pose(e.actor, art.before, 90); this.#settling.push(clock.wait(420).then(() => c.figures.pose(e.actor, 'rest', 260))); return; }
      if (art.form === 'pour') {
        const a = this.#chest(e.actor), b = to.clone().setY(0.25), tint = art.ink ?? ink.ink;
        this.#focus(from, to, 0.6); this.#aim(e.actor, struck);
        await c.figures.face(e.actor, to.x - from.x || (c.spots.get(e.actor)?.facing ?? 1));
        await c.figures.pose(e.actor, art.before, 130); void c.figures.pose(e.actor, art.action, 100);
        c.audio.play(art.ink && e.tags.includes('Fire') ? 'Fire' : 'rustle', 0.7);
        const arc = (k: number) => a.clone().lerp(b, k).add(new Vector3(0, Math.sin(k * Math.PI) * 0.9, 0));
        await c.vfx.thread([0, 0.2, 0.4, 0.6, 0.8, 1].map(arc), tint, '#ffffff', 0.1, 220, { shine: 1.4, hold: 160 });
        c.vfx.sparks(b, tint, 16, 1);
        this.#settling.push(clock.wait(240).then(() => c.figures.pose(e.actor, 'rest', 300)));
        return;
      }
      if (art.form === 'breath' || art.form === 'gust') { await this.#beast(e, art, struck); return; }
      const calm = ['gift', 'thread', 'order', 'doom', 'bind'].includes(art.form);
      this.#focus(from, to, calm ? 0.7 : 0.53);
      this.#aim(e.actor, struck);
      if (calm) { await c.figures.pose(e.actor, art.before, 120); void c.figures.pose(e.actor, art.action, 110); this.#settling.push(clock.wait(520).then(() => c.figures.pose(e.actor, 'rest', 300))); }
      if (art.form === 'order') { c.audio.play('select'); await c.vfx.lift(banner(iconOf(e.skill, e.tags), ink.ink), this.#chest(e.actor).add(new Vector3(0, 0.4, 0.2)), 0.8, 0.5); return; }
      if (art.form === 'thread') { const a = this.#chest(e.actor), b = target ? this.#chest(target) : to.clone().setY(1), up = new Vector3(0, 0.9, 0); c.audio.play('heal'); await c.vfx.thread(target === e.actor ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => a.clone().add(new Vector3(Math.cos(i * 1.3) * 0.7, i * 0.16 - 0.7, Math.sin(i * 1.3) * 0.5))) : [a, a.clone().lerp(b, 0.3).add(up), a.clone().lerp(b, 0.7).add(up), b], '#c22f4c', '#ff9db0', 0.05, 340, { hold: 500 }); return; }
      if (art.form === 'bind') {
        // The cord flies over, goes around them twice and is pulled tight.
        const a = this.#chest(e.actor), b = target ? this.#chest(target) : to.clone().setY(1);
        c.audio.play('swing', 0.6); void c.vfx.thread([a, a.clone().lerp(b, 0.5).add(new Vector3(0, 0.7, 0)), b], '#a52a48', '#e3a72c', 0.05, 170, { hold: 380 });
        await clock.wait(150); c.audio.play('rustle');
        await c.vfx.thread(Array.from({ length: 17 }, (_, i) => b.clone().add(new Vector3(Math.cos(i * 0.79) * 0.78, 0.34 - i * 0.045, Math.sin(i * 0.79) * 0.6))), '#a52a48', '#e3a72c', 0.05, 300, { hold: 120 });
        c.audio.play('stone', 0.7); c.vfx.sparks(b, '#e77b92', 14, 0.8);
        return;
      }
      if (calm) { if (art.form === 'doom') await this.#sweep(e.area, el, ink.ink, 30); return; }

      await this.#swingAt(e.actor, to, art, false);
      const chest = this.#chest(e.actor), cue = e.tags.find(isCue);
      if (art.form === 'wave') {
        const way = Math.sign(to.x - from.x || 1), angle = Math.atan2(-(to.z - from.z) * 0.6, to.x - from.x), far = from.distanceTo(to);
        void c.vfx.stroke(from.clone().setY(0.7), angle + 1.9 * way, angle - 1.8 * way, Math.max(1.5, far * 0.92), 0.85, ink.ink, ink.glow, -0.98, 340);
        if (cue) c.audio.play(cue, art.weight);
        void this.#sweep(e.area, el, el.light, 60);
      }
      if (art.form === 'lance') {
        if (cue) c.audio.play(cue, art.weight);
        const end = place(e.area.at(-1) ?? e.at, 0.7);
        void c.vfx.thread([chest, end], ink.ink, '#ffffff', 0.13, 150, { shine: 2.4, hold: 90 });
        void this.#sweep(e.area, el, el.light, 45);
      }
      if (art.form === 'shot') await this.#shoot(e.actor, target ? this.#chest(target) : to.clone().setY(1), e.tags);
      if (art.form === 'rope' && target) { await c.vfx.thread([chest, chest.clone().lerp(this.#chest(target), 0.5).add(new Vector3(0, 0.55, 0)), this.#chest(target)], '#3a2a3c', '#c9a36a', 0.055, 170, { hold: 620 }); }
    },

    Prepared: async e => {
      const c = this.#c, art = skillArtOf(e.skill, e.tags), name = c.name(e.skill), from = this.#spot(e.actor), to = place(e.area.at(-1) ?? { q: 0, r: 0 }, FLOOR), a = this.#shown.get(e.actor);
      this.#focus(from, to, 0.66);
      await c.figures.face(e.actor, to.x - from.x || 1);
      if (name) c.overlay.caption(e.actor, name, 'threat');
      void c.figures.pose(e.actor, art.before, 260);
      c.audio.play('stone', 0.5);
      // The line runs out from it hex by hex, so that the eye learns which way it will come.
      const mark = { actor: e.actor, skill: e.skill, from: art.form === 'rush' && a ? a.at : null };
      for (let n = 1; n <= e.area.length; n++) { c.ground.doom([...this.#marks, { ...mark, hexes: e.area.slice(0, n) }]); c.vfx.dust(place(e.area[n - 1]!, FLOOR), 2, 0.7); await c.stage.clock.wait(55); }
      this.#marks = [...this.#marks, { ...mark, hexes: e.area }];
      await c.stage.clock.wait(260);
    },

    Left: async e => {
      const c = this.#c, { clock } = c.stage, s = c.spots.get(e.actor), a = this.#shown.get(e.actor);
      if (!s || !a) return;
      const out = new Vector3(s.x, 0, s.z).normalize().multiplyScalar(2.1), from = { x: s.x, z: s.z }, name = c.name(e.source);
      if (name) c.overlay.caption(e.actor, name);
      this.#marks = this.#marks.filter(m => m.actor !== e.actor); c.ground.doom(this.#marks);
      await c.figures.face(e.actor, out.x || 1);
      c.audio.play('step');
      this.#shown.delete(e.actor);
      c.overlay.leave(e.actor);
      await Promise.all([clock.tween(520, k => { s.x = from.x + out.x * k; s.z = from.z + out.z * k; s.y = FLOOR + Math.abs(Math.sin(k * Math.PI * 3)) * 0.16; }, ease.in), clock.wait(200).then(() => c.figures.leave(e.actor))]);
      c.spots.delete(e.actor);
    },

    Hit: async (e, i) => {
      const c = this.#c, a = this.#shown.get(e.actor), blow = this.#blow, el = elementArtOf(e.tags), weight = (e.by ? blow?.art.weight : 0.5) ?? 0.8;
      if (!a) return;
      const at = this.#chest(e.actor), away = at.clone().sub(blow?.from ?? at).setY(0).normalize(), deadly = e.hp <= 0, ink = elementOf(e.tags);
      if (e.by && blow?.art.form === 'bolt') { c.audio.play('Storm', i ? 0.4 : 0.9); const from = blow.last ?? this.#chest(e.by); blow.last = at.clone(); await c.vfx.thread([from, at], ink.ink, ink.glow, 0.1, 90, { jag: 0.34, shine: 3, hold: 200 }); c.vfx.light(at, ink.glow, 16, 380); }
      // Damage passed on by a rule runs from the one who was struck.
      if (!e.by && blow?.last) await c.vfx.thread([blow.last, blow.last.clone().lerp(at, 0.5).add(new Vector3(0, 0.7, 0)), at], c.theme.enemy, '#ff9db0', 0.05, 170, { hold: 200 });
      else if (blow && e.by) blow.last = at.clone();
      a.hp.now = e.hp; a.ward = e.ward;
      this.#label(e.actor);
      c.figures.flinch(e.actor, Math.sign(away.x) || 1, weight);
      if (e.by) void c.vfx.star(at.clone().add(new Vector3(0, 0.45, -1.05)), el.rise ? ink.ink : c.theme.paperLight, el.rise ? ink.glow : c.theme.gold, 1.1 + weight * 0.45);
      c.vfx.scraps(at, [...el.scraps, a.side === 'enemy' ? c.theme.enemy : c.theme.warband], Math.round(18 * weight + (deadly ? 26 : 0)), 0.9 + weight * 0.35, away);
      c.vfx.ink(this.#spot(e.actor).add(away.clone().multiplyScalar(0.5)), a.side === 'enemy' ? c.theme.enemyDeep : c.theme.ink, 1.3 + weight * 0.8);
      c.overlay.float(e.actor, String(e.amount), e.tags.includes('Fire') ? 'fire' : e.tags.includes('Frost') ? 'frost' : e.tags.includes('Storm') ? 'storm' : 'iron', Math.min(1.6, 0.9 + e.amount / 70), this.#why(e.by ? e.boosts : [e.source]));
      if (i === 0) {
        c.audio.play('hit', Math.min(1.2, 0.55 + weight * 0.5));
        if (!this.#hurried) { c.stage.kick(away.x, away.z * 0.5, weight * (deadly ? 1.5 : 1)); c.stage.clock.hitStop((deadly ? motion.heavyStop : motion.hitStop * weight) / c.stage.clock.hurry ** 2); }
      }
      if (this.#settling.length < 9) this.#settling.push(c.stage.clock.wait(motion.linger));
      await c.stage.clock.wait(150);
    },

    Impact: async e => {
      const c = this.#c, a = this.#shown.get(e.actor), at = this.#chest(e.actor), into = place(e.into, 0.8);
      if (a) { a.hp.now = e.hp; a.ward = e.ward; this.#label(e.actor); }
      const away = into.clone().sub(at).setY(0).normalize();
      c.figures.flinch(e.actor, -Math.sign(away.x) || 1, 1.5);
      void c.vfx.star(at.clone().lerp(into, 0.5).add(new Vector3(0, 0, 0.2)), c.theme.ink, c.theme.paperLight, 1.05);
      c.vfx.scraps(into, [groundOf('ground.stone').chip, '#4d5366', c.theme.paperLight, c.theme.ink], 40, 1.25, away.clone().multiplyScalar(-0.4));
      c.vfx.dust(into.clone().setY(FLOOR), 8, 1.4);
      c.overlay.float(e.actor, String(e.amount), 'iron', 1.25);
      c.audio.play('stone');
      if (!this.#hurried) { c.stage.kick(away.x, 0.6, 1.9); c.stage.clock.hitStop(motion.heavyStop / c.stage.clock.hurry ** 2); }
      this.#settling.push(c.stage.clock.wait(motion.linger));
      await c.stage.clock.wait(210);
    },

    Tick: async e => {
      const c = this.#c, a = this.#shown.get(e.actor), ink = inkOf(e.status);
      if (a) { a.hp.now = e.hp; this.#label(e.actor); }
      this.#aim(null, [e.actor]);
      c.vfx.sparks(this.#chest(e.actor), ink, 18, 1);
      c.figures.flinch(e.actor, 1, 0.5);
      c.overlay.float(e.actor, String(e.amount), e.status.split('.')[1] ?? '', 0.85, this.#why([e.status]));
      c.audio.play(e.status === 'status.burning' ? 'Fire' : 'hit', 0.35);
      await c.stage.clock.wait(260);
    },

    Status: async e => {
      const a = this.#shown.get(e.actor), c = this.#c;
      if (!a) return;
      const had = a.statuses.find(s => s.id === e.status.id)?.stacks ?? 0;
      a.statuses = [...a.statuses.filter(s => s.id !== e.status.id), ...(e.gone ? [] : [e.status])];
      if (e.status.id === 'status.ward' && e.gone) a.ward = 0;
      this.#label(e.actor);
      if (!e.gone && e.status.stacks > had) { c.vfx.sparks(this.#chest(e.actor), inkOf(e.status.id), 12, 0.9); if (e.status.id === 'status.chilled') c.audio.play('Frost', 0.5); }
    },

    Ground: async (e, i) => {
      const c = this.#c, art = groundOf(e.ground), name = e.source.startsWith('twist.') ? c.name(e.source) : null;
      if (name) this.#once(`ground ${e.source}`, () => c.overlay.caption('', name));
      await c.stage.clock.wait(Math.min(i, 12) * 26);
      if (i < 5) c.vfx.dust(place(e.at, FLOOR), 3, 0.9);
      if (art.light) { if (!i) c.vfx.light(place(e.at), art.light.colour, 12, 700); c.vfx.sparks(place(e.at, 0.4), '#ffb04a', i < 5 ? 14 : 4, 1.2); }
      if (i < 3) c.audio.play('unfold');
      this.#settling.push(c.ground.change(e.at, e.ground));
      await c.stage.clock.wait(150);
    },

    Healed: async e => {
      const a = this.#shown.get(e.actor), c = this.#c;
      if (a) { a.hp.now = e.hp; a.bodies.now = e.bodies; this.#label(e.actor); }
      c.figures.rise(e.actor, e.bodies);
      c.audio.play('heal');
      c.overlay.float(e.actor, `+${e.amount}`, 'good', 1, e.source === this.#blow?.source ? undefined : this.#why([e.source]));
      const grow = c.vfx.lift(spring(), this.#spot(e.actor).setY(1), 0.8, 0.6);
      await (this.#settling.push(grow), c.stage.clock.wait(260));
    },

    Ward: async e => {
      const a = this.#shown.get(e.actor), c = this.#c, had = a?.ward ?? 0;
      if (a) a.ward = e.ward;
      this.#label(e.actor);
      if (e.ward <= had) return;
      c.audio.play('ward');
      c.vfx.sparks(this.#chest(e.actor), c.theme.goldLight, 20, 1);
      c.vfx.light(this.#spot(e.actor), c.theme.goldLight, 12, 700);
      c.overlay.float(e.actor, `+${e.ward}`, 'gold', 1, e.source === this.#blow?.source ? undefined : this.#why([e.source]));
      this.#settling.push(c.vfx.lift(crest(), this.#chest(e.actor).add(new Vector3(0, -0.7, 0.35)), 0.95, 0.5));
      await c.stage.clock.wait(260);
    },

    Triggered: async e => {
      const c = this.#c;
      const stray = e.source === 'astray';
      c.overlay.caption(e.actor, e.name, stray || e.source === 'leaderless' ? 'threat' : 'gold');
      if (stray) { void c.figures.pose(e.actor, 'guard', 160); await c.stage.clock.wait(420); }
      this.#cause = e.actor; this.#named = e.name;
      await this.#once(`${e.actor} ${e.name}`, () => { c.audio.play('select'); return c.stage.clock.wait(190); });
    },

    BodyFell: async e => {
      const a = this.#shown.get(e.actor), c = this.#c, from = this.#blow?.from ?? new Vector3(), away = Math.sign(this.#spot(e.actor).x - from.x) || 1;
      if (a) a.bodies.now = e.bodies;
      this.#label(e.actor);
      await c.stage.clock.wait(50);
      c.audio.play('tear');
      const burnt = this.#blow?.tags.includes('Fire') || e.source === 'status.burning';
      this.#settling.push(c.figures.fall(e.actor, e.bodies, burnt ? 'burn' : 'tear', away));
      c.vfx.scraps(this.#chest(e.actor), [c.theme.paperLight, c.theme.paper, a?.side === 'enemy' ? c.theme.enemy : c.theme.warband], 20, 0.8);
      await c.stage.clock.wait(190);
    },

    ActorFell: async e => { this.#tellOf(e.actor); this.#shown.delete(e.actor); this.#c.overlay.leave(e.actor); await this.#c.stage.clock.wait(300); this.#settling.push(this.#c.stage.clock.wait(700).then(() => this.#c.spots.delete(e.actor))); },

    PutDown: async e => {
      const c = this.#c;
      // Before the fight it may have been seen to lie there already.
      if (c.piles.has(e.actor)) return;
      c.stage.look({ x: this.#spot(e.actor).x * 0.6, z: this.#spot(e.actor).z * 0.6, near: 0.66 });
      await c.figures.pose(e.actor, 'guard', 170); c.audio.play('lift');
      await this.#unload(e.actor, e.at, 1);
      this.#settling.push(c.figures.pose(e.actor, 'rest', 380));
      await c.stage.clock.wait(160);
    },

    LeftBehind: e => this.#unload(e.actor, e.at, 0.6),

    TakenUp: async e => {
      const c = this.#c, at = c.piles.where(e.owner), pack = this.#packs.get(e.owner), a = this.#shown.get(e.actor);
      if (!pack || !a) return;
      c.stage.look({ x: at.x * 0.6, z: at.z * 0.6, near: 0.62 });
      c.overlay.caption('', c.say('battle.packTaken', { name: a.name, owner: this.#nameOf(e.owner) }));
      await c.figures.pose(e.actor, 'guard', 150);
      c.audio.play('lift'); c.vfx.dust(at.clone().setY(FLOOR), 5, 1);
      await c.piles.lift(e.owner, this.#chest(e.actor));
      this.#packs.set(e.owner, { ...pack, by: e.actor });
      c.figures.bear(e.actor, packOn(a, [...this.#packs.values()]));
      this.#settling.push(c.figures.pose(e.actor, 'rest', 300));
      await c.stage.clock.wait(260);
    },

    Dropped: async e => { const pack = this.#packs.get(e.owner); if (pack) await this.#land({ ...pack, at: e.at, by: null, off: null }, e.actor, 0.6); },

    CarriedOff: async e => {
      const c = this.#c;
      this.#packs.delete(e.owner);
      c.audio.play('denied');
      c.overlay.caption('', c.say('battle.packGone', { name: this.#nameOf(e.actor), owner: this.#nameOf(e.owner) }));
    },

    Ended: async e => {
      const c = this.#c, { clock } = c.stage;
      await Promise.all(this.#settling.splice(0));
      clock.rate = 1;
      c.overlay.close();
      // The camera leaves room for the words above those who are still standing.
      const left = [...this.#shown.keys()].map(id => this.#spot(id)), middle = left.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(Math.max(1, left.length)), wide = Math.max(0, ...left.map(p => p.distanceTo(middle)));
      c.stage.look({ x: middle.x, z: middle.z, y: 2.1, near: Math.min(0.9, 0.46 + wide * 0.055) });
      c.audio.play(e.result);
      if (e.result === 'lost') void clock.tween(1600, k => { c.stage.dim = 0.5 * k; }, ease.inOut);
      for (const a of this.#shown.values()) {
        const s = c.spots.get(a.id)!;
        void c.figures.pose(a.id, 'ready', 240);
        void clock.tween(560, k => { s.y = FLOOR + Math.abs(Math.sin(k * Math.PI * 2)) * 0.5 * (1 - k * 0.5); }, ease.linear).then(() => c.figures.pose(a.id, 'rest', 300));
        if (e.result === 'won') c.vfx.scraps(this.#chest(a.id).setY(3.4), [c.theme.gold, c.theme.goldLight, c.theme.paperLight, c.theme.warband], 60, 1.1);
      }
      // Whatever still lies there is the winner's.
      if (e.result === 'won') for (const p of this.#next.piles.filter(x => !x.by)) c.vfx.sparks(c.piles.where(p.owner), c.theme.goldLight, 16, 1.1);
      // Lost: the ink runs out over the page, from the middle to the rim.
      if (e.result === 'lost') for (let i = 0; i < 26; i++) void clock.wait(200 + i * 55).then(() => c.vfx.ink(new Vector3(middle.x + Math.cos(i * 2.4) * i * 0.3, 0, middle.z + Math.sin(i * 2.4) * i * 0.26), c.theme.ink, 2 + this.#dice() * 2.6));
      await clock.wait(e.result === 'won' ? 800 : 1500);
    },
  };

  /** What somebody bears comes off the back and down on the page. */
  async #unload(actor: string, at: Hex, strong: number): Promise<void> {
    const a = this.#shown.get(actor) ?? this.#next.actors.find(x => x.id === actor);
    if (!a) return;
    a.carries = false;
    await this.#land({ at, owner: actor, side: a.side, holds: a.facts, by: null, off: null }, actor, strong);
  }

  async #land(pile: PileView, off: string, strong: number): Promise<void> {
    const c = this.#c, from = this.#chest(off);
    this.#packs.set(pile.owner, pile);
    c.figures.bear(off, null);
    await c.piles.fall(pile, from);
    c.audio.play('load', strong); c.vfx.dust(c.piles.where(pile.owner).setY(FLOOR), 6, 0.7 + strong * 0.4);
  }
  #nameOf(id: string): string { return this.#names.get(id) ?? this.#next.actors.find(a => a.id === id)?.name ?? ''; }

  #aim(by: string | null, targets: readonly string[]): void { this.#c.overlay.point(by ?? this.#view.order[0]?.actor ?? null, targets); }

  async #once(key: string, play: () => unknown): Promise<void> { if (this.#said.has(key)) return; this.#said.add(key); await play(); }

  /** Cards of an element spring up over the hexes, one after another. */
  /** When the last of a stack falls, or somebody who leads, it is said aloud: a gap in the line is easily missed. */
  #tellOf(id: string): void {
    const a = this.#shown.get(id), c = this.#c, { say, words } = c;
    if (!a || (a.side === 'enemy' && a.rank === 'troop')) return;
    this.#telling = this.#telling.then(() => {
      if (a.rank === 'troop') c.overlay.caption('', say('battle.stackFell', { name: a.name }));
      else c.overlay.announce(say('battle.leaderFell', { name: a.name }), a.rank === 'commander' ? '' : words['status.leaderless']?.text ?? '');
      return c.stage.clock.wait(c.stage.clock.lasting(a.rank === 'troop' ? 900 : 1500));
    });
  }
  /** What is said aloud waits for what was said before it. */
  #telling: Promise<unknown> = Promise.resolve();

  /** What only something very large does. It is given time: the whole body goes back first, and everybody on the field feels it. */
  async #beast(e: Of<'Acted'>, art: SkillArt, struck: readonly string[]): Promise<void> {
    const c = this.#c, { clock } = c.stage, el = elementArtOf(e.tags), ink = elementOf(e.tags), from = this.#spot(e.actor), spot = c.spots.get(e.actor), tall = spot?.tall ?? 2, line = [...e.area].map(h => place(h, FLOOR)).sort((a, b) => a.distanceTo(from) - b.distanceTo(from)), end = line.at(-1) ?? place(e.at, FLOOR);
    this.#focus(from, art.form === 'gust' ? from : end, art.form === 'gust' ? 0.62 : 0.66); this.#aim(e.actor, struck);
    await c.figures.face(e.actor, end.x - from.x || (spot?.facing ?? 1));
    c.audio.play('rustle');
    await c.figures.pose(e.actor, art.before, 300); await clock.wait(90);
    const act = c.figures.pose(e.actor, art.action, art.form === 'gust' ? 110 : 150);
    if (art.form === 'breath') {
      await act;
      const mouth = from.clone().add(new Vector3((spot?.facing ?? 1) * 1.02, tall * 0.82, 0.5));
      c.audio.play('Fire', 1.3); c.vfx.light(mouth, el.light, 20, 700); c.stage.kick(Math.sign(end.x - from.x) || 1, 0.2, 0.7);
      // It rolls: each place down the line is reached later, and is hotter for longer.
      await Promise.all(line.map(async (p, i) => {
        await clock.wait(i * 75);
        const low = p.clone().setY(0.35), bend = mouth.clone().lerp(low, 0.5).add(new Vector3(0, 0.16, 0.1)), far = mouth.distanceTo(low);
        void c.vfx.thread([mouth, bend, low], ink.ink, '#ffc04d', 0.1 + i * 0.035, 120, { shine: 1.5, hold: 300 });
        if (el.rise) for (let n = 0; n < 4; n++) void clock.wait(n * 60).then(() => c.vfx.fly(el.rise!(this.#dice), mouth.clone(), low.clone().add(new Vector3((this.#dice() - 0.5) * 0.9, this.#dice() * 0.5, (this.#dice() - 0.5) * 0.5)), 0.08, 90 + far * 45, { size: 0.34 + i * 0.1 + n * 0.05, glow: 1.3, ...(el.sparks ? { trail: el.sparks } : {}) }));
        await clock.wait(70 + far * 22);
        c.vfx.ink(p, '#2a161c', 1.9); c.vfx.sparks(low, el.sparks ?? ink.glow, 14, 1.2); c.vfx.light(low, el.light, 16, 460);
        if (el.rise) for (const [dx, dz, size] of [[-0.42, -0.1, 0.7], [0.36, -0.2, 0.82], [0, 0.16, 1]] as const) void c.vfx.rise(el.rise(this.#dice), p.clone().add(new Vector3(dx, 0, dz)), el.size * size, { glow: el.glow, ms: 300, end: 'burn' });
      }));
      await clock.wait(120);
    } else {
      await clock.wait(70);
      c.audio.play('swing', 1.5); c.audio.play('stone', 0.5); c.stage.kick(0, 1, 1);
      const ring = (wide: number, thick: number, high: number, ms: number) => { for (const side of [1, -1]) void c.vfx.stroke(from.clone().setY(high), Math.PI / 2, Math.PI / 2 + side * Math.PI, wide, thick, '#8ba3bb', '#ffffff', -1.12, ms); };
      ring(1.25, 0.6, 0.3, 300); void clock.wait(80).then(() => ring(2.15, 0.5, 0.24, 340)); void clock.wait(170).then(() => ring(2.95, 0.3, 0.2, 360));
      for (const p of line) { c.vfx.dust(p, 5, 1.1); c.vfx.scraps(p.clone().setY(0.3), ['#fdf5e3', '#cfb78c', '#e9dcc0'], 7, 0.7, p.clone().sub(from).setY(0).normalize()); }
      await clock.wait(90);
    }
    this.#settling.push(clock.wait(320).then(() => c.figures.pose(e.actor, 'rest', 420)));
  }

  async #sweep(area: readonly Hex[], el: ReturnType<typeof elementArtOf>, light: string, gap: number): Promise<void> {
    const c = this.#c;
    c.vfx.light(place(area[0] ?? { q: 0, r: 0 }), light, 11, 700);
    await Promise.all(area.map(async (h, i) => {
      await c.stage.clock.wait(i * gap);
      const p = place(h, FLOOR), few = area.length > 5;
      if (el.sparks) c.vfx.sparks(p.clone().setY(0.6), el.sparks, few ? 8 : 14, 1.4);
      if (el.rise) await Promise.all((few ? [[0, 0, 1]] : [[-0.45, -0.1, 0.8], [0.4, -0.25, 1], [0, 0.3, 0.7]]).map(([dx, dz, size]) => c.vfx.rise(el.rise!(this.#dice), p.clone().add(new Vector3(dx, 0, dz)), el.size * size!, { glow: el.glow, end: 'burn', ms: 150 })));
    }));
  }

  /** Someone who was not on the page walks in. */
  async #arrive(actor: string, at: Hex, source: string): Promise<void> {
    const c = this.#c, a = this.#next.actors.find(x => x.id === actor);
    if (!a) return;
    const fresh: ActorView = { ...a, at, hp: { now: a.hp.max, max: a.hp.max }, bodies: { now: a.bodies.max, max: a.bodies.max }, statuses: [], ward: 0 };
    c.spots.set(a.id, spotOf(fresh));
    this.#shown.set(a.id, { ...fresh, statuses: [] });
    const name = c.name(source);
    if (name) c.overlay.caption('', name);
    c.stage.look({ x: this.#spot(a.id).x * 0.5, z: this.#spot(a.id).z * 0.5, near: 0.7 });
    c.audio.play('unfold');
    await c.figures.enter([fresh]);
    c.figures.bear(fresh.id, packOn(fresh));
    c.overlay.enter([fresh]);
    c.vfx.dust(this.#spot(a.id), 9, 1.4);
    await c.figures.open();
  }
}

/** A flag with the picture of an order. */
const banner = (icon: string, ink: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 280" width="240" height="280"><path d="M34 14L40 276" stroke="#1b1830" stroke-width="16" stroke-linecap="round"/><path d="M34 14L40 276" stroke="#8a5a32" stroke-width="7"/><path d="M40 26L226 40L190 96L222 152L42 148Z" fill="${ink}" stroke="#1b1830" stroke-width="7" stroke-linejoin="round"/><g transform="translate(82 54) scale(1.15)" color="#fff6dc">${icon.replaceAll('currentColor', '#fff6dc').replace(/var\(--cut, [^)]*\)/g, ink).replace(/<\/?svg[^>]*>/g, '')}</g></svg>`;
