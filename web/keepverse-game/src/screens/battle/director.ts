import { crest, elementArtOf, groundOf, inkOf, shaft, skillArtOf, spring, type SkillArt } from '#art';
import { chance, ease, elementOf, isCue, motion, type Theme } from '#kit';
import type { ActorView, BattleEvent, BattleStep, BattleView, Hex, StatusView } from '#port';
import { place, type Stage, type Vfx } from '#stage';
import { Vector3 } from 'three';
import type { AudioLayer, FigureLayer, GroundLayer, HudLayer, OverlayLayer, Spot } from './layers.ts';

export interface Stagehands { stage: Stage; ground: GroundLayer; figures: FigureLayer; vfx: Vfx; hud: HudLayer; overlay: OverlayLayer; audio: AudioLayer; spots: Map<string, Spot>; theme: Theme; words: { ward: string } }
type Of<T extends BattleEvent['type']> = Extract<BattleEvent, { type: T }>;
type Shown = ActorView & { statuses: StatusView[] };

const FLOOR = 0.12;
export const spotOf = (a: ActorView, tall: number): Spot => { const p = place(a.at); return { x: p.x, y: FLOOR, z: p.z, tall, facing: a.side === 'enemy' ? -1 : 1 }; };

/** Plays what the port says happened, beat by beat. It adds weight and timing, never facts. */
export class Director {
  readonly #c: Stagehands;
  readonly #dice = chance(8);
  /** The state on show; events change it, the view at the end confirms it. */
  #shown = new Map<string, Shown>();
  #view: BattleView;
  #blow: { art: SkillArt; tags: readonly string[]; from: Vector3; by: string } | null = null;
  #settling: Promise<unknown>[] = [];

  constructor(crew: Stagehands, view: BattleView) { this.#c = crew; this.#view = view; this.#learn(view); }

  #learn(view: BattleView): void { this.#view = view; this.#shown = new Map(view.actors.map(a => [a.id, { ...a, hp: { ...a.hp }, bodies: { ...a.bodies }, statuses: [...a.statuses] }])); }

  async play(step: BattleStep): Promise<void> {
    const beats = new Map<number, BattleEvent[]>();
    for (const e of step.events) beats.set(e.beat, [...(beats.get(e.beat) ?? []), e]);
    this.#view = { ...step.view, order: this.#view.order, round: this.#view.round };
    for (const beat of [...beats.keys()].sort((a, b) => a - b)) await Promise.all(beats.get(beat)!.map((e, i) => this.#one(e, i)));
    await Promise.all(this.#settling.splice(0));
    this.#learn(step.view);
    for (const a of step.view.actors) this.#label(a.id);
    if (!step.view.result) this.#c.stage.look();
  }

  async #one(e: BattleEvent, i: number): Promise<void> {
    const play = this.#plays[e.type] as ((e: BattleEvent, i: number) => Promise<unknown> | void) | undefined;
    await play?.call(this, e, i);
  }

  #spot(id: string): Vector3 { const s = this.#c.spots.get(id); return s ? new Vector3(s.x, s.y, s.z) : new Vector3(); }
  #chest(id: string): Vector3 { return this.#spot(id).add(new Vector3(0, (this.#c.spots.get(id)?.tall ?? 2) * 0.5, 0.35)); }
  #label(id: string): void { const a = this.#shown.get(id); if (a) this.#c.overlay.set(id, { hp: a.hp.now, max: a.hp.max, ward: a.ward, bodies: a.bodies.now, statuses: a.statuses }); }
  #focus(a: Vector3, b: Vector3, near: number): void { this.#c.stage.look({ x: (a.x + b.x) * 0.47, z: (a.z + b.z) * 0.46, y: 1, near }); }

  /** One entry per event of the port. A new event needs one more here and nothing else. */
  readonly #plays: { [T in BattleEvent['type']]?: (e: Of<T>, i: number) => Promise<unknown> | void } = {
    RoundStart: e => { this.#view = { ...this.#view, round: e.round }; },

    Turn: async e => {
      const a = this.#shown.get(e.actor), c = this.#c;
      if (!a) return;
      const order = this.#view.order, at = order.findIndex(t => t.actor === e.actor && t.state !== 'done');
      const rest = [...order.slice(at + 1).filter(t => this.#shown.has(t.actor)), ...(order.length < 12 ? [...this.#shown.keys()].map(actor => ({ actor, round: 'next' as const, state: 'waiting' as const })) : [])];
      c.hud.turn([{ actor: e.actor, round: 'now', state: 'active' }, ...rest], this.#view.round);
      this.#view = { ...this.#view, order: [{ actor: e.actor, round: 'now', state: 'active' }, ...rest] };
      c.overlay.banner(a.name, a.side);
      if (a.side === 'warband') c.audio.play('turn');
      c.stage.look({ x: this.#spot(e.actor).x * 0.2, z: this.#spot(e.actor).z * 0.15, near: 0.96 });
      await c.stage.clock.wait(a.side === 'enemy' ? 420 : 240);
    },

    Moved: async e => {
      const s = this.#c.spots.get(e.actor), { clock } = this.#c.stage, { figures, audio, vfx } = this.#c;
      if (!s) return;
      const points = e.path.map(h => place(h, FLOOR)), first = points[0]!, last = points.at(-1)!;
      const glide = (ms: number, curve: typeof ease.out, lift: (k: number) => number) => clock.tween(ms, k => {
        const along = k * (points.length - 1), i = Math.min(points.length - 2, Math.floor(along)), p = points[i]!.clone().lerp(points[i + 1]!, along - i);
        s.x = p.x; s.z = p.z; s.y = FLOOR + lift(k);
      }, curve);
      if (e.how === 'pushed') {
        vfx.dust(this.#spot(e.actor), 4, 1);
        await glide(150 + 70 * points.length, ease.out, k => Math.sin(k * Math.PI) * 0.12);
        vfx.dust(this.#spot(e.actor), 3, 0.8);
        return;
      }
      await figures.face(e.actor, last.x - first.x);
      if (e.how === 'dash') {
        void figures.pose(e.actor, 'ready', 130);
        audio.play('swing', 1);
        await clock.wait(140);
        vfx.dust(this.#spot(e.actor), 6, 1.2);
        await glide(190, ease.in, () => 0);
        return;
      }
      if (e.how === 'fly' || e.how === 'leap') { audio.play('unfold'); await glide(300 + 90 * points.length, ease.inOut, k => Math.sin(k * Math.PI) * 1.1); audio.play('step'); return; }
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!, b = points[i]!;
        await clock.tween(motion.step, k => { s.x = a.x + (b.x - a.x) * k; s.z = a.z + (b.z - a.z) * k; s.y = FLOOR + Math.sin(Math.PI * k) * 0.3; }, ease.inOut);
        audio.play('step');
        vfx.dust(b, 2, 0.6);
      }
      s.y = FLOOR;
    },

    Acted: async e => {
      const c = this.#c, { clock } = c.stage, art = skillArtOf(e.skill, e.tags), el = elementArtOf(e.tags), ink = elementOf(e.tags);
      const from = this.#spot(e.actor), to = place(e.at, FLOOR), way = to.x - from.x || (c.spots.get(e.actor)?.facing ?? 1);
      this.#blow = { art, tags: e.tags, from, by: e.actor };
      this.#focus(from, to, art.form === 'gift' ? 0.72 : 0.53);
      if (art.form !== 'gift') await c.figures.face(e.actor, way);
      await c.figures.pose(e.actor, art.before, art.form === 'gift' ? 160 : 270);
      if (art.form !== 'gift') await clock.wait(60 * art.weight);
      c.audio.play(art.form === 'shot' ? 'arrow' : 'swing', art.weight);
      const act = c.figures.pose(e.actor, art.action, 95);
      const angle = Math.atan2(-(to.z - from.z) * 0.6, to.x - from.x), chest = this.#chest(e.actor);
      if (art.form === 'blow') void c.vfx.stroke(chest, angle + 1.5 * Math.sign(way), angle - 1.1 * Math.sign(way), 1.2, 0.6, c.theme.paperLight, '#ffffff', -0.35, 250);
      if (art.form === 'wave') {
        void c.vfx.stroke(chest.clone().setY(0.75), angle + 2 * Math.sign(way), angle - 1.9 * Math.sign(way), 1.65, 0.95, ink.ink, ink.glow, -0.95, 360);
        c.vfx.light(to, el.light, 20, 800);
        const name = e.tags.find(isCue);
        if (name) c.audio.play(name, art.weight);
        e.area.forEach((h, i) => { const p = place(h, FLOOR); if (el.rise) for (const [dx, dz, size] of [[-0.45, -0.1, 0.8], [0.4, -0.25, 1], [0, 0.3, 0.7]] as const) void clock.wait(i * 70 + Math.abs(dx) * 60).then(() => c.vfx.rise(el.rise!(this.#dice), p.clone().add(new Vector3(dx, 0, dz)), el.size * size, { glow: el.glow, end: 'burn', ms: 200 })); if (el.sparks) c.vfx.sparks(p.clone().setY(0.6), el.sparks, 14, 1.4); });
      }
      if (art.form === 'shot') {
        await act;
        const far = from.distanceTo(to), shots = Math.max(1, this.#shown.get(e.actor)?.bodies.now ?? 1), target = this.#target(e.at);
        await Promise.all(Array.from({ length: shots }, (_, i) => clock.wait(i * 70).then(() => c.vfx.fly(el.rise ? el.rise(this.#dice) : shaft(ink.ink), chest.clone(), (target ? this.#chest(target) : to.clone().setY(1)).add(new Vector3((i - 1) * 0.16, i * 0.12, 0)), 0.5 + far * 0.1, 150 + far * 34, { trail: el.sparks ?? c.theme.paperLight, size: el.rise ? 0.34 : 0.62, glow: el.glow }))));
      }
      await act;
      this.#settling.push(clock.wait(300).then(() => c.figures.pose(e.actor, 'rest', 360)));
    },

    Hit: async (e, i) => {
      const c = this.#c, a = this.#shown.get(e.actor), blow = this.#blow, el = elementArtOf(e.tags), weight = blow?.art.weight ?? 0.8;
      if (!a) return;
      const at = this.#chest(e.actor), away = at.clone().sub(blow?.from ?? at).setY(0).normalize(), deadly = e.hp <= 0, ink = elementOf(e.tags);
      a.hp.now = e.hp; a.ward = e.ward;
      this.#label(e.actor);
      c.figures.flinch(e.actor, Math.sign(away.x) || 1, weight);
      void c.vfx.star(at.clone().add(new Vector3(0, 0.3, -0.32)), el.rise ? ink.ink : c.theme.paperLight, el.rise ? ink.glow : c.theme.gold, 1.05 + weight * 0.5);
      c.vfx.scraps(at, [...el.scraps, a.side === 'enemy' ? c.theme.enemy : c.theme.warband], Math.round(18 * weight + (deadly ? 26 : 0)), 0.9 + weight * 0.35, away);
      c.vfx.ink(this.#spot(e.actor).add(away.clone().multiplyScalar(0.5)), a.side === 'enemy' ? c.theme.enemyDeep : c.theme.ink, 1.3 + weight * 0.8);
      c.overlay.float(e.actor, String(e.amount), e.tags.includes('Fire') ? 'fire' : e.tags.includes('Frost') ? 'frost' : e.tags.includes('Storm') ? 'storm' : 'iron', Math.min(1.9, 1.05 + e.amount / 45));
      if (i === 0) {
        c.audio.play('hit', Math.min(1.2, 0.55 + weight * 0.5));
        c.stage.kick(away.x, away.z * 0.5, weight * (deadly ? 1.5 : 1));
        c.stage.clock.hitStop(deadly ? motion.heavyStop : motion.hitStop * weight);
      }
      if (this.#settling.length < 9) this.#settling.push(c.stage.clock.wait(motion.linger));
      await c.stage.clock.wait(190);
    },

    Impact: async e => {
      const c = this.#c, a = this.#shown.get(e.actor), at = this.#chest(e.actor), into = place(e.into, 0.8);
      if (a) { a.hp.now = e.hp; a.ward = e.ward; this.#label(e.actor); }
      const away = into.clone().sub(at).setY(0).normalize();
      c.figures.flinch(e.actor, -Math.sign(away.x) || 1, 1.5);
      void c.vfx.star(at.clone().lerp(into, 0.5).add(new Vector3(0, 0, 0.2)), c.theme.ink, c.theme.paperLight, 1.05);
      c.vfx.scraps(into, [groundOf('ground.stone').chip, '#4d5366', c.theme.paperLight, c.theme.ink], 46, 1.25, away.clone().multiplyScalar(-0.4));
      c.vfx.dust(into.clone().setY(FLOOR), 9, 1.5);
      c.overlay.float(e.actor, String(e.amount), 'iron', 1.35);
      c.audio.play('stone');
      c.stage.kick(away.x, 0.6, 1.9);
      c.stage.clock.hitStop(motion.heavyStop);
      this.#settling.push(c.stage.clock.wait(motion.linger));
      await c.stage.clock.wait(260);
    },

    Tick: async e => {
      const c = this.#c, a = this.#shown.get(e.actor), ink = inkOf(e.status);
      if (a) { a.hp.now = e.hp; this.#label(e.actor); }
      c.vfx.sparks(this.#chest(e.actor), ink, 22, 1);
      c.figures.flinch(e.actor, 1, 0.5);
      c.overlay.float(e.actor, String(e.amount), e.status.split('.')[1] ?? '', 0.85);
      c.audio.play('Fire', 0.4);
      await c.stage.clock.wait(380);
    },

    Status: async e => {
      const a = this.#shown.get(e.actor), c = this.#c;
      if (!a) return;
      a.statuses = [...a.statuses.filter(s => s.id !== e.status.id), ...(e.gone ? [] : [e.status])];
      if (e.status.id === 'status.ward' && e.gone) a.ward = 0;
      this.#label(e.actor);
      if (!e.gone) c.vfx.sparks(this.#chest(e.actor), inkOf(e.status.id), 10, 0.8);
    },

    Ground: async e => {
      const c = this.#c, art = groundOf(e.ground);
      c.vfx.dust(place(e.at, FLOOR), 3, 0.9);
      if (art.light) { c.vfx.light(place(e.at), art.light.colour, 12, 700); c.vfx.sparks(place(e.at, 0.4), '#ffb04a', 16, 1.2); }
      c.audio.play('unfold');
      await c.ground.change(e.at, e.ground);
    },

    Healed: async e => {
      const a = this.#shown.get(e.actor), c = this.#c;
      if (a) { a.hp.now = e.hp; a.bodies.now = e.bodies; this.#label(e.actor); }
      c.figures.rise(e.actor, e.bodies);
      c.audio.play('heal');
      c.overlay.float(e.actor, `+${e.amount}`, 'good', 1);
      await c.vfx.lift(spring(), this.#spot(e.actor).setY(1), 0.9, 0.6);
    },

    Ward: async e => {
      const a = this.#shown.get(e.actor), c = this.#c;
      if (a) a.ward = e.ward;
      this.#label(e.actor);
      c.audio.play('ward');
      c.vfx.sparks(this.#chest(e.actor), c.theme.goldLight, 26, 1);
      c.vfx.light(this.#spot(e.actor), c.theme.goldLight, 14, 900);
      c.overlay.float(e.actor, `+${e.ward}`, 'gold', 1);
      await c.vfx.lift(crest(), this.#chest(e.actor).add(new Vector3(0, -0.7, 0.35)), 1.05, 0.5);
    },

    Triggered: async e => { this.#c.overlay.float(e.actor, e.name, 'gold', 0.8); this.#c.audio.play('select'); await this.#c.stage.clock.wait(260); },

    BodyFell: async e => {
      const a = this.#shown.get(e.actor), c = this.#c, from = this.#blow?.from ?? new Vector3(), away = Math.sign(this.#spot(e.actor).x - from.x) || 1;
      if (a) a.bodies.now = e.bodies;
      this.#label(e.actor);
      await c.stage.clock.wait(60);
      c.audio.play('tear');
      const fallen = c.figures.fall(e.actor, e.bodies, this.#blow?.tags.includes('Fire') ? 'burn' : 'tear', away);
      c.vfx.scraps(this.#chest(e.actor), [c.theme.paperLight, c.theme.paper, a?.side === 'enemy' ? c.theme.enemy : c.theme.warband], 22, 0.8);
      this.#settling.push(fallen);
      await c.stage.clock.wait(240);
    },

    ActorFell: async e => { this.#shown.delete(e.actor); this.#c.overlay.leave(e.actor); await this.#c.stage.clock.wait(420); this.#settling.push(this.#c.stage.clock.wait(900).then(() => this.#c.spots.delete(e.actor))); },

    Ended: async e => {
      const c = this.#c;
      await Promise.all(this.#settling.splice(0));
      // The camera leaves room for the words above those who are still standing.
      const left = [...this.#shown.keys()].map(id => this.#spot(id)), middle = left.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(Math.max(1, left.length));
      c.stage.look({ x: middle.x, z: middle.z, y: 2.1, near: 0.46 });
      c.audio.play(e.result);
      if (e.result === 'won') for (const a of this.#shown.values()) {
        const s = c.spots.get(a.id)!;
        void c.figures.pose(a.id, 'ready', 240);
        void c.stage.clock.tween(560, k => { s.y = FLOOR + Math.abs(Math.sin(k * Math.PI * 2)) * 0.5 * (1 - k * 0.5); }, ease.linear).then(() => c.figures.pose(a.id, 'rest', 300));
        c.vfx.scraps(this.#chest(a.id).setY(3.4), [c.theme.gold, c.theme.goldLight, c.theme.paperLight, c.theme.warband], 60, 1.1);
      }
      await c.stage.clock.wait(900);
    },
  };

  #target(h: Hex): string | null { const p = place(h); for (const [id, s] of this.#c.spots) if (Math.hypot(s.x - p.x, s.z - p.z) < 0.5) return id; return null; }
}
