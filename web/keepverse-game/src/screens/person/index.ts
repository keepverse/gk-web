import { along, armed, blot, cord, homeOf, iconOf, portraitOf, puff, rungArtOf, rungSeal, soul, star, type Hang } from '#art';
import { bandCss, poolBars } from '#band';
import { defineScreen, grouped, h, svg, type Cue } from '#kit';
import { ailment, deedsOf, intoThem, kindNameOf, knotsOf, pactOf, peopleCss, readBond, starsOf, type Bond, woundOf } from '#people';
import type { Commands, LegionView, PactsView, PersonView, Place } from '#port';
import { Stage, Vfx } from '#stage';
import css from './person.css?inline';
import { Fireside, SEEN } from './fireside.ts';
import { choosing, glowOf, lentBy, standing } from './patron.ts';

type Deed = 'pact.ritual' | 'pact.bind' | 'pact.release' | 'wound.tend' | 'legion.station' | 'person.lock' | 'patron.name' | 'patron.free';

/** Somebody at the fire: who they are, what ails them, what they did, and the cord between you, which is plaited as far as they trust you. */
export const mount = defineScreen(`${peopleCss}\n${bandCss}\n${css}`, async ({ root, client, of, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' }), cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading')));
  root.append(scene, cover);
  const [first, band, ties, altar, behind, pressed] = await Promise.all([client.read('people'), client.read('legion').catch(() => null), readBond(client), client.read('altar').catch(() => null), client.read('patron').catch(() => null), client.read('fusion').catch(() => null)]);
  if (signal.aborted) return;
  const forged = pressed?.people.find(p => p.who === of);
  let patron = behind, choosesPatron = false;
  let people: readonly PersonView[] = first, legion: LegionView | null = band, bond: Bond = ties, souls = altar?.souls ?? 0, busy = false, sure = false;
  const id = people.some(p => p.id === of) ? of! : people[0]!.id, hero = people[0]!, isHero = id === hero.id, me = () => people.find(p => p.id === id)!;
  const kindName = kindNameOf(altar, me().kind), rungName = altar?.rungs.find(r => r.id === me().rarity)?.name ?? '', order = [...people].sort((a, b) => Number(b.marches) - Number(a.marches));

  const stage = new Stage(scene, settings, SEEN);
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), fire = stage.add(new Fireside(stage, vfx, me().kind)), outfit = () => ({ ...me().worn, wound: woundOf(bond, id)?.tier ?? 0 });

  // ---- the page
  const main = h('main', { class: `talk${settings.textScale > 1.12 ? ' large' : ''}` }), rope = svg('<svg xmlns="http://www.w3.org/2000/svg" class="rope"></svg>'), knots = h('div', { class: 'knots', role: 'img' }), palm = h('div', { class: 'palm' }, h('img', { src: portraitOf(armed(hero.kind), 'warband'), alt: hero.name })), side = h('div', { class: 'side', 'aria-live': 'polite' }), note = h('p', { class: 'note', role: 'alert' });
  const leave = (place: Place) => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  const step = (by: number, icon: string) => { const p = order[(order.findIndex(x => x.id === id) + by + order.length) % order.length]!; return h('button', { type: 'button', class: 'round-act', 'aria-label': p.name, title: p.name, onclick: () => leave(`person/${p.id}`) }, svg(iconOf(icon))); };
  main.append(h('nav', { class: 'head' }, h('button', { type: 'button', class: 'round-act', 'aria-label': say('hero.people'), onclick: () => leave('people') }, svg(iconOf('mark.left'))), h('span', null, say('hero.people'))), ...(isHero ? [] : [rope as unknown as HTMLElement, knots, palm]), side, ...(order.length > 1 ? [h('nav', { class: 'others' }, step(-1, 'mark.left'), step(1, 'mark.right'))] : []), note);
  root.append(main);

  // ---- the cord
  let hang: Hang = { from: [0, 0], to: [1, 1], sag: 0 }, shown = (pactOf(bond, id)?.loyalty ?? 0) / (pactOf(bond, id)?.most ?? 1), would: number | null = null, thick = 7;
  const drawCord = () => {
    const pact = pactOf(bond, id);
    if (!pact || isHero) return;
    const ties = knotsOf(bond.pacts, pact).map(k => ({ ...k, tied: shown >= k.at - 1e-6 })), to = Math.max(shown, would ?? 0);
    rope.innerHTML = cord(hang, { plaited: shown, would: to, knots: ties, thick });
    knots.replaceChildren(...ties.map(k => { const [x, y] = along(hang, k.at); return h('b', { class: k.tied ? 'tied' : to >= k.at ? 'near' : null, style: `left:${x.toFixed(0)}px;top:${y.toFixed(0)}px` }, k.name); }));
    knots.setAttribute('aria-label', `${say('bond.cord')}: ${pact.rank ?? say('bond.refuses')}, ${pact.loyalty} / ${pact.most}`);
    rope.classList.toggle('slack', !pact.bound || pact.refuses);
  };
  const lay = () => {
    const wide = root.clientWidth, high = root.clientHeight, hand = stage.project(fire.hand), end = palm.offsetLeft + palm.offsetWidth * 0.3;
    hang = { from: [hand.x, hand.y], to: [Math.max(hand.x + 60, end), palm.offsetTop + palm.offsetHeight * 0.45], sag: high * 0.1 }; thick = Math.max(4.5, high * 0.0105);
    rope.setAttribute('viewBox', `0 0 ${wide} ${high}`); drawCord();
  };
  /** The strands are plaited further, or come apart. */
  const plait = (to: number): Promise<void> => { const from = shown; would = null; return stage.clock.tween(1100, k => { shown = from + (to - from) * k; drawCord(); }); };

  // ---- what can be done for them
  const tell = (e: unknown) => { sound.play('denied'); note.textContent = e instanceof Error ? e.message : String(e); note.classList.remove('on'); void note.offsetWidth; note.classList.add('on'); };
  const send = async <C extends Deed>(what: C, give: Commands[C]['give'], cue: Cue): Promise<boolean> => {
    if (busy) return false;
    busy = true;
    const before = pactOf(bond, id);
    try { await client.send(what, give); [people, legion, bond, patron, souls] = await Promise.all([client.read('people'), client.read('legion').catch(() => legion), readBond(client), client.read('patron').catch(() => patron), client.read('altar').then(a => a.souls, () => souls)]); } catch (e) { busy = false; tell(e); return false; }
    busy = false;
    if (signal.aborted) return false;
    sound.play(cue); draw(); fire.nod(); fire.away(!!pactOf(bond, id)?.refuses);
    const now = pactOf(bond, id);
    if (what === 'wound.tend') void fire.wear(me().kind, outfit());
    if (now && before && now.loyalty !== before.loyalty) void plait(now.loyalty / now.most).then(() => { if (now.rank !== before.rank) { sound.play('bloom'); vfx.sparks(fire.hand, '#ffe08a', 40, 1.2); } });
    return true;
  };
  const act = (text: string, what: string | null, icon: Node | null, price: number | null, run: () => void, look?: (on: boolean) => void, main_ = false): HTMLElement => {
    const b = h('button', { type: 'button', class: `do${main_ ? ' main' : ''}`, onclick: run }, icon, h('span', null, h('b', null, text), what ? h('small', null, what) : null), price !== null ? h('em', { class: 'price' }, svg(soul()), grouped(price)) : null);
    b.disabled = price !== null && price > souls;
    if (look) { for (const on of ['pointerenter', 'focus'] as const) b.addEventListener(on, () => look(true), { signal }); for (const off of ['pointerleave', 'blur'] as const) b.addEventListener(off, () => look(false), { signal }); }
    return b;
  };
  /** How much further a rite would plait the cord, as the rules say it. */
  const foresee = (on: boolean) => {
    if (!on) { would = null; drawCord(); return; }
    void client.preview('pact.ritual', { who: id }).then((then: PactsView) => { const p = then.people.find(x => x.who === id); if (p && !signal.aborted && !busy) { would = p.loyalty / p.most; drawCord(); } }, () => undefined);
  };
  /** Who stands behind the hero is a shadow on the cloth of the tent; whoever is only looked at is a fainter one. */
  const shadow = (who: string | null, sure_ = true) => { const l = patron?.lends.find(x => x.who === who), p = people.find(x => x.id === who); void fire.behind(l && p ? { kind: p.kind, glow: glowOf(l) } : null, sure_); };
  const name_ = (who: string) => { choosesPatron = false; void send('patron.name', { who }, 'crown').then(done => { if (done) { shadow(who); vfx.sparks(fire.hand, '#ffe08a', 24, 1); } else { draw(); shadow(patron?.who ?? null); } }); };
  const free = () => void send('patron.free', null, 'rustle').then(done => { if (done) shadow(null); });
  let wont: ReadonlyMap<string, string> = new Map();
  const choose = async (on: boolean) => {
    // Who would not is asked of the rules, each by name.
    if (on && patron) wont = new Map((await Promise.all(patron.lends.map(l => client.preview('patron.name', { who: l.who }).then(() => null, (e: unknown) => [l.who, e instanceof Error ? e.message : String(e)] as const)))).filter(x => x !== null));
    if (signal.aborted) return;
    choosesPatron = on; sound.play(on ? 'unfold' : 'rustle'); draw(); if (!on) shadow(patron?.who ?? null); side.querySelector<HTMLElement>(on ? '.lender' : '.behind .do')?.focus({ preventScroll: true });
  };
  const over = !!ties.wounds.over;
  /** What one body of theirs has left of what it spends, as their own sheet tells it. */
  const spent = await client.read(isHero ? 'hero' : `hero/${id}`).then(s => s.pools, () => []);
  if (signal.aborted) return;
  const draw = () => {
    if (choosesPatron && patron) { side.replaceChildren(choosing(patron, people, wont, say, { look: who => shadow(who ?? patron!.who, !who), name: name_, back: () => void choose(false) })); return; }
    const p = me(), pact = pactOf(bond, id), wound = woundOf(bond, id), art = rungArtOf(p.rarity ?? ''), deeds = deedsOf(bond.renown.find(r => r.who === id), say, isHero), name = h('input', { type: 'text', maxlength: 24, autocomplete: 'off', spellcheck: 'false', value: p.name, 'aria-label': say('people.name') });
    name.addEventListener('change', () => { const text = name.value.trim(); if (!text || text === p.name) { name.value = p.name; return; } void client.send('person.name', { who: id, name: text }).then(all => { people = all; sound.play('rustle'); draw(); }, e => { name.value = p.name; tell(e); }); }, { signal });
    name.addEventListener('keydown', e => { if (e.key === 'Enter') name.blur(); e.stopPropagation(); }, { signal });
    const tend = wound ? client.preview('wound.tend', { who: id }).then(w => w.hurt.find(x => x.who === id)?.word.name ?? null, () => undefined) : null, tendWhat = h('small', null, ''), nextRank = pact?.next && pact.nextAt !== null && pact.loyalty + pact.brings >= pact.nextAt ? pact.next : null;
    void tend?.then(now => { tendWhat.textContent = now === undefined ? say('bond.tendStep') : now ? say('bond.tendWhat', { now }) : say('bond.tendWell'); });
    const tending = wound ? act(say('bond.tend'), null, null, wound.price, () => void send('wound.tend', { who: id }, 'heal')) : null; tending?.querySelector('span')?.append(tendWhat); const ails = wound ? ailment(wound, p.marches, say) : null; if (tending && !over) ails?.append(tending);
    const release = act(say('bond.release'), sure ? say('bond.releaseSure') : null, svg(iconOf('mark.leave')), null, () => { if (!sure) { sure = true; sound.play('hover'); draw(); side.querySelector<HTMLElement>('.sure')?.focus({ preventScroll: true }); return; } sure = false; void send('pact.release', { who: id }, 'fall'); }); if (sure) release.classList.add('sure');
    name.disabled = over; side.style.setProperty('--rung', art.ink);
    side.replaceChildren(h('header', null, h('label', { class: 'person-name' }, name, svg(iconOf('mark.pen'))), h('p', { class: 'is' }, p.rarity ? svg(rungSeal(p.rarity)) : null, [kindName, say('common.level', { n: p.level }), rungName, p.shining ? say('people.shining') : ''].filter(Boolean).join(', ')), starsOf(forged), spent.length ? poolBars(spent, say) : null, pact ? h('p', { class: 'temper' }, h('b', null, pact.temper.name), ` ${pact.temper.text}`) : null),
      h('div', { class: 'told' }, ...(ails ? [ails] : []), ...(isHero && patron && !over ? [standing(patron, people, say, () => void choose(true), free)] : patron?.who === id ? [h('p', { class: 'gives' }, h('b', null, say('patron.who', { name: p.name })), ` ${lentBy(patron, id, say)}. ${say('patron.stays')}`)] : []),
        h('ul', { class: 'did' }, ...deeds.map((d, i) => h('li', { class: d.kind ? `did-${d.kind}` : null, style: `--i:${i}` }, d.kind === 'last' ? h('img', { src: portraitOf(armed(p.kind), 'warband'), alt: '', style: `--of:${homeOf(p.kind).pale}` }) : d.of ? h('img', { class: 'foe', src: portraitOf(d.of, 'enemy'), alt: '' }) : d.kind ? svg(iconOf(d.kind === 'fell' ? 'mark.falls' : 'skill.strike'), 'sign') : null, h('span', null, d.text))), p.from ? h('li', { class: 'came' }, h('span', null, say('bond.from', { from: p.from }))) : null),
        intoThem(forged, say),
        ...(pact?.bound ? [h('p', { class: 'gives' }, pact.refuses ? h('b', null, say('bond.wontMarch')) : pact.gifts.length ? [h('b', null, `${say('bond.gives', { rank: pact.rank ?? '' })}: `), pact.gifts.map(g => g.text).join(', '), '. '] : pact.next ? say('bond.givesNothing', { next: pact.next }) : '', ' ', say('bond.grows'), !pact.brings && pact.loyalty < pact.most ? ` ${say('bond.mended')}` : '')] : [])),
      h('div', { class: 'deeds' }, ...(over ? [] : [pact?.bound && pact.loyalty < pact.most && pact.brings > 0 ? act(say('bond.ritual'), nextRank ? say('bond.ritualRank', { rank: nextRank }) : say('bond.ritualWhat'), null, pact.price, () => void send('pact.ritual', { who: id }, 'bloom'), foresee, true) : null,
        pact && !pact.bound ? act(say('bond.bind'), say('bond.places', { n: bond.pacts.places.now, max: bond.pacts.places.max }), svg(iconOf('mark.rein')), null, () => void send('pact.bind', { who: id }, 'thread'), undefined, true) : null]).filter(n => n !== null),
        ...(!over && !isHero && pact?.bound && !pact.refuses && patron && patron.who !== id && patron.lends.some(l => l.who === id) ? [act(say('patron.be'), `${lentBy(patron, id, say)}. ${say('patron.stays')}`, null, patron.price || null, () => name_(id))] : []),
        ...(!over && !isHero && patron?.who === id ? [act(say('patron.free'), null, null, null, free)] : []),
        ...(!over && !isHero && forged && (forged.takes !== null || forged.rises) ? [act(say('press.forThem'), forged.takes === null ? say('press.riseTitle') : say('press.takes', { n: forged.takes }), null, null, () => leave(`press/${id}`))] : []),
        h('div', { class: 'ways' }, act(say('people.sheet'), null, null, null, () => leave(isHero ? 'hero' : `hero/${id}`)), act(say('people.tree'), null, null, null, () => leave(isHero ? 'tree' : `tree/${id}`)),
          ...(over || isHero || !pact?.bound || pact.refuses ? [] : [act(say(p.marches ? 'people.toCamp' : 'people.march'), null, null, null, () => void send('legion.station', { who: id, marches: !p.marches }, p.marches ? 'rustle' : 'turn'))]), ...(!over && pact?.bound && !p.marches ? [release] : []))));
  };

  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { if (choosesPatron) void choose(false); else if (sure) { sure = false; draw(); } else leave('people'); }
    else if (choosesPatron) { const by = { ArrowDown: 1, ArrowUp: -1 }[e.key], all = [...side.querySelectorAll<HTMLElement>('.lender')]; if (!by || !all.length) return; all[(all.indexOf((root.getRootNode() as ShadowRoot).activeElement as HTMLElement) + by + all.length) % all.length]!.focus(); }
    else if (['ArrowLeft', 'ArrowRight'].includes(e.key) && order.length > 1) { const by = e.key === 'ArrowRight' ? 1 : -1; leave(`person/${order[(order.findIndex(x => x.id === id) + by + order.length) % order.length]!.id}`); }
    else return;
    e.preventDefault();
  }, { signal });
  root.addEventListener('pointermove', e => { const b = root.getBoundingClientRect(); stage.lean((((e.clientX - b.left) / b.width) * 2 - 1) * 0.5, (((e.clientY - b.top) / b.height) * 2 - 1) * 0.4); }, { signal });
  stage.add({ update: () => { if (!isHero && stage.clock.busy) lay(); } });
  const watch = new ResizeObserver(lay); watch.observe(root); onLeave(() => watch.disconnect());

  draw();
  await Promise.all([vfx.load(), fire.load(me().kind, outfit()), isHero && patron ? fire.pitch() : null]);
  if (signal.aborted) return;
  const plaited = shown; shown = 0;
  stage.start();
  cover.classList.add('open'); setTimeout(() => cover.remove(), 800);
  root.classList.add('ready');
  sound.play('unfold');
  fire.away(!!pactOf(bond, id)?.refuses);
  void fire.open(); if (isHero) shadow(patron?.who ?? null);
  await stage.clock.wait(900);
  lay(); main.classList.add('in');
  await plait(plaited);
  lay();
}, 'camp');
export default mount;
