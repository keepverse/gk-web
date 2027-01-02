import { cloud, dusk, fern, homeOf, itemImage, meadow, peddlerCards, peddlerCart, pine, portraitOf, ridge, blurred, goodPicture, rimmed } from '#art';
import { bandCss, carrying, comes, daysTold, following, inKind, looksOf, promised, sent, share, storesStrip, told, waited, wants } from '#band';
import { chance, changeLine, defineScreen, groupChanges, h, painted, rim, sheet } from '#kit';
import type { Barter, BurdenView, Commands, MarketView, Place, ThingView, Ways } from '#port';
import css from './market.css?inline';
import { Scale } from './scale.ts';

type Seen = Commands['market.barter']['preview'];
const url = (picture: string) => `data:image/svg+xml,${encodeURIComponent(picture)}`;
const pic = (name: string, src: string, style = '') => h('img', { class: name, src, alt: '', draggable: 'false', style });
const nothing = (): { goods: Record<string, number>; items: string[]; bought: string[]; bodies: Record<string, number>; food: Record<string, number> } => ({ goods: {}, items: [], bought: [], bodies: {}, food: {} });

/** Somebody with a cart, and a real scale between their things and yours. They say what they would take; nothing is reckoned here. */
export const mount = defineScreen(`${bandCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal }) => {
  const [first, hero, burden] = await Promise.all([client.read('market'), client.read('hero'), client.read('burden').catch(() => null)]);
  if (signal.aborted) return;
  let view: MarketView = first, deal = nothing(), /** What was weighed last. */ kept = nothing(), seen: Seen | null = null, lies: BurdenView['ground'] = burden?.ground ?? [], stores = burden?.stores ?? null, busy = false, asked = 0;
  const looks = looksOf([...first.gear.map(g => g.item), ...first.spare.map(s => s.item)]), image = (id: string) => (view.people.some(p => p.kind === id) || seen?.scale.take.some(l => l.id === id && l.id.startsWith('species')) ? portraitOf(id, 'warband') : looks(id));
  const d = chance(19), name = view.peddler.name, empty = () => !Object.keys(deal.goods).length && !deal.items.length && !deal.bought.length && !Object.keys(deal.bodies).length && !Object.keys(deal.food).length;
  const asBarter = (): Barter => ({ give: { goods: { ...deal.goods }, items: [...deal.items] }, take: { items: [...deal.bought], bodies: { ...deal.bodies }, food: { ...deal.food } } });

  // ---- what lies on the scale
  const put = (list: Record<string, number>, id: string, n: number, most: number) => { const now = Math.max(0, Math.min(most, n)); if (now) list[id] = now; else delete list[id]; };
  const toggle = (list: string[], id: string) => { const i = list.indexOf(id); if (i < 0) list.push(id); else list.splice(i, 1); };
  const weigh = async (): Promise<void> => {
    const mine = ++asked;
    const answer = empty() ? null : await client.preview('market.barter', asBarter()).catch((e: unknown) => (e instanceof Error ? e.message : String(e)));
    if (mine !== asked || signal.aborted) return;
    // Without an answer the scale stands as it stood, and so does the deal.
    if (typeof answer === 'string') { deal = structuredClone(kept); refuse(answer); draw(); return; }
    seen = answer; kept = structuredClone(deal);
    const s = answer?.scale;
    if (scale.lay(s?.give ?? [], s?.take ?? [], s?.tips ?? 0, !!s?.level && s.take.length > 0)) sound.play('pan'); else sound.play('rustle');
    draw();
  };
  const change = (how: () => void) => { if (busy || !view.here) return; how(); void weigh(); };
  const refuse = (why: string) => { sound.play('denied'); note.textContent = why; note.classList.add('on'); setTimeout(() => note.classList.remove('on'), 3200); };

  /** The suggestion of the page: a little more of this, or a little less of that. */
  const even = () => change(() => {
    const e = seen?.scale.even;
    if (!e) return;
    for (const t of e.add) if (view.spare.some(x => x.item.id === t.id)) { if (!deal.items.includes(t.id)) deal.items.push(t.id); } else put(deal.goods, t.id, (deal.goods[t.id] ?? 0) + t.n, Infinity);
    for (const t of e.back) if (deal.items.includes(t.id)) toggle(deal.items, t.id); else put(deal.goods, t.id, (deal.goods[t.id] ?? 0) - t.n, Infinity);
  });
  const shake = async () => {
    if (busy || !seen?.scale.level) return;
    busy = true; room.classList.add('agreed'); sound.play('deal'); scale.swing();
    const { now, why } = await sent(client.send('market.barter', asBarter()), () => client.read('market'), view);
    if (signal.aborted) return;
    if (!why && !settings.reducedMotion) {
      const to = (side: string) => room.querySelector(side)!.getBoundingClientRect(), mine = to('.yours'), theirs = to('.keeper');
      const fly = (piece: HTMLElement, b: DOMRect, k: number) => { const a = piece.getBoundingClientRect(); return piece.animate([{}, { translate: `${(b.left + b.width / 2 - a.left) * 0.5}px ${-90 - k * 6}px`, offset: 0.45 }, { translate: `${b.left + b.width / 2 - a.left}px ${b.top + b.height * 0.5 - a.top}px`, scale: '.5', opacity: 0 }], { duration: 720, delay: 180 + k * 32, easing: 'cubic-bezier(.4,0,.5,1)', fill: 'forwards' }).finished; };
      await Promise.all([...scale.pieces('give').map((p, k) => fly(p, theirs, k)), ...scale.pieces('take').map((p, k) => fly(p, mine, k))]);
    }
    // Refused, everything still lies on the scale; unless it was agreed after all, and only the answer was lost.
    if (why) refuse(why);
    if (!why || JSON.stringify(now) !== JSON.stringify(view)) {
      view = now; deal = nothing(); kept = nothing(); seen = null; const after = await client.read('burden').catch(() => null);
      lies = after?.ground ?? []; stores = after?.stores ?? null;
      scale.lay([], [], 0, false); if (!why) sound.play('won');
    }
    busy = false; room.classList.remove('agreed'); draw();
  };

  // ---- yours: how this one takes it, the best first, and how much of it lies on the scale. No amount is told, for nobody knows one.
  const order = new Map([...first.yours].sort((a, b) => b.share - a.share).map((y, i) => [y.id, i]));
  const some = (n: number, less: () => void, more: (() => void) | null, what: string) => h('span', { class: 'some' }, h('button', { type: 'button', 'aria-label': say('market.less', { name: what }), onclick: (e: Event) => { e.stopPropagation(); less(); } }, '\u2212'), h('b', null, n), h('button', { type: 'button', disabled: !more, 'aria-label': say('market.more', { name: what }), onclick: (e: Event) => { e.stopPropagation(); more?.(); } }, '+'));
  const yours = h('section', { class: 'side yours', 'aria-labelledby': 'yours' }), theirs = h('section', { class: 'side theirs', 'aria-labelledby': 'theirs' });
  const papers = (seed: number) => [h('i', { class: 'under', style: `clip-path:${rim(seed, 'torn')}` }), h('i', { style: `clip-path:${rim(seed + 1)}` })];
  const drawYours = () => {
    const now = new Map((seen?.market ?? view).yours.map(y => [y.id, y]));
    const goods = [...view.yours].sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99)).map(y => {
      const on = deal.goods[y.id] ?? 0, left = y.have - on, at = now.get(y.id) ?? y, line = seen?.scale.give.find(l => l.id === y.id), hand = Math.min(at.until, left), whys = at.why.map(w => ({ craved: 'market.craved', enough: 'market.had', tiring: 'market.tiring' } as const)[w]), kind = y.why.find(w => w !== 'tiring') ?? 'plain';
      // A press puts down as many as have the same worth, so that the next press shows a new one.
      const add = () => change(() => put(deal.goods, y.id, on + hand, y.have));
      return h('li', { class: `mine ${kind}${on ? ' on' : ''}${left ? '' : ' none'}` }, h('button', { type: 'button', class: 'give', 'data-give': y.id, disabled: !view.here, 'aria-label': [`${y.have} ${y.name}`, ...whys.map(w => say(w)), say('market.share', { n: at.share }), ...(y.promise ? [waited(y.promise, say)] : [])].join(', '), title: y.promise ? waited(y.promise, say) : null, onclick: add },
        h('span', { class: 'pile' }, h('img', { src: looks(y.id), alt: '', draggable: 'false' }), h('b', null, left)), h('span', { class: 'of' }, h('b', null, y.name), ...whys.map(w => h('em', { class: w === 'market.tiring' ? 'tires' : null }, say(w))), view.after?.craves.some(g => g.id === y.id) ? h('em', { class: 'later' }, say('market.later', { name: view.after.name.split(' ')[0]! })) : null, y.promise ? h('em', { class: 'promised' }, promised(y.promise, say)) : null),
        h('span', { class: 'next' }, left ? share(at.share, say('market.share', { n: at.share })) : null)),
        on ? h('p', { class: 'laid' }, some(on, () => change(() => put(deal.goods, y.id, on - 1, y.have)), left ? () => change(() => put(deal.goods, y.id, on + 1, y.have)) : null, y.name), line?.why.includes('tiring') ? h('em', null, say('market.tiring')) : null) : null);
    });
    const gear = view.spare.map(({ item, share: n }) => { const on = deal.items.includes(item.id); return h('li', { class: `mine gear${on ? ' on none' : ''}` }, h('button', { type: 'button', class: 'give', 'data-give': item.id, disabled: !view.here, 'aria-pressed': String(on), onclick: () => change(() => toggle(deal.items, item.id)) }, h('span', { class: 'pile' }, h('img', { src: looks(item.id), alt: '', draggable: 'false' })), h('span', { class: 'of' }, h('b', null, item.name)), h('span', { class: 'next' }, share(n, say('market.share', { n }))))); });
    const old = yours.querySelector('ul')?.scrollTop ?? 0, held = (root.getRootNode() as ShadowRoot).activeElement?.getAttribute('data-give');
    // How long the band lasts, now and with what lies on the scale.
    const lasts = stores ? storesStrip(stores, say, { then: seen?.burden.stores ?? null }) : null;
    yours.replaceChildren(...papers(271), h('div', null, lasts, h('h2', { id: 'yours' }, say(view.here ? 'market.yours' : 'market.yoursNot')), goods.length || gear.length ? h('ul', null, ...goods, ...gear) : h('p', { class: 'hint' }, say('burden.nothing'))));
    yours.querySelector('ul')?.scrollTo(0, old);
    if (held) yours.querySelector<HTMLElement>(`[data-give="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
  };

  // ---- theirs: gear with what wearing it changes, and people, each with what they would take for it
  const price = (ways: Ways, one: boolean) => h('span', { class: `ways${ways.length ? '' : ' none'}` }, ways.length ? [h('small', null, say(one ? 'market.takeOne' : 'market.take')), ...ways.map((w, i) => h('b', null, i ? say('market.or', { what: inKind(w, say) }) : inKind(w, say)))] : h('small', null, say('market.cannot')));
  const drawTheirs = () => {
    const slots = { Weapon: 'hero.Weapon', Armour: 'hero.Armour', Charm: 'hero.Charm' } as const;
    const gear = view.gear.map(({ item, ways, changes }) => {
      const on = deal.bought.includes(item.id), worn = hero.worn[item.slot], all = groupChanges(changes, hero.skills, null).filter(g => !g.words).flatMap(g => g.lines.map(l => ({ ...l, label: l.name }))), /* The best of it, and everything it costs. */ lines = [...all.filter(l => l.better !== false).slice(0, 3), ...all.filter(l => l.better === false)], rules = item.gifts.filter(g => ['tag', 'trigger', 'action'].includes(g.op)).slice(0, 2);
      return h('li', { class: `ware ${item.rarity}${on ? ' on' : ''}` }, h('button', { type: 'button', class: 'take', 'data-take': item.id, 'aria-pressed': String(on), onclick: () => change(() => toggle(deal.bought, item.id)) },
        h('span', { class: 'medal' }, h('img', { src: itemImage(item), alt: '', draggable: 'false' })), h('span', { class: 'what' }, h('small', null, `${say(`item.${item.rarity}`)} ${say(slots[item.slot])}`, worn ? h('i', null, say('contracts.instead', { item: worn.name })) : null), h('b', null, item.name), ...rules.map(g => h('span', { class: 'rule' }, g.text)), lines.length ? h('span', { class: 'chgs' }, ...lines.map(changeLine)) : rules.length ? null : h('span', null, say('market.changes')), price(ways, false))));
    });
    const people = view.people.map(p => { const on = deal.bodies[p.kind] ?? 0, left = p.bodies - on, add = () => change(() => put(deal.bodies, p.kind, on + 1, p.bodies)); return h('li', { class: `ware folk${on ? ' on' : ''}${left ? '' : ' none'}`, style: `--of:${homeOf(p.kind).pale}` }, h('button', { type: 'button', class: 'take', 'data-take': p.kind, onclick: add }, h('span', { class: 'medal' }, h('img', { src: portraitOf(p.kind, 'warband'), alt: '', draggable: 'false' })), h('span', { class: 'what' }, h('b', null, `${left} ${p.name}`), h('span', null, p.text), price(p.ways, p.bodies > 1))), on ? h('p', { class: 'laid' }, some(on, () => change(() => put(deal.bodies, p.kind, on - 1, p.bodies)), left ? add : null, p.name)) : null); });
    // What everybody needs stands first on the cart.
    const food = view.food.map(f => { const on = deal.food[f.id] ?? 0, left = f.n - on, /* How long what stays on the cart would last. */ days = on ? (seen?.market.food.find(x => x.id === f.id)?.days ?? null) : f.days, add = () => change(() => put(deal.food, f.id, on + 1, f.n)); return h('li', { class: `ware food${on ? ' on' : ''}${left ? '' : ' none'}` }, h('button', { type: 'button', class: 'take', 'data-take': f.id, onclick: add }, h('span', { class: 'medal' }, h('img', { src: looks(f.id), alt: '', draggable: 'false' })), h('span', { class: 'what' }, h('b', null, `${left} ${f.name}`), days === null ? null : h('span', { class: 'lasts' }, say(days === 1 ? 'market.lastsOne' : 'market.lasts', { n: daysTold(days, say) })), price(f.ways, f.n > 1))), on ? h('p', { class: 'laid' }, some(on, () => change(() => put(deal.food, f.id, on - 1, f.n)), left ? add : null, f.name)) : null); });
    const old = theirs.querySelector('ul')?.scrollTop ?? 0, held = (root.getRootNode() as ShadowRoot).activeElement?.getAttribute('data-take');
    theirs.replaceChildren(...papers(281), h('div', null, h('h2', { id: 'theirs' }, say(view.here ? 'market.theirs' : 'market.wants')), !view.here ? h('div', { class: 'unknown' }, wants(view.peddler, say), h('p', { class: 'hint' }, say('market.keep', { n: view.peddler.step })), h('p', { class: 'hint' }, say('market.unknown'))) : food.length || gear.length || people.length ? h('ul', null, ...food, ...gear, ...people) : h('p', { class: 'hint' }, say('market.bought')), view.after ? following(view.after, say) : null));
    theirs.querySelector('ul')?.scrollTo(0, old);
    if (held) theirs.querySelector<HTMLElement>(`[data-take="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
  };

  // ---- between them
  const evenly = sheet({ tag: 'button', seed: 51, corner: 8, className: 'act quiet' }, say('market.even')) as HTMLButtonElement, agree = sheet({ tag: 'button', seed: 52, corner: 9, className: 'act agree' }, say('market.shake')) as HTMLButtonElement, words = h('p', { class: 'words', role: 'status' });
  evenly.addEventListener('click', even, { signal }); agree.addEventListener('click', () => void shake(), { signal });
  const drawMiddle = () => {
    const s = seen?.scale, e = s?.even, list = (t: readonly ThingView[]) => told(t, say), much = (g: BurdenView['ground']) => g.reduce((n, t) => n + t.n, 0), down = s && much(s.ground) > much(lies) ? s.ground : null;
    evenly.disabled = !e; agree.disabled = !s?.level || busy; agree.classList.toggle('ready', s?.stand === 'level' && !busy); evenly.classList.toggle('urged', s?.stand === 'over' && s.take.length > 0);
    const way = e ? say('market.both', { a: [e.add.length ? say('market.add', { what: list(e.add) }) : '', e.back.length ? say('market.takeBack', { what: list(e.back) }) : ''].filter(Boolean).join('. '), b: '' }).trim() : '';
    words.replaceChildren(...(!view.here ? [] : !s ? [say('market.pick')] : [h('b', { class: s.stand === 'level' ? 'good' : 'bad' }, say(!s.take.length ? 'market.nothingFor' : s.level || s.even ? ({ far: 'market.far', nearly: 'market.nearly', level: 'market.agree', over: 'market.over' } as const)[s.stand] : 'market.cannot')), ' ', way, ...(down ? [h('em', null, ' ', say('market.lies', { what: list(down) }))] : []),
      // A word that would be broken is said before the handshake.
      ...s.give.flatMap(l => (l.promise ? [h('em', { class: 'bad' }, ' ', say('market.word', { name: l.name, n: l.promise.n, left: l.promise.n - l.promise.short }))] : []))]));
  };
  const draw = () => { drawYours(); drawTheirs(); drawMiddle(); };

  // ---- the page
  const leave = (place: Place) => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  const back = sheet({ tag: 'button', seed: 5, corner: 8, className: 'act quiet home' }, h('span', null, say(hero.hero.place === 'map' ? 'common.backLand' : 'common.back'))); back.addEventListener('click', () => leave(hero.hero.place), { signal });
  const scale = new Scale(settings.reducedMotion, image, (side, id) => change(() => { if (side === 'give') { if (deal.goods[id]) delete deal.goods[id]; else toggle(deal.items, id); } else if (deal.bodies[id]) delete deal.bodies[id]; else if (deal.food[id]) delete deal.food[id]; else toggle(deal.bought, id); }));
  // They move for as long as the page is open, so they are painted once.
  const paper = (drawing: string, [x, y, w, high]: readonly [number, number, number, number], style = '') => painted(url(rimmed(drawing.replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="${x} ${y} ${w} ${high}" width="${w}" height="${high}"`), '#fdf5e3', 6)), w, high, style);
  const cards = peddlerCards(name).map(c => ({ ...c, ...paper(c.picture, [0, -60, 420, 580], `transform-origin:${((c.pin[0] / 420) * 100).toFixed(1)}% ${(((c.pin[1] + 60) / 580) * 100).toFixed(1)}%`) })), stall = paper(peddlerCart(name, [...view.peddler.craves, ...view.peddler.enough].map(g => goodPicture(g.id))), [-16, -56, 652, 592]), cart = stall.card;
  cards.forEach(c => c.card.classList.add(c.name)); cart.classList.add('cart');
  const keeper = h('div', { class: 'keeper', 'aria-hidden': 'true' }, ...cards.map(c => c.card));
  const layer = (near: number, ...content: HTMLElement[]) => h('div', { class: 'layer', style: `--near:${near}`, 'aria-hidden': 'true' }, ...content), note = h('p', { class: 'note', role: 'alert' });
  const ghost = h('div', { class: 'ghost', 'aria-hidden': 'true' });
  const middle = h('section', { class: 'middle', 'aria-label': say('market.scale') }, ...(view.here ? [cart, keeper, h('i', { class: 'counter' }), scale.root] : [h('div', { class: 'coming', style: `--far:${Math.min(3, view.peddler.fights)}` }, cart, keeper)]), h('div', { class: 'foot' }, words, ...(view.here ? [h('div', null, evenly, agree)] : [])));
  const room = h('main', { class: `room${settings.textScale > 1.15 ? ' large' : ''}${view.here ? '' : ' away'}`, tabindex: '-1' },
    layer(0.15, pic('dusk', url(dusk(d)))), layer(0.3, pic('hills', url(blurred(ridge(d, '#5d4a7a', '#8a73a0', 230, 1), 2)))), layer(0.5, ...[3, 13, 27, 70, 86, 96].map((x, i) => pic('pine', url(blurred(pine(d, '#1f4152', '#477c80'), 2)), `left:${x}%;height:${50 + (i % 3) * 9}%`)), pic('puff', url(cloud(d)), 'left:16%')), layer(0.7, pic('ground', url(meadow(d).replace('<svg', '<svg preserveAspectRatio="none"')))), h('i', { class: 'glow' }),
    h('header', { class: 'top' }, back, h('h1', null, view.here ? say('market.title', { name }) : say('market.titleNot', { name, when: comes(view.peddler, say) })), view.here ? wants(view.peddler, say) : h('span', null)), yours, middle, theirs, layer(2.2, pic('fern', url(blurred(fern(d, '#12283a', '#2b5a62'), 4)), 'left:-5%'), pic('fern', url(blurred(fern(d, '#12283a', '#2b5a62'), 4)), 'right:-5%')), ghost, note);
  draw();
  root.append(room);

  // ---- carried to the scale, which is the same as pressed
  carrying<string>(room, {
    from: t => (view.here && !busy ? t.closest('[data-give]')?.getAttribute('data-give') ?? t.closest('[data-take]')?.getAttribute('data-take') ?? null : null),
    lift: id => { ghost.replaceChildren(h('img', { src: image(id), alt: '' })); ghost.classList.add('on'); ghost.dataset['id'] = id; sound.play('lift'); },
    move: e => { const b = root.getBoundingClientRect(); ghost.style.transform = `translate(${(e.clientX - b.left).toFixed(0)}px,${(e.clientY - b.top).toFixed(0)}px)`; },
    drop: e => { ghost.classList.remove('on'); const id = ghost.dataset['id']!, on = e && (root.getRootNode() as ShadowRoot).elementFromPoint(e.clientX, e.clientY)?.closest('.middle'); if (on) room.querySelector<HTMLButtonElement>(`[data-give="${CSS.escape(id)}"], [data-take="${CSS.escape(id)}"]`)?.click(); },
  }, signal);
  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const now = (root.getRootNode() as ShadowRoot).activeElement as HTMLElement | null, list = now ? [...(now.closest('.side')?.querySelectorAll<HTMLElement>('.give, .take') ?? [])] : [], at = now ? list.indexOf(now) : -1, step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (e.key === 'Escape') { if (!empty() && !busy) { deal = nothing(); void weigh(); } else leave(hero.hero.place); }
    else if (step && at >= 0) list[(at + step + list.length) % list.length]!.focus();
    else if (e.key === 'e' || e.key === 'E') even();
    else return;
    e.preventDefault();
  }, { signal });

  let px = 0, py = 0, tx = 0, ty = 0, was = performance.now();
  const tick = (now: number) => {
    if (signal.aborted) return;
    scale.update(Math.min(50, now - was) / 1000); was = now;
    if (Math.abs(tx - px) + Math.abs(ty - py) > 0.004) { px += (tx - px) * 0.1; py += (ty - py) * 0.1; room.style.setProperty('--px', px.toFixed(3)); room.style.setProperty('--py', py.toFixed(3)); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  if (!settings.reducedMotion) room.addEventListener('pointermove', e => { const b = room.getBoundingClientRect(); tx = ((e.clientX - b.left) / b.width) * 2 - 1; ty = ((e.clientY - b.top) / b.height) * 2 - 1; }, { signal });
  await Promise.all([stall.ready, ...cards.map(c => c.ready), ...[...room.querySelectorAll('img')].map(i => i.decode().catch(() => undefined))]);
  if (signal.aborted) return;
  root.classList.add('ready');
  sound.play('unfold');
  room.focus({ preventScroll: true });
});
export default mount;
