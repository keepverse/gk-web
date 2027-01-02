import { blot, iconOf, peddlerFace, puff, star } from '#art';
import { ailing, bandCss, carrying, comes, counted, following, looksOf, promised, sent, storesStrip, things, told, waited, wants } from '#band';
import { defineScreen, h, rim, sheet, svg } from '#kit';
import { legionTabs, peopleCss, stepper } from '#people';
import { Refused, type BackView, type BurdenView, type CarriedView, type Commands, type LevelView, type Place, type WareView } from '#port';
import { fit, seen, Stage, Vfx } from '#stage';
import css from './burden.css?inline';
import { everything, March, PITCH } from './march.ts';

type Order = { do: 'band.move'; give: Commands['band.move']['give'] } | { do: 'band.auto'; give: null };
type Chosen = { on: 'good' | 'back'; id: string } | null;
/** A load on its way from one place to another. Until it is put down the line only shows what would be. */
interface Hand { what: string; name: string; gear: boolean; from: string; most: number; n: number; drag: boolean }
const GROUND = 'ground';
const again = (node: Element, name: string) => { node.classList.remove(name); void (node as HTMLElement).offsetWidth; node.classList.add(name); };

/** Who carries what, and what it costs them. What is moved by hand shows what it does before it is let go. */
export const mount = defineScreen(`${peopleCss}\n${bandCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' });
  root.append(scene, h('div', { class: 'cover' }, h('h2', null, say('common.loading'))));
  const [first, camp] = await Promise.all([client.read('burden'), client.read('camp')]);
  if (signal.aborted) return;
  let view: BurdenView = first, would: BurdenView | null = null, chosen: Chosen = null, before: Chosen = null, hand: Hand | null = null, busy = false, asked = 0, over: string | null = null;
  /** So many of those in hand find room where they are held; null when all of them do. */
  let some: number | null = null;
  const known = new Map<string, Promise<BurdenView | string>>(), gear = [...first.gear.map(g => g.item!), ...first.ground.flatMap(g => g.item ?? [])], looks = looksOf(gear), wares = () => [...view.goods, ...view.gear], ware = (id: string): WareView | undefined => wares().find(w => w.id === id), back = (id: string): BackView | undefined => view.line.find(b => b.id === id);
  const places = [...first.line.map(b => b.id), GROUND], one = (b: BackView) => b.named || b.bodies === 1;
  const on = (place: string, what: string): number => (place === GROUND ? view.ground.filter(g => g.id === what).reduce((n, g) => n + g.n, 0) : back(place)?.pack.find(p => p.id === what)?.n ?? 0);

  // ---- orders
  const ask = (o: Order): Promise<BurdenView | string> => {
    const key = JSON.stringify(o);
    let answer = known.get(key);
    if (!answer) known.set(key, (answer = (o.do === 'band.move' ? client.preview(o.do, o.give) : client.preview(o.do, o.give))
      // What the rules refuse stays refused; an answer that was lost may be asked for again.
      .catch((e: unknown) => { if (!(e instanceof Refused)) known.delete(key); return e instanceof Error ? e.message : String(e); })));
    return answer;
  };
  const moving = (to: string, n = hand?.n ?? 0): Order | null => (hand && hand.from !== to ? { do: 'band.move', give: hand.gear ? { item: hand.what, from: hand.from, to } : { good: hand.what, n, from: hand.from, to } } : null);
  /** As many of what is in hand as find room there. The rules say whether, not how many, so they are asked by halves. */
  const fitting = async (to: string): Promise<{ n: number; answer: BurdenView | string; why: string | null }> => {
    const held = hand!, whole = await ask(moving(to)!);
    if (typeof whole !== 'string' || held.gear || to === GROUND) return { n: held.n, answer: whole, why: typeof whole === 'string' ? whole : null };
    let low = 0, high = held.n, best: BurdenView | null = null;
    while (high - low > 1 && hand === held && known.has(JSON.stringify(moving(to)))) { const n = (low + high) >> 1, a = await ask(moving(to, n)!); if (typeof a === 'string') high = n; else { low = n; best = a; } }
    return { n: low, answer: best ?? whole, why: whole };
  };
  /** Shows what an order would do, or puts everything back. `to` is where what is in hand would go. */
  const consider = (o: Order | null, to: string | null = null) => {
    over = to;
    const turn = ++asked;
    if (!o) { some = null; if (would) { would = null; march.show(view); } said(null); drawLine(); drawGhost(); return; }
    void (to ? fitting(to) : ask(o).then(answer => ({ n: 0, answer, why: typeof answer === 'string' ? answer : null }))).then(({ n, answer, why }) => {
      if (turn !== asked || signal.aborted || busy) return;
      would = typeof answer === 'string' ? null : answer; some = to && would && why ? n : null;
      said(why, to); march.show(would ?? view); drawLine(); drawGhost();
    });
  };
  /** Said for a while, whatever the pointer asks meanwhile. What is in hand stays there, so that something else can be tried with it. */
  const refused = (why: string, to: string | null) => { if (hand) hand.drag = false; would = null; march.show(view); sound.play('denied'); draw(); said(why, to); firm = performance.now() + 3200; setTimeout(() => { if (!over) said(null); }, 3250); };
  const give = async (o: Order, to: string | null = null): Promise<void> => {
    if (busy) return;
    busy = true; asked++; over = null; some = null; firm = 0; said(null);
    const { now, why } = await sent(o.do === 'band.move' ? client.send(o.do, o.give) : client.send(o.do, o.give), () => client.read('burden'), view);
    if (signal.aborted) return;
    known.clear(); view = now; would = null; busy = false;
    if (why) {
      // It may have gone there after all, and only the answer was lost.
      if (hand && on(hand.from, hand.what) < hand.most) { hand = null; chosen = before; }
      refused(why, to); return;
    }
    if (hand) { hand = null; chosen = before; }
    const { weight, freed } = march.show(view, true);
    if (weight) sound.play('load', Math.min(1.3, 0.45 + weight / 40)); else sound.play('rustle');
    if (freed) sound.play('unfold');
    draw();
  };

  // ---- the hand
  const take = (from: string, what: string, drag: boolean) => {
    const most = on(from, what), name = ware(what)?.name ?? view.ground.find(g => g.id === what)?.name ?? '';
    if (!most) return;
    const held = hand;
    hand = { what, name, gear: !!ware(what)?.item || !!view.ground.find(g => g.id === what)?.gear, from, most, n: hand?.what === what && hand.from === from ? hand.n : most, drag };
    // While something is in hand the page is about it, and afterwards about what it was about before.
    if (!held) before = chosen;
    chosen = { on: 'good', id: what }; many.of(most, hand.n); sound.play('lift'); consider(null); draw();
  };
  const letGo = () => { if (!hand) return; hand = null; chosen = before; consider(null); draw(); };
  const putDown = async (to: string) => { if (!moving(to)) { sound.play('rustle'); letGo(); return; } const { n, answer } = await fitting(to); if (!hand || busy) return; if (typeof answer === 'string') refused(answer, to); else void give(moving(to, n)!, to); };
  const choose = (c: Chosen) => { chosen = c && chosen?.on === c.on && chosen.id === c.id ? null : c; sound.play(chosen ? 'select' : 'hover'); draw(); };
  /** A press on somebody, or on the ground: it puts down what is in hand, or opens the pack. The first touch only shows. */
  const press = (to: string, touch: boolean) => {
    if (busy) return;
    if (!hand) { if (to !== GROUND) choose({ on: 'back', id: to }); return; }
    const o = moving(to);
    if (touch && o && over !== to) { consider(o, to); return; }
    void putDown(to);
  };

  // ---- the page
  const leave = (place: Place) => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  const main = h('main', { class: `band${settings.textScale > 1.12 ? ' large' : ''}` }), field = h('div', { class: 'field', role: 'group', 'aria-label': say('legion.burden') });
  const head = h('header', { class: 'head' }, h('button', { type: 'button', class: 'round-act', 'aria-label': say(camp.hero.place === 'map' ? 'common.backLand' : 'common.back'), onclick: () => leave(camp.hero.place) }, svg(iconOf('mark.left'))), h('h1', null, say('legion.title')), legionTabs('burden', say, leave));
  const last = h('section', { class: 'last', 'aria-label': say('people.lastFight') }), peddler = h('button', { type: 'button', class: 'peddler', onclick: () => leave('market') }), shelf = h('section', { class: 'shelf' }), says = h('section', { class: 'says', 'aria-live': 'polite' }), dock = h('div', { class: 'dock' }, h('i', { class: 'under', style: `clip-path:${rim(251, 'torn')}` }), h('i', { style: `clip-path:${rim(252)}` }), shelf, says);
  const note = h('p', { class: 'note', role: 'alert' }), ghost = h('div', { class: 'ghost', 'aria-hidden': 'true' }), side = h('div', { class: 'above' }, last, peddler);
  main.append(head, side, field, dock, note, ghost); root.append(main);
  /** A refusal is said over the one it is about. */
  let firm = 0;
  const said = (no: string | null, at: string | null = null) => {
    if (!no && performance.now() < firm) return;
    note.textContent = no ?? ''; note.classList.toggle('on', !!no);
    const spot = no ? spots.find(s => s.id === at)?.root.getBoundingClientRect() : undefined, b = root.getBoundingClientRect(), half = note.offsetWidth / 2 + 8;
    note.style.left = `${spot ? Math.max(half, Math.min(b.width - half, spot.left + spot.width / 2 - b.left)) : b.width / 2}px`; note.style.top = `${spot ? spot.top - b.top : b.height * 0.5}px`;
  };
  const many = stepper(say, signal, n => { if (hand) { hand.n = n; consider(over ? moving(over) : null, over); drawGhost(); } });

  const frame = () => {
    const wide = Math.max(1, root.clientWidth), high = Math.max(1, root.clientHeight), strip = head.offsetHeight * (first.line.some(b => b.level.takes.length && ailing(b.pools).length) ? 1.05 : 0.55), plate = Math.max(...spots.map(s => s.plate.offsetHeight), 40), two = march.spots.behind.size > 0, clear = two ? head.offsetTop + head.offsetHeight * 0.2 : side.offsetTop + side.offsetHeight * 0.72;
    const all = everything(march.spots), { fov } = stage.camera, window = { left: 0.006, right: 0.994, top: clear / high, bottom: Math.max(0.4, (dock.offsetTop - plate - strip) / high) }, view = fit(all, window, wide / high, fov, PITCH), rows = seen(all, view, wide / high, fov).map(p => p.y);
    const rem = parseFloat(getComputedStyle(head.querySelector('h1')!).fontSize) / 2.2, most = Math.max(2, Math.min(5, Math.floor(Math.min(rem * 11.4, (wide * 0.97) / (march.spots.step ? (spots.length - march.spots.behind.size) : 1)) / (rem * 2.72))));
    if (most !== MOST) { MOST = most; drawLine(); }
    // A long line is as wide as the page and leaves some height over: then it walks right above its plates.
    stage.rest(fit(all, { ...window, top: Math.max(window.top, window.bottom - (Math.max(...rows) - Math.min(...rows))) }, wide / high, fov, PITCH));
  };
  const stage = new Stage(scene, settings, { y: 0, near: 0.8, pitch: PITCH });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), march = stage.add(new March(stage, vfx));

  // ---- everyone in the line, and the ground beside them
  interface Spot { id: string; root: HTMLElement; body: HTMLButtonElement; plate: HTMLElement }
  const spots: Spot[] = places.map(id => {
    const body = h('button', { type: 'button', class: 'body', 'data-place': id }), plate = h('div', { class: 'plate' }), spot = h('div', { class: `spot${id === GROUND ? ' ground' : ''}`, 'data-spot': id }, body, plate);
    let touch = false;
    body.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; }, { signal });
    for (const way of ['pointerenter', 'focus'] as const) body.addEventListener(way, e => { if ((e instanceof PointerEvent && e.pointerType === 'touch') || hand?.drag || (way === 'focus' && !body.matches(':focus-visible'))) return; if (hand) consider(moving(id), moving(id) ? id : null); else { march.eager = id; sound.play('hover'); } }, { signal });
    for (const off of ['pointerleave', 'blur'] as const) body.addEventListener(off, e => { if (hand?.drag || (e instanceof PointerEvent && e.pointerType === 'touch')) return; march.eager = null; if (hand) consider(null); }, { signal });
    body.addEventListener('click', () => press(id, touch), { signal });
    return { id, root: spot, body, plate };
  });
  field.append(...spots.map(s => s.root));

  const levelOf = (v: BurdenView, id: string) => v.levels.findIndex(l => l.id === id);
  /** What weighs on them in one word. The rules tell the worst last. */
  const strip = (l: LevelView): string => (l.takes.length ? say('burden.costs', { level: l.name, what: l.takes.at(-1)! }) : l.name);
  const chip = (p: Pick<CarriedView, 'id' | 'name' | 'n'> & { byHand?: number }, place: string, who: string) => h('button', { type: 'button', class: `chip${hand?.what === p.id && hand.from === place ? ' in-hand' : ''}${chosen?.on === 'good' && chosen.id === p.id ? ' chosen' : ''}${p.byHand ? ' placed' : ''}`, 'data-ware': p.id, 'data-from': place, tabindex: '-1', title: p.byHand ? `${p.name}. ${say('burden.byHand', { n: p.byHand })}` : p.name, 'aria-label': say('burden.take', { n: p.n, name: p.name, who }), onclick: () => { if (hand) { if (hand.what === p.id && hand.from === place) letGo(); else press(place, false); } else take(place, p.id, false); } },
    h('img', { src: looks(p.id), alt: '', draggable: 'false' }), h('b', null, p.n));
  /** As many kinds as have room on a plate; the one that is asked about is always among them. */
  const shown = (pack: readonly CarriedView[], most: number) => { const all = [...pack].sort((a, b) => Number(a.gear) - Number(b.gear) || b.n - a.n), asks = hand?.what ?? (chosen?.on === 'good' ? chosen.id : ''); return most ? [...all.filter(p => p.id === asks), ...all.filter(p => p.id !== asks)].slice(0, all.length > most ? most - 1 : most) : all.filter(p => p.id === asks); };
  /** So many kinds have room side by side on a plate. */
  let MOST = 4;
  /** The stores in the head of the shelf: as they are, and as what is tried would make them. Drawn anew only when they differ, so that a slip that is read stays. */
  const stores = h('span', { class: 'told-stores' });
  let shownStores = '';
  const drawStores = () => {
    const then = would && JSON.stringify(would.stores) !== JSON.stringify(view.stores) ? would.stores : null, key = JSON.stringify([view.stores, then]);
    if (key === shownStores) return;
    shownStores = key;
    const strip = storesStrip(view.stores, say, { then }); strip.classList.add('up'); stores.replaceChildren(strip);
  };
  /** For how many more nights the meat that goes first is good. */
  const keeps = (id: string): string | null => { const n = view.stores.soon.find(x => x.id === id)?.nights; return n === undefined ? null : say(n > 1 ? 'burden.keeps' : 'burden.keepsTonight', { n }); };
  const drawLine = () => {
    drawStores();
    const v = would ?? view, asks = chosen?.on === 'good' ? ware(chosen.id) : undefined, best = new Map(asks?.best.map(x => [x.back, x.each])), top = Math.max(...best.values(), 0.001);
    march.lit = new Map(asks && !hand?.drag ? [...best].map(([id, each]) => [id, (each / top) ** 5]) : []);
    for (const { id, root: spot, body, plate } of spots) {
      const was = back(id), b = v.line.find(x => x.id === id), may = hand && hand.from !== id, away = hand && hand.from === id;
      if (id === GROUND) {
        const sum = [...new Map(v.ground.map(g => [g.id, g])).values()].map(g => ({ id: g.id, name: g.name, n: v.ground.filter(x => x.id === g.id).reduce((n, x) => n + x.n, 0) }));
        plate.replaceChildren(h('p', { class: 'name' }, say(hand ? 'burden.down' : 'burden.ground')), ...(sum.length ? [h('div', { class: 'chips' }, ...sum.slice(0, MOST).map(g => chip(g, GROUND, say('burden.ground')))), h('em', { class: 'takes' }, say('burden.gone'))] : []));
        spot.className = `spot ground${sum.length ? '' : ' bare'}${may ? ' may' : ''}${away ? ' away' : ''}`;
        body.setAttribute('aria-label', `${say(hand ? 'burden.down' : 'burden.ground')}. ${told(sum, say)}`);
        continue;
      }
      if (!b || !was) continue;
      const level = levelOf(v, b.level.id), old = levelOf(v, was.level.id), each = best.get(b.id) ?? 0, list = shown(b.pack, asks ? 0 : MOST), rest = b.pack.length - list.length, suits = !!asks && each >= top * 0.96;
      plate.replaceChildren(h('p', { class: 'name' }, one(b) && b.lent <= 0 ? null : counted(b, say), b.name),
        h('div', { class: 'bar' }, h('i', { style: `width:${Math.min(100, b.share)}%` }), b.share > was.share ? h('u', { style: `left:${was.share}%;width:${Math.min(100, b.share) - was.share}%` }) : null, ...v.levels.slice(0, -1).map(l => h('s', { style: `left:${l.upTo}%` })), h('span', null, `${b.share}%`)),
        h('div', { class: 'chips' }, ...(asks ? [...list.map(p => chip(p, b.id, b.name)), h('span', { class: `each${suits ? ' best' : ''}` }, say(one(b) && b.lent <= 0 ? 'burden.holds' : 'burden.each', { n: each, name: asks.name }))] : [...list.map(p => chip(p, b.id, b.name)), rest ? h('span', { class: 'rest' }, `+${rest}`) : null])),
        b.level.takes.length || level !== old ? h('em', { class: `takes${level !== old ? (level > old ? ' worse' : ' better') : ''}` }, strip(b.level)) : '', ...ailing(b.pools).map(a => h('em', { class: 'takes spent', title: a.means }, a.text)));
      spot.className = `spot level-${Math.min(2, level)}${march.spots.behind.has(id) ? ' behind' : ''}${may ? ' may' : ''}${away ? ' away' : ''}${suits && !hand ? ' suits' : ''}${chosen?.on === 'back' && chosen.id === id ? ' chosen' : ''}${would && b.share !== was.share ? ' moves' : ''}`;
      body.setAttribute('aria-label', say('burden.back', { name: one(b) ? b.name : `${b.bodies} ${b.name}`, share: b.share, level: [strip(b.level), ...ailing(b.pools).map(a => a.text)].join('. '), pack: b.pack.length ? told(b.pack, say) : say('burden.empty') }));
    }
    const now = (root.getRootNode() as ShadowRoot).activeElement;
    if (!spots.some(s => s.root.contains(now))) spots.forEach((s, i) => { s.body.tabIndex = i ? -1 : 0; });
  };

  // ---- the shelf: all that is carried, or the pack of one
  const drawShelf = () => {
    const b = chosen?.on === 'back' ? back(chosen.id) : undefined, moved = view.ground.some(g => g.byHand) || view.line.some(x => x.pack.some(p => p.byHand));
    const auto = h('button', { type: 'button', class: 'deed', onpointerenter: () => { if (!hand) consider({ do: 'band.auto', give: null }); }, onpointerleave: () => { if (!hand) consider(null); }, onclick: () => void give({ do: 'band.auto', give: null }) }, svg(iconOf('mark.back')), h('span', null, say('burden.auto')));
    const cells = b ? b.pack.map(p => h('li', null, chip(p, b.id, b.name))) : wares().filter(w => w.n || w.promise || view.ground.some(g => g.id === w.id)).map(w => h('li', null, h('button', { type: 'button', class: `ware${chosen?.on === 'good' && chosen.id === w.id ? ' chosen' : ''}${w.promise ? ' promised' : ''}`, 'data-good': w.id, 'aria-pressed': String(chosen?.on === 'good' && chosen.id === w.id), 'aria-label': [`${w.name}: ${w.n}`, ...(w.n && keeps(w.id) ? [keeps(w.id)!] : []), ...(w.promise ? [waited(w.promise, say)] : [])].join('. '), title: w.promise ? `${w.name}. ${waited(w.promise, say)}` : w.name, onclick: () => { if (hand) letGo(); choose({ on: 'good', id: w.id }); } }, h('img', { src: looks(w.id), alt: '', draggable: 'false' }), h('b', null, w.n), w.promise ? h('em', null, promised(w.promise, say)) : null, w.n && keeps(w.id) ? h('em', { class: 'keeps' }, keeps(w.id)) : null)));
    const held = (root.getRootNode() as ShadowRoot).activeElement?.getAttribute('data-good');
    shelf.replaceChildren(h('header', null, h('h2', null, b ? say(one(b) ? 'burden.ofOne' : 'burden.of', { name: b.name }) : say('burden.shelf')), stores, moved ? auto : null), cells.length ? h('ul', null, ...cells) : h('p', null, say(b ? 'burden.empty' : 'burden.nothing')));
    if (held) shelf.querySelector<HTMLElement>(`[data-good="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
  };
  const room = (icon: string, name: string, r: { used: number; has: number }) => h('p', { class: 'room' }, svg(iconOf(icon)), h('span', null, name), h('i', { style: `--full:${Math.min(100, (r.used / Math.max(0.01, r.has)) * 100).toFixed(1)}%` }), h('b', null, say('legion.of', { used: r.used, has: r.has })));
  const drawSays = () => {
    const w = chosen?.on === 'good' ? ware(chosen.id) : undefined, b = chosen?.on === 'back' ? back(chosen.id) : undefined;
    says.className = `says${hand ? ' holds' : ''}`;
    if (hand) says.replaceChildren(h('div', { class: 'what' }, h('img', { src: looks(hand.what), alt: '' }), h('h3', null, hand.name, h('small', null, say(hand.n === 1 ? 'burden.whereOne' : 'burden.where'))), h('button', { type: 'button', class: 'deed', onclick: letGo }, say('burden.letGo'))), ...(hand.most > 1 ? [many.root] : []));
    else if (w) says.replaceChildren(h('div', { class: 'what' }, h('img', { src: looks(w.id), alt: '' }), h('h3', null, w.name, h('small', null, say('burden.weighs', { n: w.weight }), ' · ', w.perSlot === 1 ? say('burden.slotOne') : say('burden.slot', { n: w.perSlot }), ...(w.tags.length ? [' · ', ...w.tags] : [])))), ...(w.promise ? [h('p', { class: 'promised' }, waited(w.promise, say))] : []), ...(w.n && keeps(w.id) ? [h('p', { class: 'costs bad' }, keeps(w.id))] : []), h('p', null, w.text), h('p', { class: 'best' }, say('burden.best')));
    else if (b) says.replaceChildren(h('h3', null, ...(one(b) && b.lent <= 0 ? [] : [counted(b, say), ' ']), b.name), ...(b.lent ? [h('p', { class: 'next' }, say(b.lent > 0 ? 'burden.lent' : 'burden.sentHome', { n: Math.abs(b.lent) }))] : []), room('mark.load', say('burden.load'), b.load), room('mark.slots', say('burden.slots'), b.slots),
      h('p', { class: `costs${b.level.takes.length ? ' bad' : ''}` }, b.level.takes.length ? say('burden.costs', { level: b.level.name, what: b.level.takes.join(', ') }) : say(one(b) ? 'burden.freeOne' : 'burden.free', { level: b.level.name })), ...(b.next ? [h('p', { class: 'next' }, say('burden.past', { n: b.level.upTo, level: b.next.name, what: b.next.takes.join(', ') }))] : []));
    else says.replaceChildren(h('p', { class: 'hint' }, say('burden.hint')));
    again(says, 'turned');
  };
  /** What the last fight brought and took, until the next one begins. */
  const drawAbove = () => {
    const l = view.last, p = view.peddler, out = camp.hero.place === 'map',
      // One row for each, so that it never hides those who walk behind; what is left out is a number, and its names are in the tip.
      line = (word: string | null, list: NonNullable<BurdenView['last']>['taken'], more = '') => { const all = [...list].sort((a, b) => b.n - a.n), rest = all.slice(5); return all.length ? [h('p', { class: more }, word ? h('span', null, word) : null, things(all.slice(0, rest.length ? 4 : 5), looks, more ? 'named' : ''), rest.length ? h('em', { title: told(all.slice(4), say) }, `+${all.length - 4}`) : null)] : []; };
    last.hidden = !l || !(l.taken.length || l.parts.length || l.stolen.length || l.lost.length || l.gone.length);
    if (l && !last.hidden) last.replaceChildren(h('i', { class: 'under', style: `clip-path:${rim(261, 'torn')}` }), h('i', { style: `clip-path:${rim(262, 'torn')}` }), h('div', null, h('h2', null, say(l.taken.length || l.parts.length ? 'burden.last' : 'burden.lastNone')), ...line(null, l.taken), ...line(say('burden.parts'), l.parts), ...line(say('burden.stolen'), l.stolen, 'lost'), ...line(say('burden.lost'), l.lost, 'lost'), ...line(say('burden.left'), l.gone, 'lost'),
      sheet({ tag: 'button', seed: 17, corner: 8, className: 'act on' }, say(out ? 'common.backLand' : 'common.contracts')))); last.querySelector('.act')?.addEventListener('click', () => leave(out ? 'map' : 'contracts'), { signal });
    peddler.replaceChildren(h('i', { class: 'under', style: `clip-path:${rim(263)}` }), h('i', { style: `clip-path:${rim(264)}` }), h('img', { class: 'face', src: peddlerFace(p.name), alt: '' }), h('span', { class: 'who' }, h('b', null, p.name), h('small', null, comes(p, say))), wants(p, say), ...(p.fights ? [] : [h('em', null, say('burden.market'))]), ...(view.after ? [following(view.after, say)] : []));
    peddler.classList.toggle('here', p.fights === 0);
  };
  const draw = () => { drawShelf(); drawSays(); drawLine(); drawAbove(); main.classList.toggle('holding', !!hand); };
  const drawGhost = () => { if (hand) ghost.replaceChildren(h('img', { src: looks(hand.what), alt: '' }), h('b', { class: some === null ? '' : 'some' }, some ?? hand.n)); };

  // ---- carrying: press, move, let fall
  const under = (e: PointerEvent): string | null => (root.getRootNode() as ShadowRoot).elementFromPoint(e.clientX, e.clientY)?.closest('[data-spot]')?.getAttribute('data-spot') ?? null;
  carrying<{ from: string; what: string }>(main, {
    from: t => { const c = t.closest('[data-ware]'); return c && !busy ? { from: c.getAttribute('data-from')!, what: c.getAttribute('data-ware')! } : null; },
    lift: ({ from, what }) => { march.eager = null; take(from, what, true); drawGhost(); ghost.classList.add('on'); },
    move: e => {
      const b = root.getBoundingClientRect(), to = under(e), o = to ? moving(to) : null;
      ghost.style.transform = `translate(${(e.clientX - b.left).toFixed(0)}px,${(e.clientY - b.top).toFixed(0)}px)`;
      if ((o ? to : null) !== over) { consider(o, o ? to : null); if (o) sound.play('hover'); }
    },
    drop: e => { ghost.classList.remove('on'); const to = e && under(e); if (to && moving(to)) void putDown(to); else letGo(); },
  }, signal);
  root.addEventListener('pointermove', e => { const b = root.getBoundingClientRect(); if (!hand?.drag) stage.lean(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1); }, { signal });

  // ---- the same with keys: along the line, down into a pack, and back up with something
  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const now = (root.getRootNode() as ShadowRoot).activeElement as HTMLElement | null, spot = spots.find(s => s.root.contains(now)), step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, chips = spot ? [...spot.plate.querySelectorAll<HTMLElement>('.chip')] : [], at = now ? chips.indexOf(now) : -1;
    const walk = (i: number) => { const to = spots[(i + spots.length) % spots.length]!; spots.forEach(s => { s.body.tabIndex = s === to ? 0 : -1; }); to.body.focus(); };
    if (e.key === 'Escape') { if (hand) { const from = spots.find(s => s.id === hand!.from); letGo(); from?.body.focus(); } else if (chosen) choose(null); else leave(camp.hero.place); }
    else if (hand && ['1', '2', '3'].includes(e.key)) { many.root.querySelectorAll<HTMLButtonElement>('.quick:not([hidden])')[Number(e.key) - 1]?.click(); }
    else if (step && at >= 0) chips[(at + step + chips.length) % chips.length]!.focus();
    else if (step && spot) walk(spots.indexOf(spot) + step);
    else if (e.key === 'ArrowDown' && spot && at < 0 && chips.length) chips[0]!.focus();
    else if (e.key === 'ArrowUp' && spot && at >= 0) spot.body.focus();
    else if (e.key === 'Enter' && at >= 0) { const c = chips[at]!; take(c.getAttribute('data-from')!, c.getAttribute('data-ware')!, false); walk(spots.indexOf(spot!) + 1); }
    else return;
    e.preventDefault();
  }, { signal });

  // ---- labels follow the scene
  stage.add({ update: () => {
    for (const s of spots) {
      const { low, top } = march.reach(s.id), a = stage.project(low), b = stage.project(top), side = stage.project(low.clone().setX(low.x + march.spots.step * 0.485)), half = side.x - a.x;
      s.root.style.transform = `translate(${(a.x - half).toFixed(1)}px,${b.y.toFixed(1)}px)`; s.root.style.width = `${(half * 2).toFixed(1)}px`; s.body.style.height = `${Math.max(40, a.y - b.y).toFixed(1)}px`;
    }
  } });
  const watch = new ResizeObserver(frame); watch.observe(root); onLeave(() => watch.disconnect());

  draw();
  await Promise.all([march.load(camp.hero, view, gear), vfx.load()]);
  if (signal.aborted) return;
  draw(); frame();
  stage.start();
  root.classList.add('ready');
  sound.play('unfold');
  await march.open();
  main.classList.add('in');
}, 'camp');
export default mount;
