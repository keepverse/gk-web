import { between, blot, hoursOfLand, isRemembered, landIds, landOf, puff, star } from '#art';
import { bandCss, wake } from '#band';
import { boardCss, Field, noMarks, PITCH, Pointing } from '#board';
import { defineScreen, ease, h, type Say } from '#kit';
import { hexKey, sameHex, type Arrival, type Hex, type LandPiece, type LandLegion, type MapReport, type MapView, type Told, type WayPreview } from '#port';
import { lastRites, peopleCss } from '#people';
import { place, Stage, Vfx } from '#stage';
import { ambush } from './ambush.ts';
import { Card } from './card.ts';
import { ageAt, apart, around, deedsOn, groundAt, groundId, hexOfGround, idle, indexOf, knownOf, noticing, rowsBefore, seenTiles, unnoticed, whereIs } from './chart.ts';
import { CAMP, Company } from './company.ts';
import { Eye } from './eye.ts';
import { Tinder } from './fire.ts';
import { Hud, type Way } from './hud.ts';
import { Labels } from './labels.ts';
import css from './map.css?inline';
import { enough, offers, type Answer, type Deed } from './offers.ts';
import { Prints } from './prints.ts';
import { Ring } from './ring.ts';
import { Sheet, extentOf } from './sheet.ts';
import { Pin, Slip, type View, type Words } from './slip.ts';
import { groundAge, list, ofHex, ofPiece, signsOn, whoIs } from './subject.ts';
import { Telling, type Line } from './telling.ts';
import { walksOf } from './tracks.ts';
import { Trail } from './trail.ts';

const SKIP = 40;
const reason = (e: unknown): string => (e instanceof Error ? e.message : String(e));
/** The news that was shown last: it is told once, however often the player comes back to this page. */
let heard = '';
/** How the last fight went, and what people told this morning. */
function arrival({ news, hero, day, heard: rumours }: MapView, say: Say): Line[] {
  const key = JSON.stringify([hero.save, day, hero.xp, news, rumours]);
  if (key === heard) return [];
  heard = key;
  const parts = news?.parts.map(g => say('map.gives', { n: g.have, name: g.name })).join(', '), when = (n: number) => say(n > 1 ? 'map.daysAgo' : n ? 'map.dayAgo' : 'map.daysNone', { n });
  return [
    ...(news ? [[say(news.won ? 'compendium.won' : 'compendium.lost'), say('drop.xp', { n: news.xp }), ...(news.levelled ? [say('drop.newLevel', { n: hero.level })] : [])].join('. ')] : []), ...(parts ? [say('map.won', { what: parts })] : []),
    ...rumours.map(r => say(r.who ? 'map.heardFortune' : 'map.heardRule', { name: r.name, who: r.who ?? '', thing: r.thing ?? '', where: r.place, when: when(r.ago) })),
  ].map(text => ({ text, show: null }));
}

/** The land the player walks over, drawn on a page folded out of the book. */
export const mount = defineScreen(boardCss + peopleCss + bandCss + css, async ({ root, client, emit, theme, settings, say, sound, signal, onLeave }) => {
  const cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading')));
  const scene = h('div', { class: 'scene', tabindex: '0', role: 'application', 'aria-label': say('map.field') });
  root.append(scene, cover);
  // Somebody may have died on the way here: that is told before the land is.
  const before = await lastRites(client);
  if (signal.aborted) return;
  if (before) { emit({ type: 'go', place: before }); return; }
  let map = await client.read('map');
  /** Food, water and freshness, as the band's own page tells them; `dawned` is the day they were read on. */
  const readStores = () => client.read('burden').then(b => b.stores, () => null);
  let stores = await readStores(), dawned = map.day;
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
  const prints = stage.add(new Prints()), ring = stage.add(new Ring(at => indexOf(map, at) >= 0)), tinder = stage.add(new Tinder()), trail = stage.add(new Trail()), route = stage.add(new Trail()), company = stage.add(new Company(stage, theme, vfx));
  const eye = stage.add(new Eye(stage, extentOf(map), room));
  const labels = stage.add(new Labels(root, stage, company.spots, say, id => choose(id), id => focus(id))), slip = stage.add(new Slip(root, stage)), goal = stage.add(new Pin(root, stage, () => walk(), () => labels.about(mine)));
  onLeave(() => clearTimeout(resting));
  const hud = new Hud(root, map, say, {
    find: id => find(id), creep: (legion, creeps) => void order(() => client.send('land.creep', { legion, creeps })), halt: legion => void order(() => client.send('land.halt', { legion })),
    end: () => void endDay(), camp: () => toCamp(), rise: by => rise(by), whole: () => { eye.whole(); rise(0); }, skip: () => skip(), open: page => open(page), again: id => again(id),
    tonightTakes: () => client.preview('land.end', null, 'burden').then(b => b?.stores ?? null, () => null),
  });
  const card = new Card(root, hud.column, say, signal, { close: () => pin(null), press: deed => act(deed), aim: deed => foretell(deed) }), telling = new Telling({ root, stage, field, sheet, prints, company, labels, eye, hud, vfx, sound, say }, map);

  // ---- what the player is at
  /** Who stopped on the way: where to, and what the way round would cost, if that is why. */
  const held = new Map<string, { to: Hex; round: number | null }>();
  /** What is chosen though nobody can stand there: they walk up to it. */
  let steep: string | null = null;
  let stuck: { at: Hex; title: string; why: string } | null = null;
  let busy = true, left = false, chosen: string | null = null, mine = map.legions[0]?.id ?? '', asked = 0, resting = 0;
  const us = (): LandLegion | null => map.legions.find(l => l.id === mine) ?? map.legions[0] ?? null;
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
  /** To where nobody can stand but something can be done, the way ends beside it. */
  const upTo = async (at: Hex): Promise<{ answer: Answer<WayPreview>; to: Hex }> => {
    const answer = await wayTo(at);
    if (answer.value || pieceAt(at) || !deedsOn(map, at).length || apart(us()!.at, at) <= 1) return { answer, to: at };
    const near = (await Promise.all(around(map, at).filter(h => groundAt(map, h)).map(async to => ({ answer: await wayTo(to), to })))).filter(w => w.answer.value).sort((a, b) => a.answer.value!.effort - b.answer.value!.effort);
    return near[0] ?? { answer, to: at };
  };

  // ---- light: a day is spent as effort is
  const lit = (k: number, night = 0) => { const light = between(between(hoursOfLand.morning, hoursOfLand.evening, k), hoursOfLand.night, night); stage.mood(light); sheet.desk.candle = light.candle; };
  const spent = (m: MapView) => { const l = m.legions.find(l => l.id === mine) ?? m.legions[0]; return l ? 1 - l.effort.now / Math.max(1, l.effort.max) : 0; };
  let shade = spent(map);
  const evening = async (to: number) => { const from = shade; shade = to; if (Math.abs(to - from) > 0.01) await stage.clock.tween(500, k => lit(from + (to - from) * k)); };

  // ---- pointing
  /** What a press on a hex takes in hand. */
  const idAt = (at: Hex): string => pieceAt(at)?.id ?? groundId(at);
  const pinned = (): Hex | null => pieceOf(chosen)?.at ?? hexOfGround(chosen);
  const beside = (at: Hex): boolean => { const l = us(); return !!l && apart(l.at, at) <= 1; };
  /** Ground that has a card of its own: beside them, where something can be done, and farther off where nobody can stand for it. What
   *  somebody left there, or what is foretold, is told of once it is chosen. */
  const carded = (id: string | null): boolean => { const at = hexOfGround(id); return !!at && (deedsOn(map, at).length > 0 && (beside(at) || id === steep) || id === chosen && signsOn(map, at, say).length > 0); };
  const clear = () => labels.keepOff([...hud.edges(), ...card.edges]);
  /** What a slip about somebody keeps off: them, and then the edges, the player's own people, the goal and the way. */
  const view = (id: string | null, way: readonly Hex[] = []): View => ({ about: () => (id ? labels.about(id) : []), others: () => [...labels.edges, ...noticing(map, us()!, way).flatMap(n => (n.who.id === id ? [] : labels.about(n.who.id))), ...labels.words(id), ...(id === mine ? [] : labels.about(mine)), ...goal.box(), ...way.map(h => { const p = stage.project(place(h)); return { x: p.x, y: p.y - 18, w: 46, h: 36 }; })] });
  const title = (at: Hex): string => { const p = pieceAt(at), ground = groundAt(map, at); return p?.name ?? map.omens.find(o => sameHex(o.at, at))?.name ?? (sameHex(at, map.camp) ? say('map.camp') : ground ? map.words[ground]?.name ?? '' : say('map.unseen')); };
  const words = (at: Hex, { answer: { value: way, why }, to }: Awaited<ReturnType<typeof upTo>>): Words => {
    const p = pieceAt(at), us = map.legions.find(l => l.id === mine)!, nights = way?.nights.length ?? 0, blank = ageAt(map, at) < 0, by = beside(at), can = p ? [] : deedsOn(map, at), up = to !== at;
    const facts: Words['facts'] = way ? [['effort', say('map.effort', { n: way.effort })], nights ? ['night', nights === 1 ? say('map.nightsOne') : say('map.nights', { n: nights })] : ['day', say('map.today')]] : [];
    const open = chosen === idAt(at), press = eye.high ? 'map.pressLook' : way && !(p && by) ? (open ? 'map.pressAgain' : p || can.length ? 'map.pressOpen' : 'map.press') : p || can.length ? 'map.pressOpen' : null;
    // What they could do there is said before they walk up to it.
    const able = can.filter(d => d.can).map(d => d.name).join(', '), then = p?.kind === 'wild' && way ? enough(map, way, say) : !by && can.length && (up || !way) ? { text: able ? say('map.could', { what: able }) : say('map.couldNone'), can: !!able } : null;
    const met = noticing(map, us, way?.path ?? []).filter(n => n.who !== p).map(n => whoIs(n.who));
    // The card of whoever stands there tells of the rest.
    const signs: Words['signs'] = [...(p || open ? [] : signsOn(map, at, say)), ...(met.length ? [['sight', say('map.noticeWay', { what: list(met, say('map.and')) })] as const] : [])];
    return { title: title(at), facts, signs, then, age: p ? null : blank ? (way ? say('map.guess') : null) : groundAge(map, at, say), why: by && (p || can.length) ? null : why, press: press && say(press) };
  };

  const refresh = () => {
    const at = busy ? null : hand.cursor, l = us(), own = at && map.legions.find(x => sameHex(x.at, at)), aimed = pieceAt(at), turn = ++asked, pin = busy ? null : pinned(), to = at && !own ? at : pin;
    clearTimeout(resting);
    foretell(null);
    company.warm(aimed ? [aimed.id] : own ? [own.id] : []);
    labels.point(aimed?.id ?? own?.id ?? (at && sameHex(at, map.camp) ? CAMP : pieceOf(chosen)?.id ?? (at ? groundId(at) : chosen)));
    clear();
    scene.classList.toggle('can', !!at && !eye.high); scene.classList.toggle('cannot', false);
    // What is chosen keeps its card; else whatever is pointed at is told of. While something is shown, no card is in its way.
    void tellCard(busy ? null : pieceOf(chosen) || carded(chosen) ? chosen : aimed ? aimed.id : at && carded(groundId(at)) ? groundId(at) : null, turn);
    if (!at) slip.say(stuck?.at ?? null, stuck && { title: stuck.title, facts: [], age: null, signs: [], then: null, why: stuck.why, press: null }, view(mine));
    else if (own) slip.say(at, aimed || carded(groundId(at)) ? { title: title(at), facts: [], age: null, signs: [], then: null, why: null, press: say('map.pressOpen') } : null, view(own.id));
    if (!pin || !l) goal.show(null);
    if (!to || !l) { trail.show({ q: 0, r: 0 }, null); heed(null); void standing(turn); return; }
    // A pointer on its way to somewhere else asks nothing.
    resting = window.setTimeout(() => void Promise.all([upTo(to), pin && pin !== to ? upTo(pin) : null]).then(([a, p]) => {
      if (turn !== asked) return;
      const way = a.answer.value, set = pin && !(pieceAt(pin) && beside(pin)) && (p ?? a).answer.value;
      // An open card says all there is to say about what stands beside them.
      if (at && !own) slip.say(at, chosen === idAt(at) && beside(at) && !set ? null : words(at, a), view(aimed?.id ?? (sameHex(at, map.camp) ? CAMP : groundId(at)), way?.path));
      scene.classList.toggle('cannot', !way && !eye.high && !aimed && !(at && carded(groundId(at))));
      goal.show(set && !eye.high ? pin : null, say('map.go'), set ? costOf(set) : '');
      route.show(l.at, null); trail.show(l.at, way, company.size); labels.nights(way); heed(way);
    }), answers.has(`go ${mine} ${hexKey(to)}`) ? 0 : 50);
  };
  /** How near one may come before somebody notices: shown for a herd in hand, and for those a way that is being chosen comes too near. */
  const heed = (way: WayPreview | null) => {
    const l = us(), held = busy ? null : pieceAt(hand.cursor) ?? pieceOf(chosen), herd = held?.kind === 'wild' ? held : null, met = l ? noticing(map, l, way?.path ?? []) : [], first = way?.path.find(h => met.some(n => sameHex(n.at, h))) ?? null;
    ring.show([...new Set([...(l && herd && knownOf(herd) !== 'told' && unnoticed(l, herd) ? [herd] : []), ...met.map(n => n.who)])].map(p => p.at), l?.noticedAt ?? 0, first);
    labels.lives(herd);
  };
  const costOf = (way: WayPreview): string => { const n = way.nights.length; return n ? `${way.effort}, ${say(n === 1 ? 'map.nightShort' : 'map.nightsShort', { n })}` : String(way.effort); };
  /** With nothing else pointed at, the way a legion is on already. */
  const standing = async (turn: number) => {
    const l = us(), a = l?.goal && !busy ? await wayTo(l.goal) : null;
    if (turn !== asked) return;
    route.show(l?.at ?? { q: 0, r: 0 }, a?.value ?? null, company.size); labels.nights(a?.value ?? null);
  };
  /** The marks on the page: where the cursor is, what may burn tonight, and what a deed that is pointed at would make of it all. */
  const foretell = (deed: Deed | null) => {
    // With no deed pointed at, an open card shows what its most dangerous one may set on fire: keys and touch point at none.
    const at = busy ? null : hand.cursor ?? pinned(), risk = deed ?? card.deeds.filter(d => !d.why).reduce<Deed | null>((m, d) => ((d.after?.threatened.length ?? 0) > (m?.after?.threatened.length ?? 0) ? d : m), null);
    field.mark({ ...noMarks, cursor: at, active: us()?.at ?? null, grounds: deed?.after?.changes ?? [] });
    tinder.show(busy ? [] : map.threatened, busy ? [] : risk?.after?.threatened ?? []);
    if (deed?.after) sound.play('hover');
  };

  // ---- the card, and what can be done
  const tellCard = async (id: string | null, turn: number) => {
    const p = pieceOf(id), at = hexOfGround(id), l = us(), subject = l && (p ? ofPiece(p, map, l, say) : at && ofHex(map, at, say));
    if (!subject || !l) { card.show(null, false, []); return; }
    const deeds = await offers(subject, p, {
      map, us: l, say, way: upTo, go: to => void go(to), meet: whom => void away(() => client.send('land.meet', { legion: mine, whom })),
      use: (thing, use) => void order(() => client.send('land.use', { legion: mine, thing, with: use })), act: (deed, to) => void order(() => client.send('land.do', { legion: mine, deed, to })),
      mayWelcome: (whom, bodies) => ask(`welcome ${mine} ${whom} ${bodies ?? ''}`, () => client.preview('land.welcome', { legion: mine, whom, ...(bodies ? { bodies } : {}) })), welcome: (whom, bodies) => { const name = pieceOf(whom)?.name ?? ''; void order(() => client.send('land.welcome', { legion: mine, whom, bodies }), null, async r => [{ text: say('map.joined', { n: bodies, name }), show: null }, ...await telling.play(r)]); },
      mayMeet: whom => ask(`meet ${mine} ${whom}`, () => client.preview('land.meet', { legion: mine, whom })),
      foresee: (deed, to) => ask(`do ${mine} ${deed} ${hexKey(to)}`, () => client.preview('land.do', { legion: mine, deed, to })),
      foreseeUse: (thing, use) => ask(`use ${mine} ${thing} ${use}`, () => client.preview('land.use', { legion: mine, thing, with: use })),
    });
    if (turn !== asked) return;
    card.show(subject, id === chosen, deeds, eye.carded(subject.at), hud.right);
    clear(); foretell(null);
  };
  const act = (deed: Deed) => {
    if (busy) return;
    if (deed.why) { sound.play('denied'); card.refuse(deed); } else deed.run();
  };
  const pin = (id: string | null) => { chosen = id; refresh(); if (!id) scene.focus({ preventScroll: true }); };

  // ---- orders
  const pace = () => { stage.clock.rate = busy && skipping ? SKIP : 1; hud.playing(busy); root.classList.toggle('playing', busy); if (!left && !(root.getRootNode() as ShadowRoot).activeElement) scene.focus({ preventScroll: true }); };
  let skipping = false;
  const skip = () => { if (busy && !left) { skipping = true; pace(); } };
  /** Gives an order and shows what came of it. A refusal is said where it was pressed. */
  const order = async (send: () => Promise<MapReport>, at: Hex | null = null, show = (r: MapReport): Promise<Line[]> => telling.play(r)): Promise<void> => {
    if (busy) return;
    busy = true; stuck = null; hand.cursor = null; labels.forget(); sound.play('select'); hud.tell([]); refresh(); pace();
    try {
      const report = await send();
      if (signal.aborted) return;
      answers.clear();
      const [lines] = await Promise.all([show(report), evening(spent(report.map))]), foe = report.told.find(t => t.what === 'attacked' || t.what === 'cornered'), who = foe && [...report.map.pieces, ...map.pieces].find(p => p.id === foe.who);
      if (signal.aborted) return;
      if (report.place !== 'map') {
        left = true;
        hud.playing(false);
        sound.play('denied');
        if (foe && who) await ambush(root, foe, who, report.map.legions.find(l => l.id === foe.whom)?.name ?? '', say);
        emit({ type: 'go', place: report.place });
        return;
      }
      // A night on the march can be the last one of somebody who is hurt.
      const next = report.map.day === map.day ? null : await lastRites(client);
      if (signal.aborted) return;
      if (next) { left = true; hud.playing(false); emit({ type: 'go', place: next }); return; }
      const goals = new Map(map.legions.map(l => [l.id, l.goal]));
      map = report.map;
      if (at) held.delete(mine);
      for (const t of report.told) {
        const l = map.legions.find(l => l.id === t.who), to = t.what === 'stopped' ? t.at : t.what === 'longer' ? at ?? goals.get(t.who) : null;
        if (to) held.set(t.who, { to, round: t.what === 'longer' ? t.numbers.effort ?? 0 : null });
        // Whoever found the way barred says so where they stand.
        if (t.what === 'longer' || t.what === 'barred') stuck = { at: l?.at ?? t.at, title: l?.name ?? '', why: say(t.what === 'longer' ? 'map.longerWhy' : 'map.barredWhy', { n: t.numbers.effort ?? 0 }) };
      }
      for (const l of map.legions) { const h = held.get(l.id); if (h && (l.goal || sameHex(h.to, l.at))) held.delete(l.id); }
      hud.tell(lines);
    } catch (e) {
      sound.play('denied');
      if (at) slip.say(at, { title: title(at), facts: [], age: null, signs: [], then: null, why: reason(e), press: null }); else hud.tell([{ text: reason(e), show: null }]);
    } finally { if (!signal.aborted && !left) { busy = false; skipping = false; pace(); } }
    if (!signal.aborted && !left) settle();
  };
  const go = (to: Hex) => order(() => client.send('land.go', { legion: mine, to }), to);
  const again = (id: string) => {
    const to = held.get(id)?.to ?? map.legions.find(l => l.id === id)?.goal;
    if (!to) return;
    mine = id;
    void ways().then(w => (w.get(id)?.now ? go(to) : onward()));
  };
  /** Sends them where the pin is. */
  const walk = () => { const at = pinned(); if (at && !busy) void upTo(at).then(({ answer, to }) => { if (answer.value) void go(to); else sound.play('denied'); }); };
  /** Where everybody is on the way to, for the list beside the page. */
  const ways = async (): Promise<Map<string, Way>> => {
    const out = new Map<string, Way>();
    for (const l of map.legions) {
      const h = held.get(l.id), to = l.goal ?? h?.to;
      if (!to) continue;
      const at = whereIs(map, to), a = await ask(`go ${l.id} ${hexKey(to)}`, () => client.preview('land.go', { legion: l.id, to }));
      // Who cannot make one more step today goes on by night, whatever one presses.
      out.set(l.id, { to: at === 'camp' ? say('map.camp') : at && (at.near ? say('map.nearTo', { where: at.name }) : at.name), round: h?.round ?? null, now: !!a.value && !(a.value.nights[0] && sameHex(a.value.nights[0], l.at)) });
    }
    return out;
  };

  /** What happens while nobody walks. */
  const nightly = new Set(['roamed', 'gone', 'foretold', 'came', 'averted', 'found', 'heard', 'held', 'shook', 'broke', 'eaten']);
  /** What is nothing to stop for: it can be seen without being told. */
  const quiet = new Set(['moved', 'roamed', 'changed', 'tracks']);
  let lately: readonly Told[] = [];
  /** Day after day, until they are there or something happens. */
  const onward = async () => { for (let n = 0; n < 12 && us()?.goal && !busy && !left && !signal.aborted; n++) { lately = []; await endDay(); if (!lately.length || lately.some(t => !quiet.has(t.what))) return; } };
  const endDay = () => order(() => client.send('land.end', {}), null, async report => {
    lately = report.told;
    // Somebody who forces a fight in the evening leaves no night to tell of.
    if (report.place !== 'map') return telling.play(report);
    // First the evening, with everybody where they stood; what the night changed is seen in the morning.
    const byNight = (t: Told) => nightly.has(t.what) || (t.what === 'changed' && !t.whom), dusk = report.told.filter(t => t.day === map.day && !byNight(t)), dawn = report.told.filter(t => !dusk.includes(t)), met = new Map(dusk.filter(t => t.what === 'sighted').map(t => [t.whom, t.at]));
    const pieces = [...map.pieces, ...report.map.pieces.flatMap(p => (met.has(p.id) && !map.pieces.some(o => o.id === p.id) ? [{ ...p, at: met.get(p.id)! }] : []))], lines = await telling.play({ told: dusk, place: 'map', map: { ...report.map, day: map.day, pieces, omens: map.omens, tracks: map.tracks, rows: rowsBefore(report.map, map) } });
    if (!stage.clock.calm) {
      const from = shade;
      sound.play('fall');
      await stage.clock.tween(620, k => lit(from + (1 - from) * k, k), ease.out);
      labels.show(report.map);
      await telling.night(dawn, report.map);
      await stage.clock.wait(240);
      sound.play('wake');
      await stage.clock.tween(620, k => lit(1 - k, 1 - k), ease.inOut);
      shade = 0;
    }
    return [...lines, ...await telling.play({ told: dawn, place: 'map', map: report.map })];
  });

  /** To another page of the book. */
  const away = async (send: () => Promise<Arrival>): Promise<void> => {
    if (busy || left) return;
    busy = true; left = true; sound.play('select'); refresh(); pace();
    try { emit({ type: 'go', place: (await send()).place }); }
    catch (e) { left = busy = false; pace(); sound.play('denied'); hud.tell([{ text: reason(e), show: null }]); refresh(); }
  };
  const open = (place: 'hero' | 'tree' | 'compendium' | 'quests') => void away(async () => ({ place }));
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
    grown = prints.size = company.size = size; labels.rise(eye.height, size); hud.height(eye.height > 0.98);
  } });
  const find = (id: string) => { mine = id; eye.land(us()!.at); scene.focus({ preventScroll: true }); refresh(); };
  /** By its label: a legion is found, a piece is taken in hand. */
  const choose = (id: string) => { if (id === CAMP) { toCamp(); return; } if (map.legions.some(l => l.id === id)) { find(id); return; } pin(id); };
  /** Where something stands that has a figure or a label. */
  const whereOf = (id: string | null): Hex | null => pieceOf(id)?.at ?? hexOfGround(id) ?? (id === CAMP ? map.camp : map.legions.find(l => l.id === id)?.at ?? null);
  const focus = (id: string) => { const at = whereOf(id); if (at && !busy) { eye.reveal(at); hand.keyed(); hand.aim(at); } };

  const press = (at: Hex) => {
    const p = pieceAt(at);
    const id = p?.id ?? groundId(at), again = id === chosen;
    if (eye.high) { eye.land(at); pin(id); return; }
    if (!p && sameHex(at, map.camp) && us()?.atCamp && map.legions.some(l => sameHex(l.at, at))) { toCamp(); return; }
    // The first press only chooses: nothing is spent before the second one on the same hex.
    if (again) { if (!(p && beside(at))) walk(); return; }
    pin(id);
    if (!eye.sees(at)) eye.look(at);
    sound.play('select');
    void upTo(at).then(({ answer, to }) => { if (chosen !== id) return; steep = to !== at ? id : null; if (!answer.value && !p && !carded(id)) { sound.play('denied'); chosen = null; } refresh(); });
  };
  const hand = new Pointing(stage, scene, {
    has: at => indexOf(map, at) >= 0, from: () => us()?.at ?? map.camp, free: () => !busy, press, later: () => skip(),
    // The player's own people never stand in the way of what lies behind them: only their label means them.
    who: (x, y) => { const said = labels.at(x, y), seen = said ?? company.at(x, y), id = said || !map.legions.some(l => l.id === seen) ? seen : null; return whereOf(id); },
    over: at => { if (at) sound.play('hover'); refresh(); }, moved: (x, y) => card.clear(x, y),
    safe: true, pull: (dx, dy) => eye.pull(dx, dy), pinch: (by, x, y) => eye.pinch(by, x, y),
  }, signal);
  scene.addEventListener('wheel', e => { e.preventDefault(); eye.riseAt(Math.max(-0.16, Math.min(0.16, e.deltaY * (e.deltaMode ? 0.03 : 0.0011))), e.clientX, e.clientY); refresh(); }, { signal, passive: false });

  const keys: Record<string, () => void> = {
    '+': () => rise(-0.16), '=': () => rise(-0.16), '-': () => rise(0.16), PageUp: () => rise(0.16), PageDown: () => rise(-0.16), w: () => { eye.whole(); refresh(); },
    e: () => void endDay(), c: () => toCamp(), l: () => find(mine), n: () => { const list = idle(map); if (list.length) find(list[(list.findIndex(l => l.id === mine) + 1) % list.length]!.id); },
    s: () => { const l = us(); if (l) void order(() => client.send('land.creep', { legion: l.id, creeps: !l.creeps })); }, h: () => { if (us()?.goal) void order(() => client.send('land.halt', { legion: mine })); },
    p: () => open('hero'), t: () => open('tree'), b: () => open('compendium'), q: () => open('quests'), o: () => again(mine), g: () => walk(), Escape: () => { hand.cursor = null; pin(null); },
  };
  /** Enter goes where the pin is, unless the arrow keys have gone on to another hex. */
  let steering = false;
  scene.addEventListener('pointermove', () => { steering = false; }, { signal });
  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (busy) { if (!left && (e.key === ' ' || e.key === 'Escape')) { skip(); e.preventDefault(); } return; }
    const run = keys[e.key] ?? keys[e.key.toLowerCase()];
    if (e.key.length === 1 && card.key(e.key.toUpperCase())) { /* A deed of the card took it. */ }
    else if (e.key === 'Enter' && e.target === scene && !steering && pinned()) walk();
    else if (run) run(); else if (!hand.key(e.key, e.target === scene)) return;
    else if (hand.cursor) { steering = true; eye.reveal(hand.cursor); }
    e.preventDefault();
  }, { signal });

  // A press on bare paper leaves nobody with the keys: then the land has them.
  root.addEventListener('click', () => { if (!(root.getRootNode() as ShadowRoot).activeElement) scene.focus({ preventScroll: true }); }, { signal });

  /** The land is at rest: what the edges of the page say is true again. */
  const settle = () => {
    labels.show(map);
    // What they stand beside now stays in hand, with its card; what is still far off does not.
    const at = pinned();
    if (!at || !beside(at) || !(pieceOf(chosen) || deedsOn(map, at).length)) chosen = null;
    steep = null;
    const now = map;
    void readStores().then(next => {
      if (map !== now || signal.aborted || !next) return;
      const was = map.day > dawned ? stores : null;
      stores = next; dawned = map.day; hud.stores(next, was); clear();
    });
    void ways().then(w => { if (map !== now || signal.aborted) return; hud.show(map, w); clear(); });
    refresh();
  };

  // ---- the page opens
  const tiles = seenTiles(map);
  lit(shade); hud.show(map, new Map()); if (stores) hud.stores(stores, wake(map.hero.save)); labels.show(map); sheet.show(map); prints.show(walksOf(map.tracks));
  await Promise.all([vfx.load(), field.lay(tiles)]);
  if (signal.aborted) return;
  telling.lie(map);
  // High enough to see what is near, and where creatures may be.
  eye.circle(us()?.at ?? map.camp, 5.5);
  const opening = company.show(map);
  stage.start();
  cover.classList.add('open'); setTimeout(() => cover.remove(), 900);
  root.classList.add('ready');
  sound.play('unfold');
  void Promise.all([opening, field.open(us()?.at ?? map.camp)]).then(async () => {
    if (signal.aborted) return;
    busy = false; pace(); settle(); hud.tell(arrival(map, say));
    scene.focus({ preventScroll: true });
  }).catch(error => { console.error(error); emit({ type: 'failed', why: reason(error) }); });
});
export default mount;
