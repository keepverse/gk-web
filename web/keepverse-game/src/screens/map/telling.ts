import { goodPicture } from '#art';
import type { Field } from '#board';
import { h, type Say, type Synth } from '#kit';
import { hexKey, type Hex, type MapReport, type MapView, type Told } from '#port';
import type { Stage, Vfx } from '#stage';
import { place } from '#stage';
import { apart, groundAt, printOf, seenTiles } from './chart.ts';
import type { Company } from './company.ts';
import type { Eye } from './eye.ts';
import { url, type Hud } from './hud.ts';
import type { Sheet } from './sheet.ts';

export interface Parts { root: HTMLElement; stage: Stage; field: Field; sheet: Sheet; company: Company; eye: Eye; hud: Hud; vfx: Vfx; sound: Synth; say: Say }
/** Milliseconds: one step of a walk, and how long the wave from a lookout takes to reach the next ring of hexes. */
const STEP = 210, RING = 120;
export interface Line { text: string; show: (() => void) | null }

/** Shows what an order led to, in the order in which it happened, and leaves the page as the port tells it. What is worth
 *  saying in words is handed back. */
export class Telling {
  readonly #c: Parts;
  #map: MapView;
  /** What lies on the page now, by hex. */
  readonly #printed = new Map<string, string>();
  /** Names of goods, as the uses told them: a good nobody has yet stands in no list. */
  readonly #names = new Map<string, string>();
  constructor(parts: Parts, map: MapView) { this.#c = parts; this.#map = map; }

  /** The page was printed from this map. */
  lie(map: MapView): void { for (const t of seenTiles(map)) this.#printed.set(hexKey(t.at), t.ground); this.#map = map; this.#learn(map); }

  /** `wanted` is where somebody was sent; whoever stops before that has seen something. */
  async play(report: MapReport, wanted: Hex | null = null): Promise<Line[]> {
    const { stage, company, eye, sound, vfx } = this.#c, { told, map } = report, calm = stage.clock.calm;
    const fresh = seenTiles(map).filter(t => !this.#printed.has(hexKey(t.at))), walked = told.filter(t => t.what === 'moved').map(t => t.at);
    // How far they must have seen on this walk, for every hex that is new to have been found on it.
    const reach = Math.max(0, ...fresh.map(f => Math.min(Infinity, ...walked.map(w => apart(w, f.at)))).filter(Number.isFinite));
    const fromAbove = told.some(t => t.what === 'used' && this.#seesFrom(t));
    if (!calm) for (const t of told) {
      if (t.what === 'moved') {
        if (!eye.high) eye.to(place(t.at));
        void this.#found(map, t.at, reach);
        sound.play('step');
        await company.step(t.who, t.at, STEP);
        vfx.dust(place(t.at, 0.15), 3, 0.6);
      } else if (t.what === 'sighted') { if (!fromAbove) await this.#sight(t, map); }
      else if (fromAbove) await this.#climb(t, this.#seesFrom(t), report);
      else if (t.what === 'used') { void company.bow(t.who); await stage.clock.wait(180); await this.#fly(t); }
      else if (t.what === 'roamed') await this.#roam(t);
      else if (t.what === 'barred' || t.what === 'longer') { sound.play('denied'); await company.bow(t.who); }
    }
    else {
      for (const t of told) if (t.what === 'used' && this.#seesFrom(t)) eye.circle(t.at, this.#seesFrom(t));
      if (walked.length) eye.reveal(walked.at(-1)!);
      for (const t of told) if (t.what === 'sighted' && !fromAbove) eye.reveal(t.at);
    }
    const lines = this.#lines(told, map, wanted);
    await this.settle(map);
    return lines;
  }

  /** The page as the port tells it. */
  async settle(map: MapView): Promise<void> {
    this.#map = map;
    this.#learn(map);
    this.#c.sheet.show(map);
    await Promise.all([...seenTiles(map).map(t => this.#print(t.at, t.ground)), this.#c.company.show(map)]);
  }

  async #print(at: Hex, ground: string, after = 0): Promise<void> {
    if (this.#printed.get(hexKey(at)) === ground) return;
    this.#printed.set(hexKey(at), ground);
    await this.#c.stage.clock.wait(after);
    await this.#c.field.change(at, ground);
  }
  /** What nobody had seen comes up as somebody passes. */
  async #found(map: MapView, around: Hex, far: number): Promise<void> {
    await Promise.all(seenTiles(map).filter(t => !this.#printed.has(hexKey(t.at)) && apart(t.at, around) <= far).map(t => this.#print(t.at, t.ground, apart(t.at, around) * 45)));
  }

  /** How far one sees from the thing that was used; 0 for one that shows nothing. */
  #seesFrom(t: Told): number { return Object.keys(t.numbers).length ? 0 : Math.max(0, ...(this.#map.pieces.find(p => p.id === t.whom)?.uses ?? []).map(u => u.sees)); }

  /** From the top of a tree the land comes up in a wave, ring after ring and in all its colours, with whoever stands on it.
   *  When the climber is down again, what is out of sight folds into memory, from the rim back to the tree. */
  async #climb(t: Told, sees: number, { told, map }: MapReport): Promise<void> {
    const { stage, company, eye, sound, vfx } = this.#c, { clock } = stage, around = (a: Hex) => apart(a, t.at);
    const ring = seenTiles(map).filter(x => around(x.at) <= sees), news = told.filter(x => x.what === 'sighted' && x.whom);
    eye.circle(t.at, sees);
    sound.play('rustle');
    await company.climb(t.who, company.tallOf(t.whom!) * 0.72, 620);
    sound.play('unfold');
    const rings = Array.from({ length: sees }, (_, i) => i + 1);
    for (const far of rings) void clock.wait(far * RING).then(() => { if (ring.some(x => around(x.at) === far && !this.#printed.has(hexKey(x.at)))) sound.play('hover'); vfx.dust(place(t.at, 0.2), 1, 0.4); });
    await Promise.all([
      ...ring.map(x => this.#print(x.at, groundAt(map, x.at)!, around(x.at) * RING)),
      ...news.map(async n => { await clock.wait((around(n.at) + 3) * RING); sound.play('turn'); await company.show(map, n.whom!); company.warm(news.map(n => n.whom!)); }),
    ]);
    await clock.wait(clock.lasting(news.length ? 1300 : 700));
    company.warm([]);
    await company.climb(t.who, 0, 460);
    sound.play('rustle');
    await Promise.all(ring.map(x => this.#print(x.at, printOf(map, x.at)!, (sees - around(x.at)) * 55)));
  }

  /** Somebody new: the eye goes there and comes back. */
  async #sight(t: Told, map: MapView): Promise<void> {
    const { stage, company, eye, sound } = this.#c, legion = map.legions.find(l => l.id === t.who);
    if (!t.whom) return;
    const tile = printOf(map, t.at);
    if (tile) void this.#print(t.at, tile);
    sound.play('turn');
    if (!eye.high) eye.to(place(t.at));
    await company.show(map, t.whom);
    company.warm([t.whom]);
    await stage.clock.wait(stage.clock.lasting(950));
    company.warm([]);
    if (legion && !eye.high) eye.to(company.spots.get(legion.id) ?? place(legion.at));
    await stage.clock.wait(260);
  }

  /** A wild legion that is watched goes its way. */
  async #roam(t: Told): Promise<void> {
    const { company, stage } = this.#c, from = this.#map.pieces.find(p => p.id === t.who)?.at;
    if (!from || !company.spots.has(t.who)) return;
    company.warm([t.who]);
    await company.step(t.who, t.at, Math.min(1600, 260 + apart(from, t.at) * 190));
    company.warm([]);
    await stage.clock.wait(120);
  }

  /** What was gathered flies into the bag, one picture for each. */
  async #fly(t: Told): Promise<void> {
    const { root, stage, hud, sound } = this.#c, from = stage.project(place(t.at, 0.6)), to = hud.bagAt(), box = root.getBoundingClientRect();
    await Promise.all(Object.entries(t.numbers).flatMap(([good, n]) => Array.from({ length: Math.min(6, n) }, (_, i) => ({ good, i }))).map(async ({ good, i }) => {
      const thing = h('img', { class: 'flying', src: url(goodPicture(good)), alt: '' });
      root.append(thing);
      await stage.clock.wait(i * 130);
      await stage.clock.tween(760, k => { const x = from.x + (to.x - box.left - from.x) * k, y = from.y + (to.y - box.top - from.y) * k - Math.sin(Math.PI * k) * 130; thing.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${k * 300 + i * 40}deg) scale(${1.25 - k * 0.55})`; });
      thing.remove();
      sound.play('select');
    }));
  }

  /** The same in words, for who skips, who listens and who wants no movement. */
  #lines(told: readonly Told[], map: MapView, wanted: Hex | null): Line[] {
    const say = this.#c.say, piece = (id: string | null) => map.pieces.find(p => p.id === id), name = (id: string) => map.legions.find(l => l.id === id)?.name ?? '';
    const names = (good: string) => map.goods.find(g => g.id === good)?.name ?? this.#names.get(good) ?? '';
    const stopped = told.filter(t => t.what === 'sighted').flatMap(t => { const l = map.legions.find(l => l.id === t.who), to = wanted ?? this.#map.legions.find(l => l.id === t.who)?.goal; return l && to && !l.goal && apart(l.at, to) > 1 ? [l.name] : []; });
    const lines = told.flatMap((t): Line[] => {
      const show = () => this.#c.eye.land(t.at);
      // Who walks into sight overnight was not on the page before: that is news of the same kind.
      const came = t.what === 'roamed' && !this.#map.pieces.some(p => p.id === t.who) ? t.who : null;
      if (t.what === 'sighted' || came) { const p = piece(came ?? t.whom); return p ? [{ text: say('map.sighted', { what: p.bodies ? `${p.bodies} ${p.name}` : p.name }), show }] : []; }
      if (t.what === 'used' && this.#seesFrom(t)) { const n = seenTiles(map).filter(x => !groundAt(this.#map, x.at)).length; return [{ text: n ? say('map.climbed', { n }) : say('map.climbedNone'), show: null }]; }
      if (t.what === 'used') return Object.entries(t.numbers).map(([good, n]) => ({ text: say('map.gathered', { n, name: names(good) }), show: null }));
      // Whoever is gone stands in the old map only.
      const wild = this.#map.pieces.find(p => p.id === t.who), what = wild ? `${wild.bodies} ${wild.name}` : '';
      if (wild && (t.what === 'gone' || t.what === 'roamed')) return [{ text: say(t.what === 'gone' ? 'map.gone' : 'map.roamed', { what }), show }];
      return t.what === 'barred' || t.what === 'longer' ? [{ text: say(t.what === 'barred' ? 'map.barred' : 'map.longer', { name: name(t.who) }), show }] : [];
    });
    return [...lines, ...[...new Set(stopped)].map(n => ({ text: say('map.stopped', { name: n }), show: null }))];
  }
  #learn(map: MapView): void { for (const g of [...map.goods, ...map.pieces.flatMap(p => p.uses.flatMap(u => u.gives))]) this.#names.set(g.id, g.name); }
}
