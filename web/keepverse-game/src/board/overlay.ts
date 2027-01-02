import { homeOf, iconOf, inkOf, skillArtOf } from '#art';
import { chance, ease, h, rim, svg } from '#kit';
import type { ActorView, IntentView, StatusView } from '#port';
import type { Stage } from '#stage';
import { Vector3 } from 'three';
import { placeOf } from './body.ts';
import type { OverlayLayer, Spot } from './layers.ts';
import { part } from './boxes.ts';

interface Tag { side: ActorView['side']; will: HTMLElement; threat: HTMLElement; root: HTMLElement; head: HTMLElement; bar: HTMLElement; loss: HTMLElement; number: HTMLElement; count: HTMLElement | null; badges: HTMLElement; plan: HTMLElement; words: HTMLElement; size: { w: number; h: number } | null; lift: number; wide: number }
/** With hexes narrower than this, in CSS pixels, a stack tells how many it is, and its bar how they are. */
const CROWDED = 78;
interface Flying { x: number; y: number; w: number; h: number }

/** Paper labels and the words that fly off a hit. A label lies on the front corner of its own hex, before the feet of its
 *  owner, and is so narrow that the heads of the next row come up between two of them. One actor stands on one hex: so no
 *  label can ever meet another. */
export class Overlay implements OverlayLayer {
  readonly #page = h('div', { class: 'overlay' });
  readonly #stage: Stage;
  readonly #spots: ReadonlyMap<string, Spot>;
  readonly #tags = new Map<string, Tag>();
  readonly #dice = chance(5);
  readonly #flying = new Set<Flying>();
  readonly #hint = h('div', { class: 'hint', role: 'status' });
  #beside: string | null = null;
  #hintSize = { w: 0, h: 0 };
  /** Which of the places around somebody the hint lies in. */
  #hintAt = 0;
  #top = 64;
  #crowded = false;

  constructor(holder: HTMLElement, stage: Stage, spots: ReadonlyMap<string, Spot>) { this.#stage = stage; this.#spots = spots; this.#page.append(this.#hint); holder.append(this.#page); }

  enter(actors: readonly ActorView[]): void {
    for (const a of actors) {
      const nth = placeOf(a), will = h('div', { class: 'tag-will' }), threat = h('div', { class: 'tag-threat' });
      const bar = h('b', { class: 'tag-bar' }), loss = h('b', { class: 'tag-loss' }), number = h('span', { class: 'tag-number' }), count = a.bodies.max > 1 ? h('em', { class: 'tag-count' }) : null, badges = h('div', { class: 'tag-badges' }), plan = h('div', { class: 'tag-plan' }), words = h('div', { class: 'tag-words' });
      const root = h('div', { class: `tag ${a.side} ${a.rank}`, style: `--of:${homeOf(a.kind).ink}` }, h('div', { class: 'tag-over' }, threat, plan, will, badges), h('div', { class: 'tag-strip' }, nth ? h('i', { class: 'tag-nth' }, nth) : null, count, h('div', { class: 'tag-track' }, loss, bar, number)));
      const head = h('div', { class: `head ${a.side}` }, words, h('i', { class: 'pointer', 'aria-hidden': 'true' }));
      this.#tags.set(a.id, { side: a.side, will, threat, root, head, bar, loss, number, count, badges, plan, words, size: null, lift: 0, wide: 0 });
      this.#page.append(root, head);
      this.set(a.id, { hp: a.hp.now, max: a.hp.max, ward: a.ward, bodies: a.bodies.now, statuses: a.statuses, control: a.control });
    }
  }
  under(height: number): void { this.#top = height; }
  open(): void { this.#page.classList.add('open'); }
  close(): void { this.#page.classList.remove('open'); }

  set(actor: string, now: { hp: number; max: number; ward: number; bodies: number; statuses: readonly StatusView[]; control: number }): void {
    const t = this.#tags.get(actor);
    if (!t) return;
    t.bar.style.width = t.loss.style.width = `${Math.max(0, (now.hp / now.max) * 100)}%`;
    t.number.textContent = now.ward ? `${now.hp} +${now.ward}` : String(now.hp);
    t.root.classList.toggle('long', t.number.textContent.length > 4);
    t.root.classList.toggle('warded', now.ward > 0);
    if (t.count) t.count.textContent = String(now.bodies);
    // Who obeys says nothing. A little unrest is a wave under the count, more is a slack rein, and a number when it weighs.
    t.root.classList.toggle('murmurs', now.control < 100 && now.control >= 90);
    if (now.control < 90) t.will.replaceChildren(svg(iconOf('mark.rein')), now.control < 75 ? `${Math.round(now.control)}%` : ''); else t.will.replaceChildren();
    t.will.classList.toggle('on', now.control < 90);
    t.badges.replaceChildren(...now.statuses.map(s => { const b = h('span', { class: 'badge', style: `--ink-here:${inkOf(s.id)}` }, svg(iconOf(s.id))); if (s.stacks > 1) b.append(h('em', null, s.stacks)); return b; }));
  }

  intents(list: readonly IntentView[]): void {
    // Friends whom one of their own side will strike when it does as it likes.
    const friendly = new Map<string, number>();
    for (const i of list) if (this.#tags.get(i.actor)?.side === 'warband') for (const m of i.harms) if (m.actor !== i.actor && this.#tags.get(m.actor)?.side === 'warband') friendly.set(m.actor, (friendly.get(m.actor) ?? 0) + m.amount);
    for (const [id, t] of this.#tags) { const n = friendly.get(id); t.threat.classList.toggle('on', !!n); t.threat.replaceChildren(...(n ? [svg(iconOf('mark.wild')), h('span', null, n)] : [])); }
    for (const [id, t] of this.#tags) {
      const plan = list.find(i => i.actor === id), strikes = !!plan?.skill;
      // Whom it is aimed at is drawn on the page; here stands only what it will do, also when that is aimed at nobody: a Ward, an order.
      const main = plan?.skill ? [svg(iconOf(plan.skill)), plan.amount ? h('span', null, plan.amount) : ''] : plan && (plan.leaves || plan.path.length || !plan.quick) ? [svg(iconOf(plan.leaves ? 'mark.leave' : plan.path.length ? 'mark.move' : 'mark.hold'))] : [], quick = plan?.quick ? [svg(iconOf(plan.quick.skill))] : [];
      t.plan.replaceChildren(...(plan?.quick?.first ? [...quick, ...main] : [...main, ...quick]));
      t.plan.className = `tag-plan${strikes ? ' on' : plan ? ' on walk' : ''}${strikes && ['gift', 'thread'].includes(skillArtOf(plan.skill!, []).form) ? ' kind' : ''}${plan?.sure === false ? ' guess' : ''}${t.side === 'warband' && plan?.harms.some(m => m.actor !== id && this.#tags.get(m.actor)?.side === 'warband') ? ' betrays' : ''}`;
    }
  }

  point(active: string | null, targets: readonly string[]): void { for (const [id, t] of this.#tags) for (const e of [t.root, t.head]) { e.classList.toggle('active', id === active); e.classList.toggle('aimed', targets.includes(id)); } }

  at(clientX: number, clientY: number): string | null {
    for (const [id, t] of this.#tags) { const b = t.root.getBoundingClientRect(); if (clientX >= b.left && clientX <= b.right && clientY >= b.top && clientY <= b.bottom) return id; }
    return null;
  }

  leave(actor: string): void {
    const t = this.#tags.get(actor);
    if (!t) return;
    this.#tags.delete(actor);
    t.root.classList.add('leaving'); t.head.classList.add('leaving');
    void this.#stage.clock.wait(500).then(() => { t.root.remove(); t.head.remove(); });
  }

  caption(actor: string, text: string, tone = 'gold'): void {
    const t = this.#tags.get(actor), word = h('b', { class: `caption ${tone}` }, text);
    if (!t) {
      const sign = h('div', { class: 'sign', role: 'status' }, h('i', { style: `clip-path:${rim(text.length, 'torn')}` }), h('span', null, text));
      this.#page.append(sign);
      void this.#stage.clock.wait(this.#stage.clock.lasting(1400)).then(() => { sign.classList.add('leaving'); return this.#stage.clock.wait(300); }).then(() => sign.remove());
      return;
    }
    if ([...t.words.children].some(c => c.textContent === text)) return;
    t.words.append(word); t.size = null;
    void this.#stage.clock.wait(this.#stage.clock.lasting(1250)).then(() => { word.remove(); t.size = null; });
  }

  announce(name: string, text: string): void {
    const sign = h('div', { class: 'sign big', role: 'status' }, h('i', { style: `clip-path:${rim(name.length + 3, 'torn')}` }), h('span', null, name, h('small', null, text)));
    // It lies over the line of turns, not over the board: nobody has to wait for it to go.
    this.#page.after(sign);
    void this.#stage.clock.wait(2600).then(() => { sign.classList.add('leaving'); return this.#stage.clock.wait(400); }).then(() => sign.remove());
  }

  float(actor: string, text: string, tone: string, strength: number, why?: string): void {
    const s = this.#spots.get(actor);
    if (!s) return;
    const word = h('div', { class: `float ${tone}`, style: `--big:${strength}` }, text, why ? h('small', null, why) : null), from = new Vector3(s.x, s.tall * 0.72, s.z);
    this.#page.append(word);
    const w = word.offsetWidth || 60, high = word.offsetHeight || 50, base = this.#stage.project(from);
    // The first free place near the hit: over it, beside it, then higher. Captions take their place first.
    const page = this.#page.getBoundingClientRect(), said = [...this.#page.querySelectorAll('.caption')].map(c => { const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2 - page.left, y: b.top + b.height / 2 - page.top, w: b.width, h: b.height }; });
    const spot = [[0, -70], [-w, -52], [w, -52], [0, -70 - high], [-w, -60 - high], [w, -60 - high], [0, -76 - high * 2], [-w, -66 - high * 2]].map(([dx, dy]) => ({ x: base.x + dx!, y: base.y + dy!, w, h: high, dx: dx!, dy: dy! }))
      .find(p => ![...this.#flying, ...said].some(f => Math.abs(f.x - p.x) < (f.w + w) / 2 && Math.abs(f.y - p.y) < (f.h + high) / 2)) ?? { x: base.x, y: base.y - 70 - high * 3, w, h: high, dx: 0, dy: -70 - high * 3 };
    this.#flying.add(spot);
    const tilt = (this.#dice() - 0.5) * 12;
    void this.#stage.clock.tween(this.#stage.clock.lasting(900), k => {
      const p = this.#stage.project(from), pop = k < 0.15 ? 0.4 + (k / 0.15) * 0.85 : 1.25 - Math.min(1, (k - 0.15) * 8) * 0.25, out = ease.out(Math.min(1, k * 2.2));
      word.style.transform = `translate(${p.x + spot.dx * out}px, ${Math.max(this.#top + high / 2, p.y + spot.dy * out)}px) translate(-50%,-50%) rotate(${tilt}deg) scale(${pop})`;
      word.style.opacity = String(k < 0.75 ? 1 : (1 - k) * 4);
    }, ease.linear).then(() => { word.remove(); this.#flying.delete(spot); });
  }

  hint(text: string | null, beside: string | null): void {
    this.#beside = beside;
    this.#hint.classList.toggle('on', !!text);
    if (text) { this.#hint.replaceChildren(h('i', { style: `clip-path:${rim(text.length, 'torn')}` }), h('span', null, text)); this.#hintSize = { w: this.#hint.offsetWidth, h: this.#hint.offsetHeight }; this.#hintAt = 0; }
    // A place for it is looked for first.
    this.#hint.style.visibility = 'hidden';
  }

  update(dt: number): void {
    const s = this.#stage, width = s.canvas.clientWidth, heads: (Flying & { t: Tag })[] = [], labels: Flying[] = [], people: Flying[] = [];
    let beside: { x: number; y: number; wide: number; top: number } | null = null;
    for (const [id, t] of this.#tags) {
      const spot = this.#spots.get(id);
      if (!spot) continue;
      const foot = s.project(new Vector3(spot.x, 0.12, spot.z + 0.98)), wide = s.project(new Vector3(spot.x + 0.866, 0.12, spot.z + 0.5)).x - s.project(new Vector3(spot.x - 0.866, 0.12, spot.z + 0.5)).x;
      if (Math.abs(wide - t.wide) > 0.6) { t.wide = wide; t.root.style.setProperty('--hex', `${wide.toFixed(1)}px`); }
      t.root.style.transform = `translate(${foot.x.toFixed(1)}px, ${foot.y.toFixed(1)}px) translate(-50%, -100%)`;
      t.size ??= { w: t.head.offsetWidth, h: t.head.offsetHeight };
      const head = s.project(new Vector3(spot.x, spot.y + spot.tall * 0.93, spot.z - spot.tall * 0.36));
      heads.push({ x: Math.max(t.size.w / 2 + 4, Math.min(width - t.size.w / 2 - 4, head.x)), y: Math.max(this.#top, head.y - t.size.h), w: t.size.w, h: t.size.h, t });
      labels.push({ x: foot.x, y: foot.y - wide * 0.45, w: wide * 0.66, h: wide * 0.45 });
      people.push({ x: foot.x, y: head.y, w: wide * 0.8, h: foot.y - head.y });
      if (this.#beside === id) beside = { x: foot.x, y: foot.y, wide, top: head.y };
    }
    // About the buttons: above them, at the edge.
    if (this.#beside === 'end') { const high = s.canvas.clientHeight; beside = { x: width - this.#hintSize.w / 2 - 12, y: high * 0.57, wide: 60, top: high * 0.57 }; }
    if (beside) this.#lay(beside, labels, people, width);
    // All plates speak alike: the narrowest hex decides for the board, and a little more room is needed to change back.
    const least = Math.min(Infinity, ...[...this.#tags.values()].map(t => t.wide || Infinity)), crowded = least < CROWDED + (this.#crowded ? 6 : 0);
    if (crowded !== this.#crowded) { this.#crowded = crowded; this.#page.classList.toggle('crowded', crowded); }
    // Only words over the heads can be longer than a hex; they make room for one another.
    const follow = 1 - Math.exp(-Math.max(dt, 0.001) * 16);
    for (const b of part(heads, -1)) {
      const from = heads.find(o => o.t === b.t)!;
      b.t.lift += (b.y - from.y - b.t.lift) * follow;
      b.t.head.style.transform = `translate(${b.x.toFixed(1)}px, ${(from.y + b.t.lift).toFixed(1)}px) translate(-50%, 0)`;
    }
  }

  /** Lays the hint near the one it is about, where it covers nobody's label. Where there is no such place it is not shown. */
  #lay(by: { x: number; y: number; wide: number; top: number }, labels: readonly Flying[], people: readonly Flying[], width: number): void {
    const { w, h } = this.#hintSize, high = this.#stage.canvas.clientHeight, side = w / 2 + by.wide * 0.6, middle = (by.y + by.top) / 2 - h / 2;
    const places = [[by.x, by.y + by.wide * 0.3], [by.x, by.top - h - by.wide * 0.3], [by.x + side, middle], [by.x - side, middle], [by.x + side, by.y], [by.x - side, by.y], [by.x + side, by.top - h], [by.x - side, by.top - h]] as const;
    const clear = (of: readonly Flying[]) => ([x, y]: readonly [number, number]) => x - w / 2 > 6 && x + w / 2 < width - 6 && y > high * 0.12 && y + h < high * 0.84 && !of.some(l => Math.abs(l.x - x) < (l.w + w) / 2 + 4 && y < l.y + l.h + 4 && y + h + 4 > l.y);
    // Best beside everybody, else at least beside every label.
    const free = places.some(clear(people)) ? clear(people) : clear(labels);
    if (!places[this.#hintAt] || !free(places[this.#hintAt]!)) this.#hintAt = places.findIndex(free);
    const at = places[this.#hintAt];
    this.#hint.style.visibility = at ? 'visible' : 'hidden';
    if (at) this.#hint.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px) translate(-50%, 0)`;
  }
  dispose(): void { this.#page.remove(); }
}
