import { goodPicture, landOf } from '#art';
import type { Field } from '#board';
import { h, type Say, type Synth } from '#kit';
import { hexKey, type Hex, type MapReport, type MapView, type Told } from '#port';
import type { Stage, Vfx } from '#stage';
import { place } from '#stage';
import { apart, groundAt, groundId, hexOf, partOf, printOf, seenTiles } from './chart.ts';
import type { Company } from './company.ts';
import type { Eye } from './eye.ts';
import type { Hud } from './hud.ts';
import type { Labels } from './labels.ts';
import type { Prints } from './prints.ts';
import type { Sheet } from './sheet.ts';
import { url, whoIs } from './subject.ts';
import { walksOf } from './tracks.ts';

export interface Parts { root: HTMLElement; stage: Stage; field: Field; sheet: Sheet; prints: Prints; company: Company; labels: Labels; eye: Eye; hud: Hud; vfx: Vfx; sound: Synth; say: Say }
/** Milliseconds: one step of a walk, and how long the wave from a lookout takes to reach the next ring of hexes. */
const STEP = 210, RING = 120;
const EMBER = 'ground.ember', ASH = 'ground.ash';
export interface Line { text: string; show: (() => void) | null; /** It is told before everything else. */ first?: boolean }
/** What changes the plans of the day. */
const weighty = ['willing', 'foretold', 'came', 'averted', 'found', 'shook'];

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

  async play(report: MapReport): Promise<Line[]> {
    const { stage, company, eye, sound, vfx } = this.#c, { told, map } = report, calm = stage.clock.calm;
    const fresh = seenTiles(map).filter(t => !this.#printed.has(hexKey(t.at))), walked = told.filter(t => t.what === 'moved').map(t => t.at);
    // How far they must have seen on this walk, for every hex that is new to have been found on it.
    const reach = Math.max(0, ...fresh.map(f => Math.min(Infinity, ...walked.map(w => apart(w, f.at)))).filter(Number.isFinite));
    const fromAbove = told.some(t => t.what === 'used' && this.#seesFrom(t)), made = told.filter(t => t.what === 'changed' && t.whom);
    if (!calm) for (const t of told) {
      if (t.what === 'moved') {
        if (!eye.high) eye.to(place(t.at));
        void this.#found(map, t.at, reach);
        sound.play('step');
        await company.step(t.who, t.at, STEP);
        vfx.dust(place(t.at, 0.15), 3, 0.6);
      } else if (t === made[0]) await this.#make(made, map);
      else if (t.what === 'changed') continue;
      else if (t.what === 'sighted') { if (!fromAbove) await this.#sight(t, map); }
      else if (fromAbove) await this.#climb(t, this.#seesFrom(t), report);
      else if (t.what === 'used' && !made.length) { void company.bow(t.who); await stage.clock.wait(180); await this.#fly(t); }
      else if (t.what === 'roamed') await this.#roam(t);
      else if (t.what === 'gone') await this.#gone(t);
      else if (['watched', 'willing', 'fled', 'attacked', 'cornered'].includes(t.what)) await this.#answer(t, map);
      else if (['foretold', 'came', 'averted', 'found'].includes(t.what)) await this.#befall(t, map);
      else if (['barred', 'longer', 'stopped'].includes(t.what)) { sound.play('denied'); await company.bow(t.who); }
    }
    else {
      for (const t of told) if (t.what === 'used' && this.#seesFrom(t)) eye.circle(t.at, this.#seesFrom(t));
      if (walked.length) eye.reveal(walked.at(-1)!);
      for (const t of told) if ((t.what === 'sighted' && !fromAbove) || ['gone', 'attacked', 'cornered'].includes(t.what)) eye.reveal(t.at);
    }
    for (const t of told) if (t.what === 'gone') this.#c.labels.empty(t.at, this.#goneText(t));
    const lines = this.#lines(told, map);
    await this.settle(map);
    return lines;
  }

  /** The page as the port tells it. */
  async settle(map: MapView): Promise<void> {
    this.#map = map;
    this.#learn(map);
    this.#c.sheet.show(map);
    this.#c.prints.show(walksOf(map.tracks));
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

  /** A deed: the one who leads strikes, and the ground is another. What a thing sets off runs outwards from it. */
  async #make(made: readonly Told[], map: MapView): Promise<void> {
    const { stage, company, eye, sound, vfx } = this.#c, [first] = made, from = this.#map.pieces.find(p => p.id === first!.whom)?.at ?? first!.at, grounds = made.map(t => groundAt(map, t.at)), fire = grounds.includes(EMBER);
    if (made.length > 1) eye.circle(from, Math.max(4, ...made.map(t => apart(t.at, from))));
    await company.strike(first!.who);
    sound.play(fire ? 'Fire' : grounds.includes('ground.ice') ? 'Frost' : groundAt(this.#map, first!.at) === 'ground.stone' ? 'stone' : 'tear');
    stage.kick(0.2, -0.6, 0.5);
    const thing = made.length > 1 ? company.show(map, first!.whom!) : null;
    await Promise.all([thing, ...made.map(async t => {
      const ground = groundAt(map, t.at);
      await stage.clock.wait(apart(t.at, from) * 170);
      if (ground === EMBER) vfx.sparks(place(t.at, 0.5), '#ff9a3c', 16, 1.2); else vfx.scraps(place(t.at, 0.5), [landOf(groundAt(this.#map, t.at) ?? '').chip, landOf(ground ?? '').chip], 12, 0.9);
      if (ground) await this.#print(t.at, ground);
    })]);
    await stage.clock.wait(stage.clock.lasting(fire || made.length > 1 ? 700 : 260));
  }

  /** What the night does to the land, seen from above in the dark: first the fire goes on, hex by hex, then it burns down, ice
   *  gives way and something grows again. */
  async night(told: readonly Told[], map: MapView): Promise<void> {
    const { stage, eye, sound, vfx } = this.#c, { clock } = stage, to = (t: Told) => groundAt(map, t.at);
    const changes = told.filter(t => t.what === 'changed' && !t.whom), fires = [...this.#printed].filter(([, g]) => g === EMBER).map(([key]) => { const [q, r] = key.split(',').map(Number); return { q: q!, r: r! }; });
    if (!changes.length) return;
    const middle = { q: Math.round(changes.reduce((n, t) => n + t.at.q, 0) / changes.length), r: Math.round(changes.reduce((n, t) => n + t.at.r, 0) / changes.length) };
    const back = eye.high ? null : eye.frame(middle, Math.max(2.6, ...changes.map(t => apart(t.at, middle))) + 0.9);
    await clock.wait(420);
    const far = (t: Told) => Math.min(9, ...fires.map(f => apart(f, t.at))), caught = changes.filter(t => to(t) === EMBER).sort((a, b) => far(a) - far(b)), rest = changes.filter(t => !caught.includes(t));
    if (caught.length) {
      sound.play('Fire');
      await Promise.all(caught.map(async (t, i) => { await clock.wait(i * Math.min(190, 1300 / caught.length)); vfx.sparks(place(t.at, 0.6), '#ffb04a', 18, 1.3); await this.#print(t.at, EMBER); }));
      await clock.wait(clock.lasting(650));
    }
    if (rest.length) {
      sound.play(rest.some(t => to(t) === 'ground.water') ? 'Frost' : 'rustle');
      await Promise.all(rest.map(async (t, i) => { await clock.wait(i * Math.min(120, 900 / rest.length)); vfx.dust(place(t.at, 0.2), 4, 0.8); const ground = printOf(map, t.at); if (ground) await this.#print(t.at, ground); }));
      await clock.wait(clock.lasting(480));
    }
    back?.();
  }

  /** From the top of a tree the land comes up in a wave, ring after ring, with whoever stands on it.
   *  All of it was seen today, so it keeps its colours until night. */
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
  }

  /** The eye goes to a place where something happens, stays as long as it takes to see it, and comes back. */
  async #visit(at: Hex, legion: string | null, show: () => Promise<void> | void, linger = 950): Promise<void> {
    const { stage, company, eye } = this.#c, { clock } = stage;
    if (!eye.high) eye.to(place(at));
    await show();
    await clock.wait(clock.lasting(linger));
    company.warm([]);
    const home = company.spots.get(legion ?? this.#map.legions[0]?.id ?? '');
    if (home && !eye.high) eye.to(home);
    await clock.wait(260);
  }
  /** Somebody new. They are shown where they were seen first: they may have run since. */
  async #sight(t: Told, map: MapView): Promise<void> {
    const { company, sound } = this.#c, { whom } = t, tile = printOf(map, t.at);
    if (!whom) return;
    if (tile) void this.#print(t.at, tile);
    sound.play('turn');
    await this.#visit(t.at, t.who, async () => { await company.show({ ...map, pieces: map.pieces.map(p => (p.id === whom ? { ...p, at: t.at } : p)) }, whom); company.warm([whom]); });
  }

  #goneText(t: Told): string { const p = this.#map.pieces.find(p => p.id === t.who); return this.#c.say('map.gone', { what: p ? `${t.numbers.bodies ?? p.bodies} ${p.name}` : '' }); }
  /** Somebody was believed to be here and is not. */
  async #gone(t: Told): Promise<void> {
    const { company, labels, stage, sound, vfx } = this.#c;
    await this.#visit(t.at, null, async () => { await stage.clock.wait(260); sound.play('fall'); await company.vanish(t.who); vfx.dust(place(t.at, 0.2), 8, 1); labels.empty(t.at, this.#goneText(t)); });
  }

  /** What wild creatures do when somebody has come near. */
  async #answer(t: Told, map: MapView): Promise<void> {
    const { stage, company, eye, sound, vfx } = this.#c, { clock } = stage;
    if (!company.spots.has(t.who)) await company.show({ ...map, pieces: map.pieces.map(p => (p.id === t.who ? { ...p, at: t.at } : p)) }, t.who);
    company.warm([t.who]);
    sound.play(t.what === 'willing' ? 'select' : 'turn');
    if (t.what === 'fled') {
      const to = hexOf(t.numbers.to!, map.wide);
      vfx.dust(place(t.at, 0.2), 8, 1);
      await company.step(t.who, to, Math.min(1500, 200 + apart(t.at, to) * 150));
    } else if (t.what === 'attacked' || t.what === 'cornered') {
      if (!eye.high) eye.to(place(t.at));
      await clock.wait(320);
      await company.strike(t.who);
      stage.kick(0.2, -0.6, 0.5);
    }
    await clock.wait(clock.lasting(500));
    company.warm([]);
  }

  /** What the land does, or what somebody on it has come by. */
  async #befall(t: Told, map: MapView): Promise<void> {
    const { company, labels, stage, sound, vfx } = this.#c, sign = groundId(t.at), ground = printOf(map, t.at);
    await this.#visit(t.at, null, async () => {
      if (t.what === 'foretold') { sound.play('fall'); await company.show(map, sign); labels.show(map); return; }
      if (t.what === 'found') { sound.play('turn'); await company.show(map, t.whom!); company.warm([t.who, t.whom!]); vfx.sparks(place(t.at, 0.8), '#ffe08a', 16, 1); return; }
      const fire = t.what === 'came' && groundAt(map, t.at) === EMBER;
      sound.play(t.what === 'averted' ? 'tear' : fire ? 'Fire' : 'rustle');
      await company.vanish(sign);
      if (t.what === 'averted') { vfx.scraps(place(t.at, 0.9), ['#2a2440', '#8a5f45'], 14, 0.9); await stage.clock.wait(160); return; }
      if (fire) vfx.sparks(place(t.at, 0.6), '#ffb04a', 22, 1.3); else vfx.dust(place(t.at, 0.2), 6, 0.9);
      await Promise.all([ground && this.#print(t.at, ground), company.show(map, t.who)]);
    }, 1100);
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
  #lines(told: readonly Told[], map: MapView): Line[] {
    const say = this.#c.say, piece = (id: string | null) => map.pieces.find(p => p.id === id), name = (id: string) => map.legions.find(l => l.id === id)?.name ?? '';
    const names = (good: string) => map.goods.find(g => g.id === good)?.name ?? this.#names.get(good) ?? '';
    const sightedText = (id: string | null) => { const p = piece(id); return p ? say('map.sighted', { what: whoIs(p) }) : ''; };
    const nameOf = (ground: string | null) => (ground && map.words[ground]?.name) ?? '', made = told.filter(t => t.what === 'changed' && t.whom), night = told.filter(t => t.what === 'changed' && !t.whom);
    const lines = told.flatMap((t): Line[] => {
      const show = () => this.#c.eye.land(t.at);
      const other = this.#befallen(t, map);
      if (other) return [{ text: other, show, first: weighty.includes(t.what) }];
      // Who walks into sight overnight was not on the page before: that is news of the same kind.
      const came = t.what === 'roamed' && !this.#map.pieces.some(p => p.id === t.who) ? t.who : null;
      if (t.what === 'sighted' || came) { const text = sightedText(came ?? t.whom); return text ? [{ text, show }] : []; }
      if (t.what === 'used' && this.#seesFrom(t)) { const n = seenTiles(map).filter(x => !groundAt(this.#map, x.at)).length; return [{ text: n ? say('map.climbed', { n }) : say('map.climbedNone'), show: null }]; }
      if (t === made[0]) return [{ text: made.length > 1 ? say('map.madeMany', { n: made.length, was: nameOf(groundAt(this.#map, t.at)), now: nameOf(groundAt(map, t.at)) }) : say('map.made', { was: nameOf(groundAt(this.#map, t.at)), now: nameOf(groundAt(map, t.at)) }), show }];
      // What the night did to the ground is told once for each ground there is now.
      if (night.includes(t)) { const to = groundAt(map, t.at), same = night.filter(x => groundAt(map, x.at) === to); return same[0] === t ? [{ text: say(same.length > 1 ? (to === EMBER ? 'map.nightFire' : to === ASH ? 'map.nightAsh' : 'map.madeMany') : to === EMBER ? 'map.nightFireOne' : to === ASH ? 'map.nightAshOne' : 'map.made', { n: same.length, was: nameOf(groundAt(this.#map, t.at)), now: nameOf(to) }), show }] : []; }
      if (t.what === 'stopped') { const p = piece(t.whom); return [{ text: say('map.stoppedFor', { name: name(t.who), what: p ? whoIs(p) : '' }), show: null }]; }
      if (t.what === 'used') return Object.entries(t.numbers).map(([good, n]) => ({ text: say('map.gathered', { n, name: names(good) }), show: null }));
      // Whoever is gone stands in the old map only.
      const wild = this.#map.pieces.find(p => p.id === t.who), what = wild ? whoIs(wild) : '';
      if (t.what === 'gone') return [{ text: this.#goneText(t), show }];
      if (wild && t.what === 'roamed') return [{ text: say('map.roamed', { what }), show }];
      return t.what === 'barred' || t.what === 'longer' ? [{ text: say(t.what === 'barred' ? 'map.barred' : 'map.longer', { name: name(t.who) }), show }] : [];
    });
    // Whom they stopped for is said already in the line that they stopped.
    const before = new Set(told.filter(t => t.what === 'stopped').map(t => t.whom));
    return lines.filter((l, i) => lines.findIndex(o => o.text === l.text) === i && !(before.size && told.some(t => t.what === 'sighted' && before.has(t.whom) && l.text === sightedText(t.whom))));
  }
  /** What creatures and the land did, in one line; null for anything else. */
  #befallen(t: Told, map: MapView): string | null {
    const { say } = this.#c, find = (id: string | null) => map.pieces.find(p => p.id === id) ?? this.#map.pieces.find(p => p.id === id), who = find(t.who), what = who ? whoIs(who) : '';
    const omen = [...map.omens, ...this.#map.omens].find(o => o.rule === t.whom), name = omen?.name ?? what;
    switch (t.what) {
      case 'watched': return say('map.toldWatched', { what });
      case 'willing': return say('map.toldWilling', { what });
      case 'fled': return say('map.toldFled', { what });
      case 'held': return say('map.toldHeld', { what });
      case 'shook': { const where = partOf(map, t.at); return say(where ? 'map.toldShookAt' : 'map.toldShook', { what, where: where ?? '' }); }
      case 'broke': return what && say('map.toldBroke', { what });
      case 'eaten': return say('map.toldEaten', { n: t.numbers.bodies ?? 0, what: who?.name ?? '' });
      case 'foretold': return say('map.toldForetold', { what: name, when: say(t.numbers.days === 1 ? 'map.omenOne' : 'map.omenDays', { n: t.numbers.days ?? 0 }) });
      case 'came': return name && say('map.toldCame', { what: name });
      case 'averted': return say('map.toldAverted', { what: name });
      case 'found': return say('map.toldFound', { who: who?.name ?? '', thing: find(t.whom)?.name ?? '', name: [who?.fortune?.name, who?.fortune?.trait].filter(Boolean).join(', ') });
      case 'heard': { const where = partOf(map, t.at); return say(where ? 'map.toldHeard' : 'map.toldHeardOf', { what, where: where ?? '' }); }
      default: return null;
    }
  }
  #learn(map: MapView): void { for (const g of [...map.goods, ...map.pieces.flatMap(p => p.uses.flatMap(u => u.gives))]) this.#names.set(g.id, g.name); }
}
