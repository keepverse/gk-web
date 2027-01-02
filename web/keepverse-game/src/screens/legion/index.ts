import { armed, attributeArtOf, bandage, blot, homeOf, iconOf, pegAt, portraitOf, puff, restingTent, star } from '#art';
import { defineScreen, h, rim, svg } from '#kit';
import { both, changesOf, follows, legionTabs, peopleCss, readBond, shifts, stepper, stepUp, uneasy, welcome, woundOf, type Shift } from '#people';
import type { Commands, LeaderView, LegionView, Place, StackView } from '#port';
import { fit, Stage, Vfx } from '#stage';
import css from './legion.css?inline';
import { along, everything, heroAt, Parade, PITCH, postOf, spotOf } from './parade.ts';

type Deed = Extract<keyof Commands, `legion.${string}`>;
type Order = { [D in Deed]: { do: D; give: Commands[D]['give'] } }[Deed];
type Target = { on: 'place'; at: number } | { on: 'tent'; id: string } | { on: 'found' } | { on: 'leader'; id: string };
type Chosen = { on: 'stack'; id: string } | { on: 'tent'; id: string } | { on: 'asking' } | { on: 'leader'; id: string } | { on: 'post' } | null;
const url = (picture: string) => `data:image/svg+xml,${encodeURIComponent(picture)}`;
const again = (node: Element, name: string) => { node.classList.remove(name); void (node as HTMLElement).offsetWidth; node.classList.add(name); };

/** Who marches, who leads whom, and what it costs. Every order shows what it changes before it is given. */
export const mount = defineScreen(`${peopleCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' });
  root.append(scene, h('div', { class: 'cover' }, h('h2', null, say('common.loading'))));
  const [first, camp, people, bond] = await Promise.all([client.read('legion'), client.read('camp'), client.read('people').catch(() => []), readBond(client)]);
  if (signal.aborted) return;
  let wounds = bond.wounds, view: LegionView = first, would: LegionView | null = null, chosen: Chosen = null, lit: string | null = null, busy = false, asked = 0;
  let hand: { stack: string; bodies: number; drag: boolean } | null = null;
  /** What the page is thinking about now, so that a second touch does it. */
  let thought = '';
  const known = new Map<string, Promise<LegionView | string>>();

  const everyone = () => [...view.stacks, ...view.others.flatMap(l => l.stacks)], find = (id: string | null) => everyone().find(s => s.id === id), marches = (id: string) => view.stacks.some(s => s.id === id);
  const HERO = first.leaders[0]!.id, leaderOf = (stack: string, v = view): LeaderView => v.leaders.find(l => l.leads.includes(stack)) ?? v.leaders[0]!, leader = (id: string, v = view) => v.leaders.find(l => l.id === id);
  const inkOf = (s: StackView) => homeOf(s.kind).ink;

  // ---- orders
  const ask = (o: Order): Promise<LegionView | string> => {
    const key = JSON.stringify(o);
    let answer = known.get(key);
    if (!answer) known.set(key, (answer = (client.preview as (d: Deed, g: unknown) => Promise<LegionView>)(o.do, o.give).catch((e: unknown) => (e instanceof Error ? e.message : String(e)))));
    return answer;
  };
  /** Shows what an order would change, or puts everything back. */
  const consider = (o: Order | null) => {
    thought = o ? JSON.stringify(o) : '';
    const turn = ++asked;
    if (!o) { would = null; told.classList.remove('on'); reflect(); return; }
    void ask(o).then(answer => {
      if (turn !== asked || signal.aborted || busy) return;
      would = typeof answer === 'string' ? null : answer;
      tell(typeof answer === 'string' ? answer : null);
      reflect();
    });
  };
  const give = async (o: Order, then?: (now: LegionView, before: LegionView) => void) => {
    if (busy) return;
    busy = true; asked++; would = null; told.classList.remove('on'); thought = '';
    const before = view;
    let now: LegionView;
    try { now = await (client.send as (d: Deed, g: unknown) => Promise<LegionView>)(o.do, o.give); } catch (error) {
      busy = false; letGo(); sound.play('denied');
      note.textContent = error instanceof Error ? error.message : String(error); again(note, 'on');
      return;
    }
    if (signal.aborted) return;
    if (o.do === 'legion.station') wounds = (await readBond(client)).wounds;
    known.clear(); view = now; busy = false; hand = null; parade.hand = null;
    if (chosen?.on === 'stack' && !find(chosen.id)) chosen = null;
    if (chosen?.on === 'tent' && !view.others.some(l => l.id === (chosen as { id: string }).id)) chosen = null;
    if (chosen?.on === 'asking' && !view.after?.yielded) chosen = null;
    if (chosen?.on === 'leader' && !leader(chosen.id)?.marches) chosen = null;
    sound.play(o.do === 'legion.order' || o.do === 'legion.name' ? 'rustle' : 'unfold');
    if (o.do !== 'legion.lead' && o.do !== 'legion.station') parade.order();
    void parade.sync(view).then(() => { if (!signal.aborted) drawPosts(); });
    then?.(now, before);
    draw();
  };
  const order = (ids: readonly string[]): Order => ({ do: 'legion.order', give: { stacks: ids } });
  const moved = (from: number, to: number): Order | null => {
    const ids = view.stacks.map(s => s.id);
    if (from < 0 || from === to || to < 0 || to >= ids.length) return null;
    [ids[from], ids[to]] = [ids[to]!, ids[from]!];
    return order(ids);
  };
  /** What putting those in hand down there would mean. */
  const meant = (t: Target): Order | null => {
    const s = find(hand?.stack ?? null), n = hand?.bodies ?? 0;
    if (!s) return null;
    const all = n >= s.bodies, send = (legion: string | null): Order => ({ do: 'legion.send', give: { stack: s.id, bodies: n, legion } });
    if (t.on === 'leader') return !all || !marches(s.id) || leaderOf(s.id).id === t.id ? null : { do: 'legion.lead', give: { stack: s.id, who: t.id } };
    if (t.on === 'found') return send('new');
    if (t.on === 'tent') return view.others.find(l => l.id === t.id)?.stacks.some(x => x.id === s.id) ? null : send(t.id);
    const there = view.stacks[t.at];
    // The line has no gaps: of the empty places only the next one can be taken, and a whole stack that marches leaves its own behind.
    const next = t.at === view.stacks.length, kin = view.stacks.find(x => x.kind === s.kind);
    if (!marches(s.id)) return (kin ? there === kin : next) ? send(null) : null;
    if (!there) return all || !next ? null : { do: 'legion.split', give: { stack: s.id, bodies: n } };
    if (there.id === s.id || !all) return null;
    return there.kind === s.kind ? { do: 'legion.join', give: { stack: s.id, into: there.id } } : moved(view.stacks.indexOf(s), t.at);
  };

  // ---- the hand
  const take = (stack: string, bodies: number, drag: boolean) => { hand = { stack, bodies, drag }; parade.hand = { stack, bodies, at: null }; if (!drag) sound.play('rustle'); consider(null); draw(); };
  const letGo = () => { if (!hand) return; hand = null; parade.hand = null; ghost.classList.remove('on'); consider(null); draw(); };
  const putDown = (t: Target) => {
    const o = meant(t), held = hand;
    if (!o || !held) { sound.play('denied'); letGo(); return; }
    void give(o, (now, before) => { if (t.on === 'found') settle(now, before); if (t.on === 'leader') parade.nod(t.id); });
  };
  /** A legion that was just founded opens, with its name ready to be written. */
  const settle = (now: LegionView, before: LegionView) => { const l = now.others.find(x => !before.others.some(y => y.id === x.id)); if (l) { chosen = { on: 'tent', id: l.id }; setTimeout(() => side.querySelector<HTMLInputElement>('.name input')?.select(), 60); } };

  const choose = (c: Chosen) => { chosen = c; lit = null; consider(null); sound.play(c ? 'select' : 'hover'); draw(); };
  const pressStack = (id: string) => {
    const s = find(id);
    if (!s || busy) return;
    if (chosen?.on === 'stack' && chosen.id === id) take(id, many.value, false); else { choose({ on: 'stack', id }); }
  };
  /** A press on a place or a tent: it puts down what is in hand, or opens what is there. The first touch only shows. */
  const press = (t: Target, touch: boolean) => {
    if (busy) return;
    if (hand) { const o = meant(t); if (touch && o && thought !== JSON.stringify(o)) { consider(o); return; } putDown(t); return; }
    if (t.on === 'place') { const s = view.stacks[t.at]; if (s) pressStack(s.id); else choose(null); } else if (t.on === 'tent') choose({ on: 'tent', id: t.id }); else if (t.on === 'leader') choose({ on: 'leader', id: t.id });
  };
  /** A button that gives an order: looked at it shows, pressed it does. */
  const offers = (b: HTMLButtonElement, what: () => Order | null, then?: (now: LegionView, before: LegionView) => void) => {
    let touch = false;
    b.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; }, { signal });
    b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') consider(what()); }, { signal });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) consider(what()); }, { signal });
    for (const off of ['pointerleave', 'blur'] as const) b.addEventListener(off, e => { if (!(e instanceof PointerEvent && e.pointerType === 'touch')) consider(null); }, { signal });
    b.addEventListener('click', () => { const o = what(); if (!o) return; if (touch && thought !== JSON.stringify(o)) { consider(o); return; } void give(o, then); }, { signal });
    return b;
  };

  // ---- the page
  const main = h('main', { class: `band${settings.textScale > 1.12 ? ' large' : ''}` }), field = h('div', { class: 'field', role: 'group', 'aria-label': say('legion.title') }), tents = h('div', { class: 'tents', role: 'group', 'aria-label': say('legion.resting') });
  const doom = h('p', { class: 'doomed-line', role: 'status' }), leading = h('section', { class: 'leading' }), side = h('section', { class: 'about', 'aria-live': 'polite' }), told = h('div', { class: 'told-if', role: 'status' }), ghost = h('div', { class: 'ghost', 'aria-hidden': 'true' }), note = h('p', { class: 'note', role: 'alert' }), where = h('p', { class: 'where', role: 'status' });
  const back = h('button', { type: 'button', class: 'round-act', 'aria-label': say(camp.hero.place === 'map' ? 'common.backLand' : 'common.back'), onclick: () => leave() }, svg(iconOf('mark.left')));
  const leave = (place: Place = camp.hero.place) => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  main.append(h('header', { class: 'head' }, back, h('h1', null, say('legion.title')), legionTabs('legion', say, leave)), field, h('aside', { class: 'side' }, h('i', { class: 'under', style: `clip-path:${rim(221, 'torn')}` }), h('i', { style: `clip-path:${rim(222)}` }), h('div', { class: 'side-on' }, doom, leading, side)), h('div', { class: 'rest' }, h('h2', null, say('legion.resting')), tents), told, where, ghost, note);
  root.append(main);

  /** Where the scene is free: left of the side and between the head and the tents. */
  const frame = () => {
    const wide = Math.max(1, root.clientWidth), high = Math.max(1, root.clientHeight), head = main.querySelector<HTMLElement>('.head')!, aside = main.querySelector<HTMLElement>('.side')!, rest = main.querySelector<HTMLElement>('.rest')!;
    stage.rest(fit(everything(), { left: 0.008, right: aside.offsetLeft / wide - 0.012, top: (head.offsetTop + head.offsetHeight * 0.7) / high, bottom: (rest.offsetTop + rest.offsetHeight * 0.12) / high }, wide / high, stage.camera.fov, PITCH));
  };
  const stage = new Stage(scene, settings, { y: 0, near: 0.8, pitch: PITCH });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), parade = stage.add(new Parade(stage, vfx));
  const many = stepper(say, signal, () => { if (hand && !hand.drag) { hand.bodies = many.value; parade.hand = { ...parade.hand!, bodies: many.value }; } consider(null); drawSide(false); });

  // ---- places in the line
  const spots = Array.from({ length: first.places }, (_, at) => {
    const b = h('button', { type: 'button', class: 'spot', 'data-place': at });
    let touch = false;
    b.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; }, { signal });
    b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') look(at); }, { signal });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) look(at); }, { signal });
    for (const off of ['pointerleave', 'blur'] as const) b.addEventListener(off, () => { if (!hand?.drag) { lit = null; if (hand) consider(null); else reflect(); } }, { signal });
    b.addEventListener('click', () => press({ on: 'place', at }, touch), { signal });
    return b;
  });
  field.append(...along.map(at => spots[at]!));
  // ---- those who lead: the hero, and a place for every commander
  const posts = Array.from({ length: first.commanders + 1 }, (_, i) => {
    const b = h('button', { type: 'button', class: `post${i ? '' : ' hero'}` });
    let touch = false;
    const target = (): Target | null => { const id = b.dataset.leader; return id ? { on: 'leader', id } : null; };
    b.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; }, { signal });
    for (const on of ['pointerenter', 'focus'] as const) b.addEventListener(on, e => { const t = target(); if (hand && !hand.drag && t && !(e instanceof PointerEvent && e.pointerType === 'touch') && (on === 'pointerenter' || b.matches(':focus-visible'))) consider(meant(t)); }, { signal });
    b.addEventListener('pointerleave', () => { if (hand && !hand.drag) consider(null); }, { signal });
    b.addEventListener('click', () => { const t = target(); if (t) press(t, touch); else if (!hand && !busy) choose({ on: 'post' }); }, { signal });
    return b;
  });
  field.append(...posts);
  const drawPosts = () => posts.forEach((b, i) => {
    const id = i ? parade.posts()[i - 1] ?? '' : HERO, l = id ? leader(id) : undefined, aims = hand && l ? meant({ on: 'leader', id }) : null, n = l?.leads.length ?? 0, on = chosen?.on === 'leader' && chosen.id === id, leads = chosen?.on === 'stack' && marches(chosen.id) && !!l && leaderOf(chosen.id).id === id;
    if (id) b.dataset.leader = id; else delete b.dataset.leader;
    b.className = `post${i ? '' : ' hero'}${l ? '' : ' free'}${on ? ' chosen' : ''}${leads ? ' leads' : ''}${hand ? (aims ? ' may' : ' not') : ''}`;
    const wound = l ? woundOf(bond, l.id) : undefined;
    b.setAttribute('aria-label', l ? `${l.name}. ${wound ? `${wound.word.name}. ` : ''}${l.most === null ? '' : say('legion.leadsOf', { n, most: l.most })}` : say('people.place'));
    b.replaceChildren(h('span', { class: `post-tag${wound?.deadly ? ' deadly' : ''}`, title: wound?.word.name ?? null }, l ? h('b', null, l.name) : h('b', null, '+'), wound ? svg(bandage(wound.tier / wound.tiers), 'hurt-mark') : null, l && l.most !== null ? h('i', { class: 'pips' }, ...Array.from({ length: l.most }, (_, k) => h('i', { class: k < n ? 'on' : '' }))) : null));
  });
  const look = (at: number) => { if (hand?.drag) return; if (hand) { const o = meant({ on: 'place', at }); consider(o); return; } lit = view.stacks[at]?.id ?? null; if (lit) sound.play('hover'); reflect(); };

  /** Percent of obedience from which on slight unrest is not told as a number. */
  const QUIET = 90;
  const percent = (n: number) => `${Math.round(n)}%`;
  const plate = (s: StackView, at: number, shift: Shift | undefined) => {
    const next = shift?.control?.[1] ?? s.control, calm = !s.short && !shift?.stack.short, lit = chosen?.on === 'stack' && chosen.id === s.id, moves = !!shift?.control && (!calm || Math.min(next, s.control) < QUIET),
      // One who is only troubled by others murmurs: no number until it weighs, or until it is asked.
      unruly = !calm || moves || (next < 100 && (next < QUIET || lit)), murmurs = !unruly && next < 100;
    const by = leaderOf(s.id, would ?? view);
    return h('span', { class: `tag${murmurs ? ' murmurs' : ''}${unruly ? (calm ? ' uneasy' : ' unruly') : ''}`, style: `--of:${inkOf(s)}` }, h('b', { class: 'nth' }, at + 1), by.id === HERO ? null : h('img', { class: 'by', src: portraitOf(armed(by.kind), 'warband'), alt: by.name, title: by.name, style: `--of:${homeOf(by.kind).pale}` }), h('strong', null, s.bodies, s.lent ? h('i', { class: 'lent' }, `+${s.lent}`) : null),
      unruly ? h('span', { class: `will${moves ? next > s.control ? ' better' : ' worse' : ''}` }, calm ? '' : svg(iconOf('mark.rein')), ...(moves ? [calm ? '' : h('s', null, percent(s.control)), h('i', { class: 'way' }), h('span', null, percent(next))] : [h('span', null, percent(next))])) : null);
  };
  const drawField = () => {
    const changed = new Map(would ? shifts(view, would).map(s => [s.stack.id, s]) : []), in_ = hand && find(hand.stack);
    spots.forEach((b, at) => {
      const s = view.stacks[at], target = hand ? meant({ on: 'place', at }) : null;
      const comes = s ? undefined : would?.stacks[at];
      b.replaceChildren(s ? plate(s, at, changed.get(s.id)) : comes && !view.stacks.some(x => x.id === comes.id) ? plate(comes, at, undefined) : h('span', { class: 'tag none' }, h('b', { class: 'nth' }, at + 1)));
      b.className = `spot${s ? '' : ' empty'}${comes ? ' comes' : ''}${s && chosen?.on === 'stack' && chosen.id === s.id ? ' chosen' : ''}${s && s.id === hand?.stack ? ' in-hand' : ''}${hand ? target ? ' may' : s?.id === hand.stack ? '' : ' not' : ''}${target?.do === 'legion.join' ? ' joins' : ''}`;
      b.setAttribute('aria-label', `${say('legion.place', { n: at + 1 })}: ${s ? `${s.bodies} ${s.name}${s.short ? `. ${unled(s)}` : ''}` : say('legion.empty')}`);
      b.tabIndex = (chosen?.on === 'stack' && view.stacks.some(x => x.id === (chosen as { id: string }).id) ? s?.id === chosen.id : at === 0) ? 0 : -1;
      if (s) b.setAttribute('aria-pressed', String(chosen?.on === 'stack' && chosen.id === s.id)); else b.removeAttribute('aria-pressed');
    });
    where.classList.toggle('on', !!hand);
    if (in_) where.replaceChildren(say(hand!.bodies === 1 ? 'legion.whereOne' : 'legion.where', { n: hand!.bodies, name: in_.name }), h('small', null, say('legion.first')));
  };

  // ---- what leading takes: the bodies who follow for nothing, and every leadership
  const ROW = 27;
  const drawLeading = () => {
    const v = would ?? view, on = lit ?? (chosen?.on === 'stack' ? chosen.id : null), rows = Math.ceil(v.free.max / ROW), owner: (StackView | null)[] = v.stacks.flatMap(s => Array.from({ length: s.covered }, () => s as StackView | null));
    const was = view.stacks.flatMap(s => Array.from({ length: s.covered }, () => s.id)), pegs = Array.from({ length: v.free.max }, (_, i) => { const s = owner[i] ?? null, x = (i % ROW) * 14 + 1, y = Math.floor(i / ROW) * 18 + 1, fresh = !!would && (was[i] ?? null) !== (s?.id ?? null);
      return `<g class="${s ? `peg${on && s.id !== on ? ' dim' : on ? ' lit' : ''}` : 'hole'}${fresh ? ' fresh' : ''}">${s ? pegAt(x, y, inkOf(s)) : `<ellipse cx="${x + 6}" cy="${y + 13}" rx="4.4" ry="2.2" fill="#3a2530" opacity=".3"/>`}</g>`; }).join('');
    // The bars are those of whoever is chosen, or leads the stack that is looked at.
    const whose = chosen?.on === 'leader' && !lit ? chosen.id : on && v.stacks.some(s => s.id === on) ? leaderOf(on, v).id : HERO, l0 = leader(whose, v) ?? v.leaders[0]!, was0 = leader(l0.id)!, own = v.stacks.filter(s => l0.leads.includes(s.id));
    const bars = l0.leadership.map(l => {
      const art = attributeArtOf(l.id), old = was0.leadership.find(x => x.id === l.id)!, who = find(on) ?? v.stacks.find(s => s.id === on), here = v.stacks.find(s => s.id === who?.id), out = !!here?.lacks.some(a => a.id === l.id), wanted = !!who?.asks.some(a => a.id === l.id);
      // What the hero's own do not take went to help somebody else's.
      let left = l.used;
      const parts = own.flatMap(s => { const a = s.asks.find(x => x.id === l.id), n = a ? Math.min(left, a.amount * s.led) : 0; left -= n; return n ? [{ id: s.id, n, ink: inkOf(s) }] : []; });
      if (left > 0.5) parts.push({ id: '', n: left, ink: '#8d8397' });
      return h('li', { class: `lead${out ? ' out' : ''}${on && !wanted ? ' dim' : ''}${would && old.used !== l.used ? ' moves' : ''}`, style: `--here:${art.ink}`, 'aria-label': `${l.name}: ${say('legion.of', { used: l.used, has: l.has })}` }, h('i', { class: 'seal' }, svg(art.icon)),
        h('div', { class: 'bar' }, ...parts.map(p => h('b', { class: on ? (p.id === on ? 'lit' : 'dim') : '', style: `width:${((p.n / Math.max(1, l.has)) * 100).toFixed(2)}%;--of:${p.ink}` })), h('em', null, l.name)), h('span', null, h('b', null, say('legion.left', { n: Math.max(0, Math.round(l.has - l.used)) }))));
    });
    // For one who is chosen only what they ask for counts, and their own page needs the room.
    leading.classList.toggle('narrow', chosen?.on === 'stack');
    leading.replaceChildren(h('h2', null, v.free.now < v.free.max ? say('legion.free', { n: v.free.max - v.free.now }) : say('legion.freeNone')), svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ROW * 14} ${rows * 18}">${pegs}</svg>`, 'pegs'), h('h3', null, l0.id === HERO ? say('legion.leading') : say('legion.leadingOf', { name: l0.name })), h('ul', { class: 'leads' }, ...bars), on ? '' : h('p', { class: 'how-more' }, say('legion.howMore')));
  };

  // ---- the one who is chosen
  const unled = (s: StackView) => (s.short === s.bodies ? say('legion.unledAll') : say('legion.unled', { n: s.short, all: s.bodies }));
  const act = (text: string, icon: string | null, what: () => Order | null, then?: (now: LegionView, before: LegionView) => void) => { const b = h('button', { type: 'button', class: 'deed' }, icon ? svg(iconOf(icon)) : null, h('span', null, text)); return offers(b, what, then); };
  const sheetOf = (s: StackView): HTMLElement[] => {
    const at = view.stacks.indexOf(s), here = at >= 0, n = many.value, asks = s.asks.map(a => h('span', { class: 'ask', style: `--here:${attributeArtOf(a.id).ink}` }, h('i', { class: 'seal' }, svg(attributeArtOf(a.id).icon)), h('b', null, a.amount), a.name)), out = s.lacks;
    const hold = h('button', { type: 'button', class: `deed main${hand ? ' held' : ''}`, onclick: () => (hand ? letGo() : take(s.id, many.value, false)) }, svg(iconOf('mark.rein')), h('span', null, say(hand ? 'legion.letGo' : 'legion.hand')));
    return [
      h('header', { class: 'who', style: `--of:${homeOf(s.kind).pale}` }, h('img', { src: portraitOf(s.kind, 'warband'), alt: '' }), h('h2', null, h('b', null, s.bodies), s.lent ? h('i', { class: 'lent' }, ` + ${s.lent}`) : null, ` ${s.name}`), h('p', { class: 'knows', title: say('people.learning', { now: s.xp, next: s.xpToNext }) }, h('b', null, say('common.level', { n: s.level })), h('i', { style: `--full:${s.xpToNext ? Math.min(1, s.xp / s.xpToNext) : 1}` }), s.lent ? h('small', { class: 'lent' }, say('legion.lent', { n: s.lent })) : null), h('p', { class: 'asks' }, ...asks)),
      h('button', { type: 'button', class: 'deed sit-with', onclick: () => go(`company/${s.id}`) }, h('span', null, say('company.sit'))),
      // In camp nobody has to be led.
      ...(!here ? [h('p', { class: 'hint' }, say('legion.restful'))] : s.control < 100 ? [h('div', { class: `unled${s.short ? '' : ' uneasy'}` }, h('h3', null, s.short ? unled(s) : say('legion.uneasy'), h('span', null, say('legion.obeys', { n: percent(s.control) }))),
        h('p', null, ...(s.short ? [out.map(a => say('legion.lack', { what: a.name, left: Math.floor(a.left), asks: Math.round(a.asks) })).join(' '), s.tier >= view.freeBelow ? ` ${say('legion.always')}` : '', uneasy(s) ? ` ${say('legion.uneasyToo')}` : ''] : [say('legion.uneasyWhy')])), h('ul', { class: 'follows' }, ...follows(s, say)), s.short ? h('p', { class: 'cure' }, say('legion.cure')) : null)] : [h('p', { class: 'hint' }, say('legion.first'))]),
      h('div', { class: 'hands' }, many.root,
      here && view.leaders.filter(l => l.marches).length > 1 ? underWhom(s) : null,
      h('div', { class: `deeds${here ? n < s.bodies ? ' three' : ' with-order' : ''}` }, hold,
        ...(here ? [
          ...(view.others.length < view.splitOff ? [act(say('legion.found'), 'mark.leave', () => ({ do: 'legion.send', give: { stack: s.id, bodies: n, legion: 'new' } }), settle)] : []),
          ...(n < s.bodies && view.stacks.length < view.places ? [act(say('legion.apart'), 'mark.bodies', () => ({ do: 'legion.split', give: { stack: s.id, bodies: n } }))] : []),
          // Places are changed by whole stacks.
          n < s.bodies ? null : h('div', { class: 'order' }, ...([[-1, 'mark.left', 'legion.earlier'], [1, 'mark.right', 'legion.later']] as const).map(([by, icon, word]) => { const b = offers(h('button', { type: 'button', class: 'deed', 'aria-label': say(word) }, svg(iconOf(icon)), h('span', null, say(word))), () => moved(at, at + by)); b.disabled = !moved(at, at + by); return b; })),
        ] : [act(say('legion.back'), 'mark.move', () => ({ do: 'legion.send', give: { stack: s.id, bodies: n, legion: null } }))]))),
    ].filter(n => n !== null);
  };
  /** A face for everybody who could lead them. */
  const underWhom = (s: StackView): HTMLElement => h('div', { class: 'under', role: 'group', 'aria-label': say('legion.under') }, h('span', null, say('legion.under')), ...view.leaders.filter(l => l.marches).map(l => {
    const now = leaderOf(s.id).id === l.id, b = h('button', { type: 'button', class: 'chief', 'aria-pressed': String(now), 'aria-label': l.name, title: l.name, style: `--of:${homeOf(l.kind).pale}` }, h('img', { src: portraitOf(armed(l.kind), 'warband'), alt: '' }));
    return now ? b : offers(b, () => ({ do: 'legion.lead', give: { stack: s.id, who: l.id } }), () => parade.nod(l.id));
  }));
  const go = (place: Place) => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  /** Somebody who leads: whom, with what, and the ways to their own pages. */
  const leaderSheet = (l: LeaderView): HTMLElement[] => {
    const own = view.stacks.filter(s => l.leads.includes(s.id)), p = people.find(x => x.id === l.id), link = (text: string, place: Place, main = false) => h('button', { type: 'button', class: `deed${main ? ' main' : ''}`, onclick: () => go(place) }, h('span', null, text));
    return [h('header', { class: 'who', style: `--of:${homeOf(l.kind).pale}` }, h('img', { src: portraitOf(armed(l.kind), 'warband'), alt: '' }), h('h2', null, l.name), h('p', { class: 'asks' }, say('common.level', { n: l.level }), l.most === null ? '' : h('span', null, say('legion.leadsOf', { n: own.length, most: l.most })))),
      h('p', { class: 'hint' }, own.length ? say('people.leads', { who: both(own.map(s => `${s.bodies} ${s.name}`), say) }) : say('legion.giveThem')), ...(p?.traits ?? []).map(t => h('p', { class: 'trait' }, h('b', null, t.name), ` ${t.text}`)),
      h('div', { class: 'deeds' }, link(say(l.id === HERO ? 'bond.hero' : 'bond.talk'), `person/${l.id}`, true), link(say('people.sheet'), l.id === HERO ? 'hero' : `hero/${l.id}`), ...(l.id === HERO ? [] : [act(say('people.toCamp'), 'mark.leave', () => ({ do: 'legion.station', give: { who: l.id, marches: false } }))]))];
  };
  /** An empty place for a commander: who could take it. */
  const postSheet = (): HTMLElement[] => [stepUp(view, people, bond, say, who => void give({ do: 'legion.station', give: { who, marches: true } }, () => { chosen = { on: 'leader', id: who }; }))];
  const tentSheet = (l: LegionView['others'][number]): HTMLElement[] => {
    const name = h('input', { type: 'text', maxlength: 24, autocomplete: 'off', spellcheck: 'false', value: l.name });
    const write = () => { const text = name.value.trim(); if (text && text !== l.name) void give({ do: 'legion.name', give: { legion: l.id, name: text } }); else name.value = l.name; };
    name.addEventListener('change', write, { signal }); name.addEventListener('keydown', e => { if (e.key === 'Enter') name.blur(); e.stopPropagation(); }, { signal });
    return [h('label', { class: 'name' }, h('span', null, say('legion.name')), name), h('div', { class: 'rows' }, ...l.stacks.map(s => {
      const b = h('button', { type: 'button', class: 'resting', 'data-stack': s.id, style: `--of:${homeOf(s.kind).pale}` }, h('img', { src: portraitOf(s.kind, 'warband'), alt: '' }), h('b', null, `${s.bodies} ${s.name}`), h('em', null, say('common.level', { n: s.level })), svg(iconOf('mark.right')));
      b.addEventListener('click', () => pressStack(s.id), { signal });
      return b;
    }))];
  };
  const lastFight = (): HTMLElement[] => { const a = view.after, list = (people: readonly { name: string; bodies: number }[]) => both(people.map(p => `${p.bodies} ${p.name}`), say); return a && (a.fell.length || a.left.length) ? [h('div', { class: 'last-fight' }, h('h3', null, say('people.lastFight')), ...(a.fell.length ? [h('p', null, h('b', null, say('people.fell')), ` ${list(a.fell)}`)] : []), ...(a.left.length ? [h('p', null, h('b', null, say('people.left')), ` ${list(a.left)}`)] : []))] : []; };
  let of = '';
  const drawSide = (fresh: boolean) => {
    const s = chosen?.on === 'stack' ? find(chosen.id) : undefined, l = chosen?.on === 'tent' ? view.others.find(x => x.id === (chosen as { id: string }).id) : undefined, y = chosen?.on === 'asking' ? view.after?.yielded : undefined, who = chosen?.on === 'leader' ? leader(chosen.id) : undefined, post = chosen?.on === 'post', key = s ? s.id : l ? l.id : y ? 'asking' : who ? who.id : post ? 'post' : '';
    // The same stack keeps the number the player has set, as far as there are still so many.
    if (s) many.of(s.bodies, hand ? hand.bodies : key === of && !fresh ? many.value : s.bodies);
    const held = (root.getRootNode() as ShadowRoot).activeElement, was = held && side.contains(held) ? [...side.querySelectorAll('button, input')].indexOf(held) : -1;
    side.replaceChildren(...(s ? sheetOf(s) : l ? tentSheet(l) : who ? leaderSheet(who) : post ? postSheet() : y ? [welcome(y, view, { say, signal, ask: n => ask({ do: 'legion.accept', give: { bodies: n } }), take: n => void give({ do: 'legion.accept', give: { bodies: n } }), would: v => { would = v; reflect(); } }).root] : [h('p', { class: 'hint' }, say(view.stacks.length ? 'legion.press' : 'legion.alone')), h('p', { class: 'hint' }, say('legion.first')), ...lastFight()]));
    if (was >= 0) [...side.querySelectorAll<HTMLElement>('button, input')][was]?.focus({ preventScroll: true });
    if (key !== of) { of = key; again(side, 'turned'); }
  };

  // ---- those who rest
  const drawTents = () => {
    const touchable = (b: HTMLButtonElement, t: Target) => {
      let touch = false;
      b.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; }, { signal });
      b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch' && hand && !hand.drag) consider(meant(t)); }, { signal });
      b.addEventListener('focus', () => { if (hand && b.matches(':focus-visible')) consider(meant(t)); }, { signal });
      b.addEventListener('pointerleave', () => { if (hand && !hand.drag) consider(null); }, { signal });
      b.addEventListener('click', () => press(t, touch), { signal });
      return b;
    };
    const held = (root.getRootNode() as ShadowRoot).activeElement?.getAttribute('data-tent');
    tents.replaceChildren(...view.others.map(l => touchable(h('button', { type: 'button', class: `tent${chosen?.on === 'tent' && chosen.id === l.id ? ' chosen' : ''}${hand ? (meant({ on: 'tent', id: l.id }) ? ' may' : ' not') : ''}`, 'data-tent': l.id, 'aria-label': `${l.name}: ${l.stacks.map(s => `${s.bodies} ${s.name}`).join(', ')}` }, h('img', { src: url(restingTent(l.stacks.map(s => s.kind), homeOf(l.stacks[0]?.kind ?? '').ink)), alt: '', draggable: 'false' }), h('b', null, l.name), h('em', null, l.stacks.reduce((n, s) => n + s.bodies, 0))), { on: 'tent', id: l.id })),
      ...(view.others.length < view.splitOff ? [touchable(h('button', { type: 'button', class: `tent new${hand ? ' may' : ''}`, 'data-tent': 'new', 'aria-label': say('legion.found') }, h('img', { src: url(restingTent([], '')), alt: '', draggable: 'false' }), h('b', null, say('legion.found'))), { on: 'found' })] : []),
      ...(view.after?.yielded ? [h('button', { type: 'button', class: `tent asking${chosen?.on === 'asking' ? ' chosen' : ''}`, 'data-tent': 'asking', onclick: () => { if (hand) letGo(); choose({ on: 'asking' }); } }, h('img', { src: portraitOf(view.after.yielded.kind, 'enemy'), alt: '', draggable: 'false' }), h('b', null, say('camp.asks', { n: view.after.yielded.bodies })))] : []));
    const news = tents.querySelector<HTMLButtonElement>('.new'); if (news && !hand) news.tabIndex = -1;
    if (held) tents.querySelector<HTMLElement>(`[data-tent="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
  };

  /** The slip that says what an order would change. */
  const tell = (no: string | null) => {
    if (chosen?.on === 'asking' && !no) return;
    const list = no ? [h('li', { class: 'no' }, no)] : changesOf(view, would!, say);
    told.replaceChildren(h('i', { class: 'under', style: `clip-path:${rim(231, 'torn')}` }), h('i', { style: `clip-path:${rim(232)}` }), h('ul', { class: 'shifts' }, ...(list.length ? list : [h('li', { class: 'calm' }, say('legion.same'))])));
    told.classList.add('on');
  };
  /** Everything that follows a look or a thought, without making the page anew. */
  const reflect = () => { parade.eager = lit; parade.chosen = chosen?.on === 'stack' ? chosen.id : null; parade.leader = chosen?.on === 'leader' ? chosen.id : chosen?.on === 'stack' && marches(chosen.id) ? leaderOf(chosen.id).id : null; parade.look(would ?? view); drawField(); drawPosts(); drawLeading(); };
  /** Whom the nights of one more contract kill, as the rules say it of those who march. */
  const drawDoom = () => {
    const names = wounds.hurt.filter(w => w.doomed && view.leaders.some(l => l.id === w.who && l.marches)).map(w => w.name);
    doom.textContent = names.length ? say('bond.doomed', { who: both(names, say) }) : '';
    doom.hidden = !names.length;
  };
  const draw = () => { drawDoom(); drawSide(true); drawTents(); reflect(); };

  // ---- carrying: press, move, let fall
  let pressed: { id: string; x: number; y: number; pointer: number; stack: string } | null = null;
  const under = (e: PointerEvent): Target | null => {
    const el = (root.getRootNode() as ShadowRoot).elementFromPoint(e.clientX, e.clientY), place = el?.closest('[data-place]')?.getAttribute('data-place'), who = el?.closest('[data-leader]')?.getAttribute('data-leader'), tent = el?.closest('[data-tent]')?.getAttribute('data-tent');
    return who ? { on: 'leader', id: who } : place ? { on: 'place', at: Number(place) } : tent === 'new' ? { on: 'found' } : tent && tent !== 'asking' ? { on: 'tent', id: tent } : null;
  };
  main.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || busy || hand) return;
    const el = e.target as Element, at = el.closest('[data-place]')?.getAttribute('data-place'), tent = view.others.find(l => l.id === el.closest('[data-tent]')?.getAttribute('data-tent')), stack = at ? view.stacks[Number(at)]?.id : el.closest('[data-stack]')?.getAttribute('data-stack') ?? (tent?.stacks.length === 1 ? tent.stacks[0]!.id : undefined);
    if (stack) pressed = { id: stack, x: e.clientX, y: e.clientY, pointer: e.pointerId, stack };
  }, { signal });
  root.addEventListener('pointermove', e => {
    const b = root.getBoundingClientRect();
    if (!hand?.drag) stage.lean(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1);
    if (!pressed || e.pointerId !== pressed.pointer) return;
    if (!hand && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 9) {
      const s = find(pressed.stack)!, some = chosen?.on === 'stack' && chosen.id === s.id ? many.value : s.bodies;
      main.setPointerCapture(pressed.pointer); chosen = { on: 'stack', id: s.id }; take(s.id, some, true); sound.play('unfold');
      ghost.replaceChildren(h('img', { src: portraitOf(s.kind, 'warband'), alt: '' }), h('b', null, some)); ghost.style.setProperty('--of', homeOf(s.kind).pale); ghost.classList.add('on');
    }
    if (!hand?.drag) return;
    ghost.style.transform = `translate(${(e.clientX - b.left).toFixed(0)}px,${(e.clientY - b.top).toFixed(0)}px)`;
    if (marches(hand.stack)) parade.hand = { stack: hand.stack, bodies: hand.bodies, at: stage.pick(e.clientX, e.clientY, 0) };
    const t = under(e), o = t && meant(t), key = o ? JSON.stringify(o) : '';
    if (key !== thought) consider(o);
  }, { signal });
  let swallow = false;
  for (const end of ['pointerup', 'pointercancel'] as const) root.addEventListener(end, e => {
    if (!pressed || e.pointerId !== pressed.pointer) return;
    pressed = null;
    if (!hand?.drag) return;
    swallow = true; setTimeout(() => { swallow = false; }, 0);
    ghost.classList.remove('on');
    const t = end === 'pointerup' ? under(e) : null;
    if (t && meant(t)) putDown(t); else letGo();
  }, { signal });
  main.addEventListener('click', e => { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, { signal, capture: true });

  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const now = (root.getRootNode() as ShadowRoot).activeElement as HTMLElement | null, step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0, typed = Number(e.key);
    if (e.key === 'Escape') { if (hand) letGo(); else if (chosen) choose(null); else leave(); }
    else if (step && now?.matches('.spot')) { const row = along.map(i => spots[i]!).filter(b => hand || !b.classList.contains('empty')); row[(row.indexOf(now as HTMLButtonElement) + step + row.length) % row.length]?.focus(); }
    else if (step && now?.matches('.tent')) { const row = [...tents.children] as HTMLElement[]; row[(row.indexOf(now) + step + row.length) % row.length]?.focus(); }
    else if (typed && spots[typed - 1] && now?.tagName !== 'INPUT') spots[typed - 1]!.focus();
    else return;
    e.preventDefault();
  }, { signal });

  // ---- labels follow the scene
  stage.add({ update: () => {
    spots.forEach((b, at) => {
      const p = spotOf(at), low = stage.project(p.clone().setZ(p.z + 0.72)), top = stage.project(p.clone().setY(1.75)), side = stage.project(p.clone().setX(p.x + 0.84)), middle = stage.project(p), half = side.x - middle.x;
      b.style.transform = `translate(${(middle.x - half).toFixed(1)}px,${top.y.toFixed(1)}px)`; b.style.width = `${(half * 2).toFixed(1)}px`; b.style.height = `${Math.max(44, low.y - top.y).toFixed(1)}px`; b.style.zIndex = String(10 + along.indexOf(at));
    });
    posts.forEach((b, i) => {
      const p = i ? postOf(i - 1) : heroAt, low = stage.project(p.clone().setZ(p.z + 0.5)), top = stage.project(p.clone().setY(i ? 1.9 : 2.4)), middle = stage.project(p), half = stage.project(p.clone().setX(p.x + (i ? 0.72 : 1))).x - middle.x;
      b.style.transform = `translate(${(middle.x - half).toFixed(1)}px,${top.y.toFixed(1)}px)`; b.style.width = `${(half * 2).toFixed(1)}px`; b.style.height = `${Math.max(44, low.y - top.y).toFixed(1)}px`; b.style.zIndex = String(20 + i);
    });
  } });
  const watch = new ResizeObserver(frame); watch.observe(root); onLeave(() => watch.disconnect());

  draw();
  await Promise.all([parade.load(camp.hero, view, people), vfx.load()]);
  if (signal.aborted) return;
  drawPosts(); frame();
  stage.start();
  root.classList.add('ready');
  sound.play('unfold');
  await parade.open();
  main.classList.add('in');
}, 'camp');
export default mount;
