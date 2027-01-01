import { iconOf, inkOf } from '#art';
import { chance, ease, h, rim, svg, type Say } from '#kit';
import type { ActorView, IntentView, StatusView } from '#port';
import type { Stage } from '#stage';
import { Vector3 } from 'three';
import type { OverlayLayer, Spot } from '../layers.ts';

interface Tag { root: HTMLElement; bar: HTMLElement; loss: HTMLElement; number: HTMLElement; pips: HTMLElement; badges: HTMLElement; plan: HTMLElement }

/** Paper labels pinned to actors, words that fly off a hit, and the turn banner. */
export class Overlay implements OverlayLayer {
  readonly #page: HTMLElement;
  readonly #stage: Stage;
  readonly #spots: ReadonlyMap<string, Spot>;
  readonly #say: Say;
  readonly #tags = new Map<string, Tag>();
  readonly #dice = chance(5);
  #banner: HTMLElement | null = null;
  #busy = new Map<string, number>();

  constructor(holder: HTMLElement, stage: Stage, spots: ReadonlyMap<string, Spot>, say: Say) {
    this.#page = h('div', { class: 'overlay' });
    holder.append(this.#page);
    this.#stage = stage; this.#spots = spots; this.#say = say;
  }

  enter(actors: readonly ActorView[]): void {
    for (const a of actors) {
      const bar = h('b', { class: 'tag-bar' }), loss = h('b', { class: 'tag-loss' }), number = h('span', { class: 'tag-number' }), pips = h('span', { class: 'tag-pips' }), badges = h('div', { class: 'tag-badges' }), plan = h('div', { class: 'tag-plan' });
      const root = h('div', { class: `tag ${a.side} ${a.rank}` }, plan, h('div', { class: 'tag-strip', style: `clip-path:${rim(a.id.length + a.at.q + 9)}` }, h('div', { class: 'tag-track' }, loss, bar), number), pips, badges);
      this.#tags.set(a.id, { root, bar, loss, number, pips, badges, plan });
      this.#page.append(root);
      this.set(a.id, { hp: a.hp.now, max: a.hp.max, ward: a.ward, bodies: a.bodies.now, statuses: a.statuses });
      if (a.bodies.max > 1) for (let i = 0; i < a.bodies.max; i++) pips.append(h('i', null));
    }
  }
  open(): void { this.#page.classList.add('open'); }

  set(actor: string, now: { hp: number; max: number; ward: number; bodies: number; statuses: readonly StatusView[] }): void {
    const t = this.#tags.get(actor);
    if (!t) return;
    const share = `${Math.max(0, (now.hp / now.max) * 100)}%`;
    t.bar.style.width = t.loss.style.width = share;
    t.number.textContent = now.ward ? `${now.hp} +${now.ward}` : String(now.hp);
    t.root.classList.toggle('warded', now.ward > 0);
    [...t.pips.children].forEach((p, i) => p.classList.toggle('gone', i >= now.bodies));
    t.badges.replaceChildren(...now.statuses.map(s => { const b = h('span', { class: 'badge', style: `--ink-here:${inkOf(s.id)}` }, svg(iconOf(s.id))); if (s.stacks > 1) b.append(h('em', null, s.stacks)); return b; }));
  }

  intents(list: readonly IntentView[]): void {
    for (const [id, t] of this.#tags) {
      const plan = list.find(i => i.actor === id && i.skill);
      t.plan.replaceChildren(...(plan ? [svg(iconOf(plan.skill!)), h('span', null, plan.amount || '')] : []));
      t.plan.classList.toggle('on', !!plan);
    }
  }

  leave(actor: string): void { const t = this.#tags.get(actor); if (!t) return; this.#tags.delete(actor); t.root.classList.add('leaving'); void this.#stage.clock.wait(500).then(() => t.root.remove()); }

  float(actor: string, text: string, tone: string, strength: number): void {
    const s = this.#spots.get(actor);
    if (!s) return;
    const turn = this.#busy.get(actor) ?? 0;
    this.#busy.set(actor, turn + 1);
    const word = h('div', { class: `float ${tone}`, style: `--big:${strength}` }, text), from = new Vector3(s.x, s.tall * 0.78, s.z), side = (this.#dice() - 0.5) * 50 + (turn % 2 ? 46 : -10);
    this.#page.append(word);
    const tilt = (this.#dice() - 0.5) * 16;
    void this.#stage.clock.wait(turn * 110).then(() => this.#stage.clock.tween(950, k => {
      const p = this.#stage.project(from), pop = k < 0.16 ? 0.4 + (k / 0.16) * 0.9 : 1.3 - Math.min(1, (k - 0.16) * 8) * 0.3;
      word.style.transform = `translate(${p.x + side * k}px, ${p.y - 86 * ease.out(Math.min(1, k * 1.5)) - turn * 16}px) translate(-50%,-50%) rotate(${tilt}deg) scale(${pop})`;
      word.style.opacity = String(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
    }, ease.linear)).then(() => { word.remove(); this.#busy.set(actor, Math.max(0, (this.#busy.get(actor) ?? 1) - 1)); });
  }

  banner(text: string, side: 'warband' | 'enemy'): void {
    this.#banner?.remove();
    const b = (this.#banner = h('div', { class: `banner ${side}`, role: 'status' }, h('i', { style: `clip-path:${rim(31, 'torn')}` }), h('span', null, text)));
    this.#page.append(b);
    void this.#stage.clock.wait(1150).then(() => { b.classList.add('leaving'); return this.#stage.clock.wait(350); }).then(() => b.remove());
  }

  update(): void {
    for (const [id, t] of this.#tags) {
      const s = this.#spots.get(id);
      if (!s) continue;
      const foot = this.#stage.project(new Vector3(s.x, 0.1, s.z + 0.52)), head = this.#stage.project(new Vector3(s.x, s.tall + 0.1, s.z));
      t.root.style.transform = `translate(${foot.x.toFixed(1)}px, ${foot.y.toFixed(1)}px) translate(-50%, 0)`;
      t.root.style.zIndex = String(Math.round(foot.y));
      t.plan.style.transform = `translate(-50%, ${(head.y - foot.y).toFixed(1)}px) translateY(-100%)`;
    }
    void this.#say;
  }
  dispose(): void { this.#page.remove(); }
}
