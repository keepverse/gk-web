import { blot, figureOf, homeOf, iconOf, portraitOf, puff, rungArtOf, rungSeal, soul, star } from '#art';
import { defineScreen, elementOf, h, rim, sheet, svg } from '#kit';
import { changesOf, peopleCss, stepper, warning } from '#people';
import type { AltarView, BodyOffer, LegionView, PersonView } from '#port';
import { seen, Stage, Vfx, type View, type Window } from '#stage';
import type { Vector3 } from 'three';
import css from './altar.css?inline';
import { Gate, seenFrom } from './gate.ts';

const PITCH = 0.17;
/** 14000 is read more easily with a gap. */
const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const percent = (n: number) => `${n < 10 ? Math.round(n * 10) / 10 : Math.round(n)}%`;

/** Where the dead answer. Souls of those who fell call people with a name, or bodies for the line. */
export const mount = defineScreen(`${peopleCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' });
  root.append(scene, h('div', { class: 'cover' }, h('h2', null, say('common.loading'))));
  const [first, band] = await Promise.all([client.read('altar'), client.read('legion').catch(() => null)]);
  if (signal.aborted) return;
  let view: AltarView = first, legion: LegionView | null = band, busy = false, came: readonly PersonView[] = [], who: string | null = null, kind: string | null = null, lastCall: { rite: string; count: 1 | 10 } | null = null, asked = 0;
  const rungs = () => [...view.rungs].reverse().map(r => r.id);

  // ---- the page
  const main = h('main', { class: `yard${settings.textScale > 1.12 ? ' large' : ''}` }), side = h('div', { class: 'side-on' }), aside = h('aside', { class: 'side' }, h('i', { class: 'under', style: `clip-path:${rim(321, 'torn')}` }), h('i', { style: `clip-path:${rim(322)}` }), side);
  const count = h('b', null, ''), purse = h('p', { class: 'purse', role: 'status' }, svg(soul()), h('span', null, count)), said = h('p', { class: 'said' }), names = h('ul', { class: 'fallen' }), met = h('div', { class: 'met', role: 'group', 'aria-label': say('altar.came') }), note = h('p', { class: 'note', role: 'alert' });
  const offers = h('div', { class: 'offers', role: 'group', 'aria-label': say('altar.bodies') }), strip = h('div', { class: 'strip' }, h('h2', null, say('altar.bodies')), offers), skip = h('button', { type: 'button', class: 'skip' }, say('altar.skip'));
  const back = h('button', { type: 'button', class: 'round-act', 'aria-label': say('common.back'), onclick: () => leave() }, svg(iconOf('mark.left')));
  const leave = () => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place: 'camp' }); };
  main.append(h('header', { class: 'head' }, back, h('h1', null, say('altar.title')), purse), said, names, met, aside, strip, note, skip);
  root.append(main);

  const stage = new Stage(scene, settings, { y: 1.9, near: 0.5, pitch: PITCH });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), gate = stage.add(new Gate(stage, vfx, sound));

  // ---- the eye
  let looks: Parameters<typeof seenFrom>[0] = 'gate';
  /** The closest view from low down that has all points in a part of the picture. */
  const close = (points: readonly Vector3[], w: Window, aspect: number): Partial<View> => {
    const v = { x: 0, y: 1.9, z: 0, near: 0.5, pitch: PITCH };
    for (let n = 0; n < 16; n++) {
      const at = seen(points, v, aspect, stage.camera.fov), xs = at.map(p => p.x), ys = at.map(p => p.y), tall = 61 * v.near * Math.max(1, 1.62 / aspect) * Math.tan((stage.camera.fov * Math.PI) / 360), [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      v.x += ((l + r) / 2 - (w.left + w.right) / 2) * tall * aspect; v.y -= ((t + b) / 2 - (w.top + w.bottom) / 2) * tall;
      v.near *= Math.max((r - l) / (w.right - w.left), (b - t) / (w.bottom - w.top));
    }
    return v;
  };
  const frame = () => {
    const wide = Math.max(1, root.clientWidth), high = Math.max(1, root.clientHeight), free = looks === 'call' ? 0.99 : aside.offsetLeft / wide - 0.01;
    stage.rest(close(seenFrom(looks, came.some(p => figureOf(p.kind).grand > 1)), { left: 0.01, right: free, top: looks === 'call' ? 0.04 : looks === 'gate' ? 0.1 : 0.06, bottom: looks === 'gate' ? (strip.offsetTop - said.offsetHeight - (names.firstElementChild instanceof HTMLElement ? names.firstElementChild.offsetHeight * (names.classList.contains('crowd') ? 2 : 1) + 8 : 0)) / high : looks === 'call' ? 0.96 : 0.87 }, wide / high));
  };
  const look = (at: typeof looks) => { looks = at; frame(); };

  // ---- words that stand still
  const tell = (error: unknown) => { sound.play('denied'); note.textContent = error instanceof Error ? error.message : String(error); note.classList.remove('on'); void note.offsetWidth; note.classList.add('on'); };
  let shown = first.souls;
  /** The purse runs to its new number, so that the eye sees souls leave. */
  const pay = (to: number) => { const from = shown; shown = to; void stage.clock.tween(900, k => { count.textContent = grouped(Math.round(from + (to - from) * k)); }); };

  // ---- the rites and who may hear them
  const riteOf = (r: AltarView['rites'][number]) => {
    const act = (n: 1 | 10, price: number, text: string) => { const short = price - view.souls, b = sheet({ tag: 'button', seed: 330 + n + price, corner: 8, className: `act call${n === 10 ? ' ten' : ''}` }, h('b', null, text), h('span', { class: 'price' }, svg(soul()), grouped(price))) as HTMLButtonElement; b.disabled = short > 0; b.addEventListener('click', () => void call(r.id, n), { signal }); return h('div', { class: 'call-box' }, b, short > 0 ? h('small', { class: 'short' }, say('altar.short', { n: grouped(short) })) : null); };
    return h('section', { class: 'rite' }, h('h3', null, r.name), h('p', null, r.element ? h('b', { class: 'element', style: `--el:${elementOf([r.element]).ink}` }, svg(iconOf('', [r.element])), say('altar.leans', { element: r.element }), r.turns !== null ? h('i', null, `, ${r.turns > 1 ? say('altar.turns', { n: r.turns }) : say('altar.turnsNext')}`) : '') : r.text), h('div', { class: 'calls' }, act(1, r.one, say('altar.one')), act(10, r.ten, say('altar.ten'))));
  };
  const chances = () => h('section', { class: 'chances' }, h('h3', null, say('altar.chances')), h('ul', null, ...view.rungs.map(r => h('li', { style: `--rung:${rungArtOf(r.id).ink}` }, svg(rungSeal(r.id), 'seal'), h('div', { class: 'rung' }, h('b', null, r.id), h('span', { class: 'who' }, ...r.kinds.map(k => h('img', { src: portraitOf(k.kind, 'warband'), alt: k.name, title: `${k.name}. ${k.text}`, style: `--of:${homeOf(k.kind).pale}` })))),
    h('strong', null, percent(r.each)), r.sureIn !== null ? h('em', null, r.sureIn > 1 ? say('altar.sure', { n: r.sureIn }) : say('altar.sureNext')) : null))));
  const drawRites = () => [...view.rites.map(riteOf), chances()];

  // ---- bodies for the line
  const many = stepper(say, signal, () => foresee());
  const answer = h('ul', { class: 'shifts', 'aria-live': 'polite' }), take = sheet({ tag: 'button', seed: 351, corner: 9, className: 'act call' }) as HTMLButtonElement, price = h('span', { class: 'price' }), what = h('b', null);
  take.querySelector('.sheet-on')!.append(what, price);
  take.addEventListener('click', () => void buy(), { signal });
  const offerOf = (k: string | null) => view.bodies.find(b => b.kind === k) ?? null;
  /** Who would obey less for it is told before it is paid. */
  const foresee = () => {
    const o = offerOf(kind), n = many.value, mine = ++asked;
    if (!o) return;
    what.textContent = say('altar.take', { n, name: o.name }); price.replaceChildren(svg(soul()), grouped(o.price * n));
    void client.preview('altar.bodies', { species: o.kind, bodies: n }, 'legion').then(then => {
      if (mine !== asked || signal.aborted || !legion) return;
      const list = changesOf(legion, then, say, 5), loud = warning(then, say);
      take.disabled = false; answer.replaceChildren(...(loud && loud !== warning(legion, say) ? [h('li', { class: 'no loud' }, loud)] : []), ...(list.length ? list : [h('li', { class: 'calm' }, say('altar.obey'))]));
    }, (e: unknown) => { if (mine !== asked || signal.aborted) return; take.disabled = true; answer.replaceChildren(h('li', { class: 'no' }, e instanceof Error ? e.message : String(e))); });
  };
  const buy = async () => {
    const o = offerOf(kind);
    if (busy || !o) return;
    busy = true;
    try { view = await client.send('altar.bodies', { species: o.kind, bodies: many.value }); legion = await client.read('legion').catch(() => legion); } catch (e) { busy = false; tell(e); return; }
    if (signal.aborted) return;
    busy = false; sound.play('sap'); pay(view.souls); void gate.flare(); draw();
  };
  /** One of them gets a name: it is a call too, and only the one who comes is known. */
  const raise = async (o: BodyOffer) => {
    const stack = legion?.stacks.find(s => s.kind === o.kind);
    if (busy || !stack) return;
    await meet(async () => { const p = await client.send('altar.promote', { stack: stack.id }); return { came: [p], altar: await client.read('altar') }; });
  };
  const drawBodies = (o: BodyOffer) => {
    const p = view.promotions.find(x => x.kind === o.kind), most = Math.max(1, Math.floor(view.souls / o.price)), cost = p?.price ?? 0, up = h('button', { type: 'button', class: 'deed', onclick: () => void raise(o) }, svg(iconOf('mark.rein')), h('span', null, say('altar.raise')), p ? h('span', { class: 'price' }, svg(soul()), grouped(cost)) : null);
    up.disabled = !p || cost > view.souls;
    many.of(most, Math.min(most, many.value));
    return [h('button', { type: 'button', class: 'to-rites', onclick: () => { kind = null; sound.play('hover'); draw(); } }, svg(iconOf('mark.left')), say('altar.rites')),
      h('header', { class: 'who-is', style: `--of:${homeOf(o.kind).pale}` }, h('img', { src: portraitOf(o.kind, 'warband'), alt: '' }), h('div', null, h('h2', null, o.name), h('p', null, `${say('altar.each', { n: grouped(o.price) })}. ${say('altar.have', { n: o.have })}.`))), many.root, answer, take,
      h('section', { class: 'raise' }, up, h('p', null, p ? say('altar.raiseWhy', { name: o.name }) : say('altar.raiseNone')), p && cost > view.souls ? h('small', { class: 'short' }, say('altar.short', { n: grouped(cost - view.souls) })) : null)];
  };

  // ---- who came
  const marching = () => new Set(legion?.leaders.filter(l => l.marches).map(l => l.id) ?? []);
  const drawCard = (p: PersonView) => {
    const art = rungArtOf(p.rarity ?? ''), name = h('input', { type: 'text', maxlength: 24, autocomplete: 'off', spellcheck: 'false', value: p.name, 'aria-label': say('altar.name') }), species = view.rungs.flatMap(r => r.kinds).find(k => k.kind === p.kind), on = marching().has(p.id), others = came.length > 1;
    const write = async () => { const text = name.value.trim(); if (!text || text === p.name) { name.value = p.name; return; } try { const all = await client.send('person.name', { who: p.id, name: text }); came = came.map(c => all.find(x => x.id === c.id) ?? c); gate.renamed(all); sound.play('rustle'); drawMet(); } catch (e) { name.value = p.name; tell(e); } };
    name.addEventListener('change', () => void write(), { signal }); name.addEventListener('keydown', e => { if (e.key === 'Enter') name.blur(); e.stopPropagation(); }, { signal });
    const march = sheet({ tag: 'button', seed: 361, corner: 8, className: `act${on ? ' quiet' : ''} marches` }, on ? say('altar.marches') : say('altar.march')) as HTMLButtonElement, places = h('small', { class: 'places', role: 'status' }), camp = sheet({ tag: 'button', seed: 362, corner: 8, className: 'act quiet' }, others ? say('altar.allCamp') : on ? say('altar.goOn') : say('altar.camp')) as HTMLButtonElement;
    march.disabled = on;
    const beside = legion ? [Math.max(0, marching().size - 1), legion.commanders] as const : null;
    if (beside) places.textContent = say('altar.places', { n: beside[0], max: beside[1] });
    if (!on) void client.preview('legion.station', { who: p.id, marches: true }).catch((e: unknown) => { if (who === p.id) { march.disabled = true; places.textContent = e instanceof Error ? e.message : String(e); places.classList.add('no'); } });
    march.addEventListener('click', () => void (async () => { if (busy) return; busy = true; try { legion = await client.send('legion.station', { who: p.id, marches: true }); } catch (e) { busy = false; tell(e); return; } busy = false; sound.play('turn'); gate.greet(p.id); draw(); })(), { signal });
    camp.addEventListener('click', () => void part(), { signal });
    const again = lastCall && view.rites.find(r => r.id === lastCall!.rite), cost = again && lastCall ? (lastCall.count === 10 ? again.ten : again.one) : Infinity;
    return [h('header', { class: `card-head${p.shining ? ' shines' : ''}`, style: `--rung:${art.ink};--of:${homeOf(p.kind).pale}` }, h('img', { src: portraitOf(p.kind, 'warband'), alt: '' }), h('div', null, h('p', { class: 'rung' }, svg(rungSeal(p.rarity ?? '')), h('b', null, p.rarity ?? ''), p.shining ? h('em', null, say('altar.shining')) : null), h('label', { class: 'name' }, name, svg(iconOf('mark.pen'))), h('p', { class: 'kind' }, `${species?.name ?? ''}, ${say('common.level', { n: p.level })}`))),
      species ? h('p', { class: 'does' }, species.text) : null, h('ul', { class: 'traits' }, ...p.traits.map(t => h('li', null, h('b', null, t.name), t.text))), h('div', { class: 'ways' }, places, march, camp), again && cost <= view.souls ? h('button', { type: 'button', class: 'deed', onclick: () => void part().then(() => lastCall && call(lastCall.rite, lastCall.count)) }, svg(soul()), h('span', null, `${say('altar.again')} (${say(lastCall!.count === 10 ? 'altar.ten' : 'altar.one').toLowerCase()})`), h('span', { class: 'price' }, grouped(cost))) : null].filter(n => n !== null);
  };
  /** A name under everybody who came. */
  const drawMet = () => { const on = marching(); met.replaceChildren(...came.map(p => h('button', { type: 'button', class: `one${p.id === who ? ' chosen' : ''}${p.shining ? ' shines' : ''}${on.has(p.id) ? ' marching' : ''}`, 'data-who': p.id, style: `--rung:${rungArtOf(p.rarity ?? '').ink}`, 'aria-pressed': p.id === who, onclick: () => choose(p.id), onpointerenter: () => { gate.eager = p.id; }, onpointerleave: () => { gate.eager = null; } }, svg(rungSeal(p.rarity ?? '')), h('b', null, p.name), on.has(p.id) ? svg(iconOf('mark.rein')) : null))); };
  const choose = (id: string) => { if (busy || who === id) return; who = id; gate.chosen = id; gate.greet(id); sound.play('select'); draw(); met.querySelector<HTMLElement>(`[data-who="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); };

  const call = (rite: string, n: 1 | 10) => { lastCall = { rite, count: n }; return meet(() => client.send('altar.call', { rite, count: n })); };
  /** Everything else steps back, and somebody comes. */
  const meet = async (ask: () => Promise<{ came: readonly PersonView[]; altar: AltarView }>) => {
    if (busy) return;
    busy = true;
    let now: { came: readonly PersonView[]; altar: AltarView };
    try { now = await ask(); } catch (e) { busy = false; tell(e); return; }
    if (signal.aborted) return;
    const order = rungs();
    view = now.altar; kind = null; main.classList.add('calling'); look('call'); pay(view.souls);
    skip.focus({ preventScroll: true });
    await gate.call(now.came, order, () => { came = now.came; look(came.length > 1 ? 'ten' : 'came'); });
    legion = await client.read('legion').catch(() => legion);
    if (signal.aborted) return;
    came = now.came; who = [...came].sort((a, b) => order.indexOf(b.rarity ?? '') - order.indexOf(a.rarity ?? '') || Number(b.shining) - Number(a.shining))[0]!.id; gate.chosen = came.length > 1 ? who : null;
    busy = false; main.classList.remove('calling'); main.classList.add('meeting'); draw(); look(came.length > 1 ? 'ten' : 'came');
    side.querySelector<HTMLElement>('.act:not(:disabled)')?.focus({ preventScroll: true });
  };
  const part = async () => {
    if (busy || !came.length) return;
    busy = true; sound.play('rustle');
    const on = marching();
    came = []; who = null; main.classList.remove('meeting'); busy = false; draw(); look('gate');
    busy = true; await gate.dismiss(view, on); busy = false;
    drawFallen();
  };
  skip.addEventListener('click', () => gate.hurry(), { signal });
  main.addEventListener('pointerdown', () => { if (main.classList.contains('calling')) gate.hurry(); }, { signal });

  // ---- the fallen, by name and number, and the kinds that can be called
  const drawFallen = () => {
    said.textContent = view.last.length ? say('altar.fallen') : view.bodies.length ? say('altar.known') : say('altar.nobody');
    names.replaceChildren(...(view.last.length ? view.last.map(t => h('li', null, h('b', null, t.bodies), h('span', null, t.name), h('em', null, svg(soul()), t.souls))) : []));
    names.classList.toggle('crowd', gate.waiting > 6);
  };
  const drawOffers = () => offers.replaceChildren(...view.bodies.map(b => h('button', { type: 'button', class: `offer${b.kind === kind ? ' chosen' : ''}${b.price > view.souls ? ' dear' : ''}`, 'aria-pressed': b.kind === kind, 'aria-label': `${b.name}. ${say('altar.each', { n: b.price })}. ${say('altar.have', { n: b.have })}`, style: `--of:${homeOf(b.kind).pale}`, onclick: () => { if (busy) return; kind = kind === b.kind ? null : b.kind; sound.play('select'); many.of(1, 1); draw(); if (kind) foresee(); } },
    h('img', { src: portraitOf(b.kind, 'warband'), alt: '', draggable: 'false' }), h('b', null, b.name), h('span', { class: 'price' }, svg(soul()), grouped(b.price)), b.have ? h('em', null, b.have) : null)));
  const draw = () => {
    const p = came.find(c => c.id === who), o = offerOf(kind), held = (root.getRootNode() as ShadowRoot).activeElement, had = !!held && side.contains(held);
    side.replaceChildren(...(p ? drawCard(p) : o ? drawBodies(o) : drawRites())); side.scrollTop = 0;
    // Who pressed a thing that is gone now stands at the next one.
    if (had) (side.querySelector<HTMLElement>('.ways .act:not(:disabled), .act:not(:disabled)') ?? back).focus({ preventScroll: true });
    if (o && !p) foresee();
    drawOffers(); drawMet(); count.textContent ||= grouped(view.souls); strip.hidden = !view.bodies.length;
  };

  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (main.classList.contains('calling')) { if (['Escape', ' ', 'Enter'].includes(e.key)) { gate.hurry(); e.preventDefault(); } return; }
    const now = (root.getRootNode() as ShadowRoot).activeElement as HTMLElement | null, step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, row = now?.closest('.met, .offers');
    if (e.key === 'Escape') { if (came.length) void part(); else if (kind) { kind = null; draw(); } else leave(); }
    else if (step && row && now) {
      const all = ([...row.children] as HTMLElement[]).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left), next = all[(all.indexOf(now) + step + all.length) % all.length]!;
      if (row === met) choose(next.dataset.who!); else next.focus();
    } else return;
    e.preventDefault();
  }, { signal });
  root.addEventListener('pointermove', e => { const b = root.getBoundingClientRect(); stage.lean((((e.clientX - b.left) / b.width) * 2 - 1) * 0.6, (((e.clientY - b.top) / b.height) * 2 - 1) * 0.6); }, { signal });

  // ---- names follow the scene
  stage.add({ update: () => {
    const foot = stage.project(gate.foot); said.style.transform = `translate(-50%,0) translate(${foot.x.toFixed(1)}px,${foot.y.toFixed(1)}px)`;
    gate.slots().forEach((p, i) => { const at = stage.project(p), li = names.children[i] as HTMLElement | undefined; if (li) li.style.transform = `translate(-50%,0) translate(${at.x.toFixed(1)}px,${(at.y + said.offsetHeight + 3 + (names.classList.contains('crowd') && i % 2 ? li.offsetHeight + 2 : 0)).toFixed(1)}px)`; });
    for (const b of met.children as HTMLCollectionOf<HTMLElement>) { const p = gate.place(b.dataset.who!); if (!p) continue; const back_ = came.length > 1 && p.foot.z < 1.8, at = stage.project(back_ ? p.head : p.foot); b.style.transform = `translate(-50%,${back_ ? '-100%' : '0'}) translate(${at.x.toFixed(1)}px,${(at.y + (back_ ? -4 : 6)).toFixed(1)}px)`; }
  } });
  const watch = new ResizeObserver(frame); watch.observe(root); onLeave(() => watch.disconnect());

  draw();
  await Promise.all([gate.load(view), vfx.load()]);
  if (signal.aborted) return;
  drawFallen(); frame();
  stage.start();
  root.classList.add('ready');
  sound.play('unfold');
  await gate.open();
  main.classList.add('in');
}, 'camp');
export default mount;
