import { iconOf, landSign, soul } from '#art';
import type { Spot } from '#board';
import { h, svg, type Say } from '#kit';
import { place, type Layer, type Stage } from '#stage';
import type { Hex, LandPiece, LandLegion, MapView, WayPreview } from '#port';
import { Vector3 } from 'three';
import { groundId, knownOf } from './chart.ts';
import { shared, type Box } from './boxes.ts';
import { ageOf, dueOf, nightOf } from './subject.ts';
import { endOf, loose, turnOf, walksOf, type Walk } from './tracks.ts';
import { CAMP } from './company.ts';

interface Label { /** Where it lies in the picture now. */ box: Box | null; /** What it is about is out of the picture: only an arrow at the rim is left of it. */ away: boolean;  root: HTMLElement; /** Under whom it lies, or where on the page. */ spot: string | null; at: Vector3; /** How far in front of its point, in world units. */ front: number; size: { w: number; h: number } | null; key: string; /** How far it has stepped aside by now. */ x: number | null; y: number | null }

/** The player's own first, names of places last. */
const ranks = ['ours', 'empty', 'omen', 'wild', 'thing', 'camp', 'night', 'track', 'place'];
/** How far, in pixels, a word about tracks or a home may be pushed aside before it says nothing any more and is left out. */
const FAR = 44;
/** Words that come and go with what is pointed at, and not with the map. */
const passing = /^(night|empty|lives)/;
const rank = (e: HTMLElement): number => ranks.findIndex(r => e.classList.contains(r));

/** Words that lie on the page: names of places, who stands where and how old that is, where night falls. They keep a size that
 *  can be read from any height, and never cover one another. */
export class Labels implements Layer {
  readonly #page: HTMLElement;
  readonly #stage: Stage;
  readonly #spots: ReadonlyMap<string, Spot>;
  readonly #say: Say;
  readonly #choose: (id: string) => void;
  readonly #focus: (id: string) => void;
  readonly #all = new Map<string, Label>();
  #grown = 1;
  #edges: Box[] = [];

  constructor(holder: HTMLElement, stage: Stage, spots: ReadonlyMap<string, Spot>, say: Say, choose: (id: string) => void, focus: (id: string) => void) {
    this.#stage = stage; this.#spots = spots; this.#say = say; this.#choose = choose; this.#focus = focus;
    this.#page = h('div', { class: 'labels', role: 'group', 'aria-label': say('map.known') });
    holder.append(this.#page);
  }

  show(map: MapView): void {
    const say = this.#say, old = new Set(this.#all.keys());
    for (const n of map.names) { const id = `name ${n.name}`; old.delete(id); this.#set(id, `${n.seen}`, null, place(n.at), 0.95, () => h('div', { class: `place${n.seen ? '' : ' told'}` }, n.seen ? null : h('small', null, say('map.theySay')), h('b', null, n.name))); }
    for (const p of map.pieces) { old.delete(p.id); this.#set(p.id, JSON.stringify([p.bodies, p.level, ageOf(p, say), p.state, p.mood, p.asks, p.bound, p.fortune?.trait]), p.id, new Vector3(), 0.86, () => this.#piece(p)); }
    for (const l of map.legions) { old.delete(l.id); this.#set(l.id, JSON.stringify(l.effort), l.id, new Vector3(), 0.72, () => this.#legion(l)); }
    old.delete(CAMP); this.#set(CAMP, '', null, place(map.camp), 1, () => this.#button(CAMP, 'camp', say('map.camp'), svg(landSign('camp')), h('b', null, say('map.camp'))));
    for (const o of map.omens) { const id = groundId(o.at); old.delete(id); this.#set(id, `${o.rule} ${o.in}`, id, new Vector3(), 0.8, () => this.#button(id, 'omen', `${o.name}, ${dueOf(o, say)}`, svg(landSign('omen')), h('b', null, o.name), h('small', null, dueOf(o, say)))); }
    const taken = new Set(map.omens.map(o => groundId(o.at)));
    for (const w of loose(map, walksOf(map.tracks)).sort((a, b) => a.age - b.age)) { const id = groundId(endOf(w)); if (taken.has(id)) continue; taken.add(id); old.delete(id); this.#set(id, JSON.stringify(w), null, place(endOf(w)), 0.1, () => this.#walk(w)); }
    for (const id of old) if (!passing.test(id)) this.#drop(id);
  }

  /** Whose home it is, while they are in hand. */
  lives(p: LandPiece | null): void { if (p?.home) this.#set('lives', p.id, null, place(p.home), 0.5, () => h('div', { class: 'night lives' }, svg(landSign('home')), h('b', null, this.#say('map.homeOf', { who: p.name })))); else this.#drop('lives'); }

  /** Somebody was believed to be here and is not. It stays until the next order. */
  empty(at: Hex, text: string): void { this.#set(`empty ${at.q} ${at.r}`, text, null, place(at), 0.1, () => h('div', { class: 'empty', role: 'status' }, svg(iconOf('mark.no')), h('b', null, text))); }
  forget(): void { for (const id of [...this.#all.keys()]) if (id.startsWith('empty')) this.#drop(id); }

  /** Where each day of a way ends. */
  nights(way: WayPreview | null): void {
    const list = way?.nights ?? [];
    list.forEach((at, i) => this.#set(`night ${i}`, `${at.q} ${at.r}`, null, place(at), 0.1, () => h('div', { class: 'night' }, svg(landSign('night')), h('b', null, this.#say('map.night', { n: i + 1 })))));
    for (const id of [...this.#all.keys()]) if (id.startsWith('night') && Number(id.slice(6)) >= list.length) this.#drop(id);
  }

  #set(id: string, key: string, spot: string | null, at: Vector3, front: number, make: () => HTMLElement): void {
    const had = this.#all.get(id);
    if (had?.key === key) return;
    const root = make(), held = !!had && had.root === (had.root.getRootNode() as ShadowRoot).activeElement;
    if (had) had.root.replaceWith(root); else this.#page.append(root);
    if (held) root.focus({ preventScroll: true });
    this.#all.set(id, { root, spot, at, front, size: null, key, x: null, y: null, box: null, away: false });
  }
  #drop(id: string): void { this.#all.get(id)?.root.remove(); this.#all.delete(id); }

  /** The pointer finds them by their place; for keys and for who listens they are buttons. */
  #button(id: string, kind: string, words: string, ...content: (Node | null)[]): HTMLElement {
    const b = h('button', { type: 'button', class: `label ${kind}`, 'aria-label': words, onclick: () => this.#choose(id), onfocus: () => { if (b.matches(':focus-visible')) this.#focus(id); } }, ...content);
    return b;
  }
  #piece(p: LandPiece): HTMLElement {
    const say = this.#say, known = knownOf(p), now = known === 'now', age = ageOf(p, say), wild = p.kind === 'wild', { mood, asks, fortune } = p, willing = asks === null ? null : `${say('map.willing')}, ${say('map.willingEach', { n: asks })}`, manner = p.bound ? say(p.bound === 'pit' ? 'map.inPitShort' : 'map.atPreyShort') : mood && say(`map.${mood}`), level = say('common.level', { n: p.level });
    const dotted = (...words: (string | null)[]) => words.filter(Boolean).join(' \u00b7 ');
    return this.#button(p.id, `${p.kind} ${known}${willing ? ' willing' : ''}`, [wild ? `${p.bodies} ${p.name}` : p.name, fortune?.name, age, willing ?? manner, wild ? level : p.state].filter(Boolean).join(', '),
      h('b', null, wild ? h('em', null, p.bodies) : null, p.name, !wild && fortune ? svg(landSign('fortune')) : null), fortune?.name ? h('i', null, svg(landSign('fortune')), fortune.name) : null,
      wild ? h('small', null, willing ? svg(soul('currentColor')) : mood ? svg(landSign(p.bound ? 'halt' : mood)) : null, dotted(willing ?? manner, now ? willing ? null : level : age)) : h('small', null, dotted(p.state, now ? null : age)));
  }
  /** The last of their tracks: how many, which way, and when. */
  #walk(w: Walk): HTMLElement {
    const [from, to] = w.path.slice(-2), when = nightOf(w, this.#say);
    return this.#button(groundId(endOf(w)), `track age-${w.age}`, `${this.#say('map.tracks', { who: w.name })}, ${w.bodies}, ${when}`, h('em', null, w.bodies), h('span', { class: 'way', style: `--turn:${turnOf(from!, to!).toFixed(2)}rad` }, svg(landSign('again'))), h('small', null, when));
  }
  #legion(l: LandLegion): HTMLElement {
    const words = this.#say('map.effortOf', { n: l.effort.now, max: l.effort.max });
    return this.#button(l.id, 'ours', `${l.name}, ${words}`, h('b', null, l.name), h('small', null, svg(landSign('effort')), l.effort.now));
  }

  /** Whose label lies at a place of the window. */
  at(clientX: number, clientY: number): string | null {
    for (const [id, l] of this.#all) if (l.root.classList.contains('label') && l.root.style.visibility !== 'hidden') { const b = l.root.getBoundingClientRect(); if (clientX >= b.left && clientX <= b.right && clientY >= b.top && clientY <= b.bottom) return id; }
    return null;
  }
  /** What lies over the page now, in front of the words. */
  keepOff(over: readonly Element[]): void {
    const o = this.#page.getBoundingClientRect();
    this.#edges = over.map(e => e.getBoundingClientRect()).filter(b => b.width > 0).map(b => ({ x: b.left + b.width / 2 - o.left, y: b.top - o.top, w: b.width, h: b.height }));
  }
  get edges(): readonly Box[] { return this.#edges; }
  /** Where all other words lie. */
  words(but: string | null): Box[] { return [...this.#all].flatMap(([id, l]) => (id !== but && l.box && !l.away ? [l.box] : [])); }
  /** The place somebody takes in the picture, with the words about them. */
  about(id: string): Box[] { const l = this.#all.get(id), s = this.#spots.get(id); return [...(s ? [this.#figure(s)] : []), ...(l?.box && !l.away ? [l.box] : [])]; }
  point(id: string | null): void { for (const [key, l] of this.#all) l.root.classList.toggle('on', key === id); }

  /** How high the eye is, 0 to 1, and how much larger everybody stands for it. */
  rise(height: number, grown: number): void { this.#grown = grown; this.#page.style.setProperty('--up', height.toFixed(2)); for (const l of this.#all.values()) l.size = null; }

  update(dt: number): void {
    const { clientWidth: wide, clientHeight: high } = this.#stage.canvas, follow = 1 - Math.exp(-Math.max(dt, 0.001) * 14), laid: Box[] = [];
    const boxes = [...this.#all.values()].flatMap(l => {
      const spot = l.spot ? this.#spots.get(l.spot) : null;
      if (l.spot && !spot) { l.root.style.visibility = 'hidden'; return []; }
      const p = this.#stage.project(spot ? new Vector3(spot.x, 0.1, spot.z + l.front) : new Vector3(l.at.x, 0.1, l.at.z + l.front)), away = p.x < 0 || p.x > wide || p.y < 0 || p.y > high;
      if (away !== l.away) { l.away = away; l.size = null; l.root.classList.toggle('away', away); }
      l.size ??= { w: l.root.offsetWidth, h: l.root.offsetHeight };
      return [{ x: p.x, y: p.y, w: l.size.w, h: l.size.h, l, from: p.y }];
    });
    // Nobody's words lie over the player's own people, and names of places over nobody at all.
    const people = boxes.flatMap(({ l }) => { const s = l.spot ? this.#spots.get(l.spot) : l.root.classList.contains('camp') ? this.#spots.get(CAMP) : null; return s ? [{ ...this.#figure(s), ours: l.root.classList.contains('ours') }] : []; });
    laid.push(...people.filter(p => p.ours));
    // Who matters most keeps its place; the others step out of the way, as little as they can.
    for (const b of boxes.sort((m, n) => rank(m.l.root) - rank(n.l.root))) {
      if (b.l.away) { this.#point(b, laid, wide, high); continue; }
      b.x = Math.max(b.w / 2 + 4, Math.min(wide - b.w / 2 - 4, b.x));
      this.#clear(b);
      // Words about somebody lie before them or over them, never on them.
      const own = b.l.spot && this.#spots.get(b.l.spot), others = [...laid, ...(b.l.root.matches('.place, .lives, .track') ? people : own ? [this.#figure(own)] : []), ...this.#edges];
      // Up or down, and a little to the side where that is nearer.
      const seat = [0, -0.25, 0.25, -0.5, 0.5].flatMap(k => {
        const x = b.x + k * b.w, near = others.filter(o => Math.abs(o.x - x) < (o.w + b.w) / 2 + 2);
        return x - b.w / 2 < 0 || x + b.w / 2 > wide ? [] : [b.from, ...near.flatMap(o => [o.y + o.h + 1, o.y - b.h - 1])].filter(y => !near.some(o => y < o.y + o.h && y + b.h > o.y) && (y + b.h < high || b.from + b.h >= high) && (y >= 0 || b.from < 0)).map(y => ({ x, y, far: Math.abs(y - b.from) + Math.abs(x - b.x) * 1.5 }));
      }).sort((m, n) => m.far - n.far)[0];
      if (b.l.root.matches('.track, .lives') && (!seat || seat.far > FAR)) { b.l.root.style.visibility = 'hidden'; b.l.box = null; continue; }
      const aside = (seat?.x ?? b.x) - b.x, was = b.l.x ?? aside;
      b.y = seat?.y ?? b.from; b.x += b.l.x = was + (aside - was) * follow;
      laid.push(b); b.l.box = b;
      const push = b.y - b.from, had = b.l.y ?? push;
      b.l.y = had + (push - had) * follow;
      b.l.root.style.visibility = 'visible';
      b.l.root.style.transform = `translate(${b.x.toFixed(1)}px, ${(b.from + b.l.y).toFixed(1)}px) translate(-50%, 0)`;
    }
  }

  /** Who lives out there, and what is foretold, is pointed to from the rim of the picture; of everything else out of it nothing is said. */
  #point(b: Box & { l: Label }, laid: Box[], wide: number, high: number): void {
    const { root } = b.l, told = root.matches('.wild, .omen');
    root.style.visibility = told ? 'visible' : 'hidden';
    if (!told) return;
    const middle = { x: wide * 0.56, y: high * 0.5 }, dx = b.x - middle.x, dy = b.y - middle.y, rim = 14, k = Math.min(...[dx > 0 ? (wide - rim - b.w / 2 - middle.x) / dx : dx < 0 ? (rim + b.w / 2 - middle.x) / dx : Infinity, dy > 0 ? (high - rim - b.h - middle.y) / dy : dy < 0 ? (rim - middle.y) / dy : Infinity]);
    const best = { ...b, x: middle.x + dx * k, y: middle.y + dy * k, from: 0 }, free = (o: Box) => ![...this.#edges, ...laid].some(e => shared(o, e) > 0), far = (o: Box) => Math.hypot(o.x - best.x, o.y - best.y);
    // Where something lies already it goes along the rim to the nearest free place, round a corner if it has to.
    const [left, right, low] = [rim + b.w / 2, wide - rim - b.w / 2, high - rim - b.h], rest = () => [...Array.from({ length: 48 }, (_, i) => left + ((right - left) * i) / 47).flatMap(x => [{ x, y: rim }, { x, y: low }]), ...Array.from({ length: 48 }, (_, i) => rim + ((low - rim) * i) / 47).flatMap(y => [{ x: left, y }, { x: right, y }])].map(p => ({ ...best, ...p }));
    const at = free(best) ? best : rest().filter(free).sort((m, n) => far(m) - far(n))[0] ?? best;
    laid.push(at); b.l.box = at;
    root.style.setProperty('--turn', `${Math.atan2(dy, dx).toFixed(2)}rad`);
    root.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, 0)`;
  }

  /** Words under something at the edge of the page go out from under it by the shortest way. Where that is far, whatever they
   *  are about lies under it too. */
  #clear(b: Box & { from: number }): void {
    const { clientWidth: w, clientHeight: high } = this.#stage.canvas;
    for (const e of this.#edges) {
      if (!shared(b, e)) continue;
      const left = e.x - (e.w + b.w) / 2 - 4, right = e.x + (e.w + b.w) / 2 + 4, ways = ([[left - b.x, 0], [right - b.x, 0], [0, e.y - b.h - 4 - b.y], [0, e.y + e.h + 4 - b.y]] as const).filter(([x, y]) => b.x + x - b.w / 2 >= 0 && b.x + x + b.w / 2 <= w && b.y + y >= 0 && b.y + y + b.h <= high);
      const [dx, dy] = ways.sort((m, n) => Math.hypot(...m) - Math.hypot(...n))[0] ?? [0, 0];
      if (Math.hypot(dx, dy) < 170) { b.x += dx; b.y += dy; b.from += dy; }
    }
  }
  /** The place a figure takes in the picture. */
  #figure(s: Spot): { x: number; y: number; w: number; h: number } {
    const k = this.#grown, tall = s.tall * (s.size ?? 1) * k, at = (x: number, y: number, z: number) => this.#stage.project(new Vector3(s.x + x, y, s.z + z)), foot = at(0, 0.1, 0), head = at(0, tall * 0.75, tall * -0.45);
    return { x: foot.x, y: head.y, w: (at(0.6 * k, 0.1, 0).x - foot.x) * 2, h: foot.y - head.y };
  }
  dispose(): void { this.#page.remove(); }
}
