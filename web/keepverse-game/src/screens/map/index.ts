import { between, blot, hoursOfLand, isRemembered, landIds, landOf, puff, star } from '#art';
import { boardCss, Field, noMarks, PITCH, Pointing } from '#board';
import { defineScreen, ease, h, type Say } from '#kit';
import { hexKey, sameHex, type Arrival, type Hex, type LandPiece, type LegionView, type MapReport, type MapView, type WayPreview } from '#port';
import { place, Stage, Vfx } from '#stage';
import { Card, type Deed } from './card.ts';
import { ageAt, apart, groundAt, idle, indexOf, seenTiles } from './chart.ts';
import { CAMP, Company } from './company.ts';
import { Eye } from './eye.ts';
import { Hud } from './hud.ts';
import { Labels } from './labels.ts';
import css from './map.css?inline';
import { Sheet, extentOf } from './sheet.ts';
import { Slip, type Words } from './slip.ts';
import { Telling, type Line } from './telling.ts';
import { Trail } from './trail.ts';

const SKIP = 40;
type Answer<T> = { value: T; why: null } | { value: null; why: string };
const reason = (e: unknown): string => (e instanceof Error ? e.message : String(e));
/** The news that was shown last: it is told once, however often the player comes back to this page. */
let heard = '';
/** How the last fight went, in two lines. */
function outcome({ news, hero, day }: MapView, say: Say): Line[] {
  const key = JSON.stringify([hero.save, day, hero.xp, news]);
  if (!news || key === heard) return [];
  heard = key;
  const parts = news.parts.map(g => say('map.gives', { n: g.have, name: g.name })).join(', ');
  return [[say(news.won ? 'compendium.won' : 'compendium.lost'), say('drop.xp', { n: news.xp }), ...(news.levelled ? [say('drop.newLevel', { n: hero.level })] : [])].join('. '), ...(parts ? [say('map.won', { what: parts })] : [])].map(text => ({ text, show: null }));
}

/** The land the player walks over, drawn on a page folded out of the book. */
export const mount = defineScreen(boardCss + css, async ({ root, client, emit, theme, settings, say, sound, signal, onLeave }) => {
  const cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading')));
  const scene = h('div', { class: 'scene', tabindex: '0', role: 'application', 'aria-label': say('map.field') });
  root.append(scene, cover);
  let map = await client.read('map');
  if (signal.aborted) return;

  const stage = new Stage(scene, settings, { ...place(map.legions[0]?.at ?? map.camp), near: 0.8, pitch: PITCH });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const ruler = h('i', { style: 'position:absolute;height:var(--rem)' });
  root.append(ruler);
  // The list lies over the left of the page, so the eye looks a little beside what it looks at.
  const room = () => { const rem = ruler.getBoundingClientRect().height; return { left: (rem * 15.5) / Math.max(1, root.clientWidth), right: 0.99, top: 0.02, bottom: 0.92 }; };

  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), sheet = stage.add(new Sheet(stage, map, say('map.unseen')));
  const field = stage.add(new Field(stage, theme, vfx, { ids: landIds, of: landOf, plates: false, rests: isRemembered }));
  const trail = stage.add(new Trail()), route = stage.add(new Trail()), company = stage.add(new Company(stage, theme, vfx));
  const eye = stage.add(new Eye(stage, extentOf(map), room));
  const labels = stage.add(new Labels(root, stage, company.spots, say, id => choose(id), id => focus(id))), slip = stage.add(new Slip(root, stage));
  onLeave(() => clearTimeout(resting));
  const hud = new Hud(root, map, say, {
    find: id => find(id), creep: (legion, creeps) => void order(() => client.send('land.creep', { legion, creeps })), halt: legion => void order(() => client.send('land.halt', { legion })),
    end: () => void endDay(), camp: () => toCamp(), rise: by => rise(by), whole: () => { eye.whole(); rise(0); }, skip: () => skip(), open: page => open(page),
  });
  const card = new Card(root, hud.column, say, () => pin(null), deed => act(deed)), telling = new Telling({ root, stage, field, sheet, company, eye, hud, vfx, sound, say }, map);

  // ---- what the player is at
  let stuck: { at: Hex; title: string; why: string } | null = null;
  let busy = true, left = false, chosen: string | null = null, mine = map.legions[0]?.id ?? '', asked = 0, resting = 0;
  const us = (): LegionView | null => map.legions.find(l => l.id === mine) ?? map.legions[0] ?? null;
  const pieceAt = (at: Hex | null): LandPiece | null => (at && [...map.pieces].sort((a, b) => a.kind.localeCompare(b.kind)).reverse().find(p => sameHex(p.at, at))) || null;
  const pieceOf = (id: string | null): LandPiece | null => map.pieces.find(p => p.id === id) ?? null;

  // ---- what the port says to a wish; asked once for each, until something changes
  const answers = new Map<string, Promise<Answer<unknown>>>();
  const ask = <T>(key: string, question: () => Promise<T>): Promise<Answer<T>> => {
    let a = answers.get(key);
    if (!a) answers.set(key, (a = question().then(value => ({ value, why: null }), (e: unknown) => ({ value: null, why: reason(e) }))));
    return a as Promise<Answer<T>>;
  };
  const wayTo = (to: Hex): Promise<Answer<WayPreview>> => ask(`go ${mine} ${hexKey(to)}`, () => client.preview('land.go', { legion: mine, to }));
  const mayMeet = (whom: string): Promise<Answer<unknown>> => ask(`meet ${mine} ${whom}`, () => client.preview('land.meet', { legion: mine, whom }));

  // ---- light: a day is spent as effort is
  const lit = (k: number, night = 0) => { const light = between(between(hoursOfLand.morning, hoursOfLand.evening, k), hoursOfLand.night, night); stage.mood(light); sheet.desk.candle = light.candle; };
  const spent = (m: MapView) => { const l = m.legions.find(l => l.id === mine) ?? m.legions[0]; return l ? 1 - l.effort.now / Math.max(1, l.effort.max) : 0; };
  let shade = spent(map);
  const evening = async (to: number) => { const from = shade; shade = to; if (Math.abs(to - from) > 0.01) await stage.clock.tween(500, k => lit(from + (to - from) * k)); };

  // ---- pointing
  const title = (at: Hex): string => { const p = pieceAt(at), ground = groundAt(map, at); return p?.name ?? (sameHex(at, map.camp) ? say('map.camp') : ground ? map.words[ground]?.name ?? '' : say('map.unseen')); };
  const ageText = (at: Hex): string => { const age = ageAt(map, at); return age < 0 ? '' : age === 0 ? say('map.inSight') : age === 1 ? say('map.groundDay') : say('map.seen', { n: age }); };
  /** A way up to a wild legion is worth walking only if they can still attack at its end. */
  const then = (p: LandPiece | null, way: WayPreview | null): Words['then'] => { if (p?.kind !== 'wild' || !way) return null; const can = way.left >= map.costs.fight; return { text: say(can ? 'map.enough' : 'map.short', { left: way.left, n: map.costs.fight }), can }; };
  const words = (at: Hex, a: Answer<WayPreview>): Words => {
    const p = pieceAt(at), way = a.value, nights = way?.nights.length ?? 0, blank = ageAt(map, at) < 0;
    const facts: Words['facts'] = way ? [['effort', say('map.effort', { n: way.effort })], nights ? ['night', nights === 1 ? say('map.nightsOne') : say('map.nights', { n: nights })] : ['day', say('map.today')]] : [];
    const press = eye.high ? 'map.pressLook' : p ? (p.kind === 'wild' ? (way ? 'map.pressUp' : 'map.pressOpen') : 'map.pressOpen') : way ? 'map.press' : null;
    return { title: title(at), facts, then: then(p, way), age: p ? null : blank ? (way ? say('map.guess') : null) : ageText(at), why: p && a.why && apart(us()!.at, at) <= 1 ? null : a.why, press: press && say(press) };
  };

  const refresh = () => {
    const at = busy ? null : hand.cursor, l = us(), own = at && map.legions.find(x => sameHex(x.at, at)), aimed = pieceAt(at), turn = ++asked;
    const goal = !at && chosen ? pieceOf(chosen)?.at ?? null : own ? null : at;
    clearTimeout(resting);
    field.mark({ ...noMarks, cursor: at, active: l?.at ?? null });
    company.warm(aimed ? [aimed.id] : own ? [own.id] : []);
    labels.point(aimed?.id ?? own?.id ?? (at && sameHex(at, map.camp) ? CAMP : null));
    scene.classList.toggle('can', !!at && !eye.high); scene.classList.toggle('cannot', false);
    void tellCard(aimed ?? pieceOf(chosen), turn);
    if (!at) slip.say(stuck?.at ?? null, stuck && { title: stuck.title, facts: [], age: null, then: null, why: stuck.why, press: null }, stuck ? company.tallOf(mine) : 0);
    if (!goal || !l) { if (at) slip.say(null, null); trail.show({ q: 0, r: 0 }, null); void standing(turn); return; }
    // A pointer on its way to somewhere else asks nothing.
    resting = window.setTimeout(() => void wayTo(goal).then(a => {
      if (turn !== asked) return;
      if (at) slip.say(at, words(at, a), aimed ? company.tallOf(aimed.id) : sameHex(at, map.camp) ? company.tallOf(CAMP) : 0);
      scene.classList.toggle('cannot', !a.value && !eye.high);
      route.show(l.at, null); trail.show(l.at, a.value, company.size); labels.nights(a.value);
    }), answers.has(`go ${mine} ${hexKey(goal)}`) ? 0 : 50);
  };
  /** With nothing else pointed at, the way a legion is on already. */
  const standing = async (turn: number) => {
    const l = us(), a = l?.goal && !busy ? await wayTo(l.goal) : null;
    if (turn !== asked) return;
    route.show(l?.at ?? { q: 0, r: 0 }, a?.value ?? null, company.size); labels.nights(a?.value ?? null);
  };

  // ---- the card, and what can be done
  const deedsFor = (p: LandPiece, way: Answer<WayPreview>, may: Answer<unknown> | null): Deed[] => {
    const l = us()!, beside = apart(l.at, p.at) <= 1, there = way.value, nights = there?.nights.length ?? 0;
    const walk: Deed = { name: say(p.kind === 'wild' ? 'map.goUp' : 'map.goThere'), key: 'G', gives: [], means: then(p, there)?.text ?? null, call: !beside, why: way.why, cost: there ? `${there.effort}${nights ? `, ${say(nights === 1 ? 'map.nightShort' : 'map.nightsShort', { n: nights })}` : ''}` : null, run: () => void go(p.at) };
    if (p.kind === 'wild') return [...(beside ? [] : [walk]), { name: say('map.attack'), key: 'A', cost: String(map.costs.fight), gives: [], means: null, call: beside, why: may?.why ?? null, run: () => void meet(p) }];
    // The port says nothing beforehand about a use, so the two plain reasons are read from the page.
    return [...(beside ? [] : [walk]), ...p.uses.map((u, i): Deed => ({ name: say(u.sees ? 'map.climb' : 'map.gather'), key: i ? '' : 'U', cost: String(u.effort), gives: u.gives, means: u.sees ? say('map.sees', { n: u.sees }) : null, call: beside, why: !beside ? say('map.far') : u.effort > l.effort.now ? say('map.tired') : null, run: () => void order(() => client.send('land.use', { legion: mine, thing: p.id, with: u.with })) }))];
  };
  let deeds: readonly Deed[] = [];
  const tellCard = async (p: LandPiece | null, turn: number) => {
    if (!p || !us()) { deeds = []; card.show(map, null, false, []); return; }
    const [way, meet] = await Promise.all([wayTo(p.at), p.kind === 'wild' ? mayMeet(p.id) : null]);
    if (turn !== asked) return;
    deeds = deedsFor(p, way, meet); card.show(map, p, p.id === chosen, deeds, eye.carded(p.at));
  };
  const act = (deed: Deed | undefined) => {
    if (busy || !deed) return;
    if (deed.why) { sound.play('denied'); card.refuse(deeds.indexOf(deed)); } else deed.run();
  };
  const actBy = (key: string) => act(deeds.find(d => d.key === key));
  const pin = (id: string | null) => { chosen = id; refresh(); if (!id) scene.focus({ preventScroll: true }); };

  // ---- orders
  const pace = () => { stage.clock.rate = busy && skipping ? SKIP : 1; hud.playing(busy); root.classList.toggle('playing', busy); };
  let skipping = false;
  const skip = () => { if (busy && !left) { skipping = true; pace(); } };
  /** Gives an order and shows what came of it. A refusal is said where it was pressed. */
  const order = async (send: () => Promise<MapReport>, at: Hex | null = null, show = (r: MapReport): Promise<Line[]> => telling.play(r, at)): Promise<void> => {
    if (busy) return;
    busy = true; stuck = null; hand.cursor = null; sound.play('select'); hud.tell([]); refresh(); pace();
    try {
      const report = await send();
      if (signal.aborted) return;
      answers.clear();
      const [lines] = await Promise.all([show(report), evening(spent(report.map))]);
      map = report.map;
      // Whoever found the way barred says so where they stand.
      const held = report.told.findLast(t => t.what === 'longer' || t.what === 'barred');
      if (held) { const l = map.legions.find(l => l.id === held.who); stuck = { at: l?.at ?? held.at, title: l?.name ?? '', why: say(held.what === 'longer' ? 'map.longerWhy' : 'map.barredWhy', { n: held.numbers.effort ?? 0 }) }; }
      hud.tell(lines);
    } catch (e) {
      sound.play('denied');
      if (at) slip.say(at, { title: title(at), facts: [], age: null, then: null, why: reason(e), press: null }); else hud.tell([{ text: reason(e), show: null }]);
    } finally { if (!signal.aborted) { busy = false; skipping = false; pace(); } }
    if (signal.aborted) return;
    settle();
  };
  const go = (to: Hex) => order(() => client.send('land.go', { legion: mine, to }), to);

  const endDay = () => order(() => client.send('land.end', {}), null, async report => {
    // First the evening, with everybody where they stood; what the night changed is seen in the morning.
    const night = new Set(['roamed', 'gone']), dusk = report.told.filter(t => t.day === map.day && !night.has(t.what)), dawn = report.told.filter(t => !dusk.includes(t)), met = new Map(dusk.filter(t => t.what === 'sighted').map(t => [t.whom, t.at]));
    const pieces = [...map.pieces, ...report.map.pieces.flatMap(p => (met.has(p.id) && !map.pieces.some(o => o.id === p.id) ? [{ ...p, at: met.get(p.id)! }] : []))], lines = await telling.play({ told: dusk, map: { ...report.map, day: map.day, pieces } });
    if (!stage.clock.calm) {
      const from = shade;
      sound.play('fall');
      await stage.clock.tween(620, k => lit(from + (1 - from) * k, k), ease.out);
      hud.show(report.map); labels.show(report.map);
      await stage.clock.wait(240);
      sound.play('wake');
      await stage.clock.tween(620, k => lit(1 - k, 1 - k), ease.inOut);
      shade = 0;
    }
    return [...lines, ...await telling.play({ told: dawn, map: report.map })];
  });

  /** To another page of the book. */
  const away = async (send: () => Promise<Arrival>): Promise<void> => {
    if (busy || left) return;
    busy = true; left = true; sound.play('select'); refresh(); pace();
    try { emit({ type: 'go', place: (await send()).place }); }
    catch (e) { left = busy = false; pace(); sound.play('denied'); hud.tell([{ text: reason(e), show: null }]); refresh(); }
  };
  const meet = (p: LandPiece) => away(() => client.send('land.meet', { legion: mine, whom: p.id }));
  const open = (place: 'hero' | 'tree' | 'compendium') => void away(async () => ({ place }));
  const toCamp = () => {
    if (us()?.atCamp) { void away(() => client.send('land.leave', undefined)); return; }
    eye.land(map.camp);
    scene.focus({ preventScroll: true });
    hand.keyed(); hand.aim(map.camp);
  };

  // ---- finding
  const rise = (by: number) => { eye.rise(by); refresh(); };
  // Whoever stands on the page grows as the eye rises, so that they are still somebody from the very top.
  let grown = 0;
  stage.add({ update: dt => {
    const want = eye.smaller ** 0.72, size = grown && !stage.clock.calm ? grown + (want - grown) * (1 - Math.exp(-dt * 9)) : want;
    if (Math.abs(size - grown) < 0.002) return;
    grown = company.size = size; labels.rise(eye.height, size); hud.height(eye.height > 0.98);
  } });
  const find = (id: string) => { mine = id; eye.land(us()!.at); scene.focus({ preventScroll: true }); refresh(); };
  /** By its label: a legion is found, a piece is taken in hand. */
  const choose = (id: string) => { if (id === CAMP) { toCamp(); return; } if (map.legions.some(l => l.id === id)) { find(id); return; } pin(id); };
  const focus = (id: string) => { const at = pieceOf(id)?.at ?? map.legions.find(l => l.id === id)?.at ?? (id === CAMP ? map.camp : null); if (at && !busy) { eye.reveal(at); hand.keyed(); hand.aim(at); } };

  const press = (at: Hex) => {
    const p = pieceAt(at);
    if (eye.high) { eye.land(at); chosen = p?.id ?? null; refresh(); return; }
    if (map.legions.some(l => sameHex(l.at, at)) && !p) { if (us()?.atCamp && sameHex(at, map.camp)) toCamp(); return; }
    chosen = p?.id ?? null;
    // Whoever stands beside something is asked what to do; else the press is the way there.
    if (p && apart(us()!.at, p.at) <= 1) { refresh(); return; }
    void go(at);
  };
  const hand = new Pointing(stage, scene, {
    has: at => indexOf(map, at) >= 0, from: () => us()?.at ?? map.camp, free: () => !busy, press, later: () => skip(),
    who: (x, y) => { const id = labels.at(x, y) ?? company.at(x, y); return pieceOf(id)?.at ?? (id === CAMP ? map.camp : map.legions.find(l => l.id === id)?.at ?? null); },
    over: at => { if (at) sound.play('hover'); refresh(); }, moved: (x, y) => card.clear(x, y),
    pull: (dx, dy) => eye.pull(dx, dy), pinch: (by, x, y) => eye.pinch(by, x, y),
  }, signal);
  scene.addEventListener('wheel', e => { e.preventDefault(); eye.riseAt(Math.max(-0.16, Math.min(0.16, e.deltaY * (e.deltaMode ? 0.03 : 0.0011))), e.clientX, e.clientY); refresh(); }, { signal, passive: false });

  const keys: Record<string, () => void> = {
    '+': () => rise(-0.16), '=': () => rise(-0.16), '-': () => rise(0.16), PageUp: () => rise(0.16), PageDown: () => rise(-0.16), w: () => { eye.whole(); refresh(); },
    e: () => void endDay(), c: () => toCamp(), l: () => find(mine), n: () => { const list = idle(map); if (list.length) find(list[(list.findIndex(l => l.id === mine) + 1) % list.length]!.id); },
    s: () => { const l = us(); if (l) void order(() => client.send('land.creep', { legion: l.id, creeps: !l.creeps })); }, h: () => { if (us()?.goal) void order(() => client.send('land.halt', { legion: mine })); },
    1: () => open('hero'), 2: () => open('tree'), 3: () => open('compendium'), g: () => actBy('G'), a: () => actBy('A'), u: () => actBy('U'), Escape: () => { hand.cursor = null; pin(null); },
  };
  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (busy) { if (e.key === ' ' || e.key === 'Escape') { skip(); e.preventDefault(); } return; }
    const run = keys[e.key] ?? keys[e.key.toLowerCase()];
    if (run) run(); else if (!hand.key(e.key, e.target === scene)) return;
    else if (hand.cursor) eye.reveal(hand.cursor);
    e.preventDefault();
  }, { signal });

  // A press on bare paper leaves nobody with the keys: then the land has them.
  root.addEventListener('click', () => { if (!(root.getRootNode() as ShadowRoot).activeElement) scene.focus({ preventScroll: true }); }, { signal });

  /** The land is at rest: what the edges of the page say is true again. */
  const settle = () => {
    hud.show(map); labels.show(map);
    if (chosen && !pieceOf(chosen)) chosen = null;
    refresh();
  };

  // ---- the page opens
  const tiles = seenTiles(map);
  lit(shade); hud.show(map); labels.show(map); sheet.show(map);
  await Promise.all([vfx.load(), field.lay(tiles)]);
  if (signal.aborted) return;
  telling.lie(map);
  eye.look(us()?.at ?? map.camp);
  const opening = company.show(map);
  stage.start();
  cover.classList.add('open'); setTimeout(() => cover.remove(), 900);
  root.classList.add('ready');
  sound.play('unfold');
  void Promise.all([opening, field.open(us()?.at ?? map.camp)]).then(async () => {
    if (signal.aborted) return;
    busy = false; pace(); settle(); hud.tell(outcome(map, say));
    scene.focus({ preventScroll: true });
  }).catch(error => { console.error(error); emit({ type: 'failed', why: reason(error) }); });
});
export default mount;
