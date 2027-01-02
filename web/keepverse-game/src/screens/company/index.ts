import { blot, forkPicture, goodPicture, iconOf, inksOf, needle, outfitBadge, puff, soul, star } from '#art';
import { defineScreen, ease, grouped, h, svg } from '#kit';
import { livedBy, peopleCss } from '#people';
import { Chain, LINKS, LOW, lowEye } from '#places';
import { PATH, type Commands, type FitView, type OutfitPlaceView, type OutfitsView, type Place } from '#port';
import { Stage, Vfx } from '#stage';
import css from './company.css?inline';

type Deed = Extract<keyof Commands, `outfit.${string}`>;
const url = (picture: string) => `data:image/svg+xml,${encodeURIComponent(picture)}`;
/** How many of the chain wear their colours when so many of the whole stack have it. Who lacks it is seen, as long as somebody has it. */
const wearing = (has: number, all: number, shown: number) => (has >= all ? shown : Math.max(shown - (all - has), Math.min(has, Math.ceil(shown / 2))));

/** A stack at ease: a chain of paper figures, what it is called, what it has lived through, and what all of them can be given.
 *  Who has what was given wears their colours; who lacks something is still bare paper. */
export const mount = defineScreen(`${peopleCss}\n${css}`, async ({ root, client, of, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' }), cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading')));
  root.append(scene, cover);
  const [read, fits] = await Promise.all([client.read('companies'), client.read('outfits')]);
  if (signal.aborted) return;
  const leave = (place: Place) => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  let companies = read, outfits: OutfitsView = fits, open: string | null = null, writing = false, busy = false;
  const ids = companies.companies.map(c => c.stack), id = of && ids.includes(of) ? of : ids[0];
  const back = h('button', { type: 'button', class: 'round-act', 'aria-label': say('camp.legion'), onclick: () => leave('legion') }, svg(iconOf('mark.left')));
  if (!id) { root.append(h('main', { class: 'nobody' }, back, h('p', null, say('company.nobody')))); cover.remove(); return; }
  const company = () => companies.companies.find(c => c.stack === id)!, stack = () => outfits.stacks.find(s => s.stack === id)!;
  const { species } = company();

  const stage = new Stage(scene, settings, { y: 1.4, near: 0.6, pitch: LOW });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), chain = stage.add(new Chain(stage));

  // ---- the page
  const step = (by: number, icon: string, word: 'company.next' | 'company.before') => h('button', { type: 'button', class: 'round-act', 'aria-label': say(word), title: say(word), onclick: () => leave(`company/${ids[(ids.indexOf(id) + by + ids.length) % ids.length]}`) }, svg(iconOf(icon)));
  const name = h('div', { class: 'named' }), tale = h('section', { class: 'tale' }), board = h('aside', { class: 'board', 'aria-label': say('company.board') }), drawer = h('div', { class: 'drawer', 'aria-live': 'polite' }), have = h('p', { class: 'have', 'aria-live': 'polite' }), more = h('p', { class: 'more' }), note = h('p', { class: 'note', role: 'alert' });
  const main = h('main', { class: `ranks${settings.textScale > 1.12 ? ' large' : ''}`, tabindex: '-1' }, h('nav', { class: 'head' }, back, h('span', null, say('camp.legion'))), ...(ids.length > 1 ? [h('nav', { class: 'others' }, step(-1, 'mark.left', 'company.before'), step(1, 'mark.right', 'company.next'))] : []), have, more, name, tale, drawer, board, note);
  root.append(main);
  const tell = (e: unknown) => { sound.play('denied'); note.textContent = e instanceof Error ? e.message : String(e); note.classList.remove('on'); void note.offsetWidth; note.classList.add('on'); };

  // ---- the name, on its strip of cloth
  const christen = async (text: string) => {
    writing = false;
    if (text !== (company().own ? company().called : '')) {
      try { companies = await client.send('company.name', { stack: id, name: text }); sound.play('thread'); chain.paint(painted(), false); sway(); } catch (e) { tell(e); }
    }
    if (!signal.aborted) drawName();
  };
  const write = () => { writing = true; sound.play('rustle'); drawName(); const field = name.querySelector('input')!; field.focus({ preventScroll: true }); field.select(); };
  const drawName = () => {
    const c = company(), kind = stack().name, sign = h('img', { class: 'needle', src: url(needle()), alt: '' });
    let words: HTMLElement;
    if (writing) {
      const field = h('input', { type: 'text', maxlength: 24, autocomplete: 'off', spellcheck: 'false', value: c.own ? c.called : '', placeholder: kind, 'aria-label': say('company.name') });
      field.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') void christen(field.value.trim()); else if (e.key === 'Escape') { writing = false; drawName(); main.focus({ preventScroll: true }); } }, { signal });
      field.addEventListener('blur', () => { if (writing) void christen(field.value.trim()); }, { signal });
      words = h('div', { class: 'strip writing' }, field, sign);
    } else words = h('button', { type: 'button', class: `strip${c.own ? '' : ' unnamed'}`, title: c.own ? say('company.name') : say('company.unnamed'), 'aria-label': c.own ? `${c.called}. ${say('company.name')}` : `${kind}. ${say('company.unnamed')}`, onclick: write }, h('h1', null, c.called), sign);
    name.replaceChildren(words, h('p', null, say('company.one', { kind: c.own ? `${c.bodies} ${kind}` : String(c.bodies), level: stack().level })));
  };
  const drawTale = () => {
    const c = company();
    tale.replaceChildren(h('ul', null, ...livedBy(c, say).map((t, i) => h('li', { style: `--i:${i}` }, t))), ...(c.steps !== null ? [h('p', { class: 'steps' }, say(c.steps === 1 ? 'company.stepsOne' : 'company.steps', { n: c.steps, chance: companies.chance }))] : []));
  };

  // ---- what they are given
  const needed = (fit: FitView): HTMLElement | null => (fit.needs.length || fit.souls ? h('span', { class: 'goods' }, ...fit.needs.map(n => h('span', { class: `good${n.have < n.needs ? ' short' : ''}`, title: say('company.good', { name: n.name, have: n.have, needs: n.needs }) }, h('img', { src: url(goodPicture(n.good)), alt: n.name }), h('b', null, n.needs))), fit.souls ? h('span', { class: 'good souls', title: say('company.souls', { n: grouped(fit.souls) }) }, svg(soul()), h('b', null, grouped(fit.souls))) : null) : null);
  const give = async <C extends Deed>(what: C, args: Commands[C]['give'], cue: 'rustle' | 'lift') => {
    if (busy) return;
    busy = true;
    try { outfits = await client.send(what, args) as OutfitsView; } catch (e) { busy = false; tell(e); return; }
    if (signal.aborted) return;
    busy = false; sound.play(cue);
    draw(true);
  };
  const show = (place: string | null) => { open = open === place ? null : place; sound.play(open ? 'unfold' : 'rustle'); draw(); if (open) drawer.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }); else board.querySelector<HTMLElement>(`[data-place="${CSS.escape(place ?? '')}"]`)?.focus({ preventScroll: true }); };
  /** One thing they could all have: pressed, everybody takes it. */
  const card = (place: OutfitPlaceView, fit: FitView, kind: 'plain' | 'fork' | 'other' = 'plain', side: 0 | 1 = 0) => {
    const on = place.on === fit.id, full = on && fit.works, path = place.id === PATH;
    const b = h('button', { type: 'button', class: `offer ${kind}${on ? ' on' : ''}${fit.why ? ' shut' : ''}`, 'aria-disabled': String(full || !!fit.why), 'aria-pressed': String(on), onclick: () => { if (fit.why) tell(fit.why); else if (!full) void give('outfit.give', { stack: id, id: fit.id }, path ? 'lift' : 'rustle'); } },
      kind === 'fork' ? h('img', { class: 'way-of', src: forkPicture(species, side, inksOf('warband')), alt: '' }) : null, h('img', { class: 'thing', src: outfitBadge(fit.id), alt: '' }),
      h('span', { class: 'told' }, h('b', null, fit.name),
        kind === 'other' ? h('small', null, say('company.turn')) : h('small', null, fit.text),
        kind === 'other' ? null : h('span', { class: 'gifts' }, ...fit.gifts.map(g => h('i', null, g.text))),
        fit.why ? h('em', null, fit.why) : on ? h('em', { class: 'has' }, full ? say('company.all') : say('company.has', { n: fit.bodies, of: fit.of })) : fit.inStore ? h('em', null, say('company.store', { n: fit.inStore })) : null,
        full || fit.why ? null : needed(fit)));
    return b;
  };
  const drawDrawer = () => {
    const place = stack().places.find(p => p.id === open);
    main.classList.toggle('drawn', !!place);
    main.classList.toggle('forked', !!place && place.id === PATH && !place.on);
    if (!place) { drawer.replaceChildren(); return; }
    if (place.id === PATH && !place.on) { drawer.replaceChildren(h('section', { class: 'fork' }, h('h2', null, say('company.two')), h('div', null, ...place.offers.map((o, i) => card(place, o, 'fork', i ? 1 : 0))), h('p', null, say('company.fork')))); return; }
    const taken = place.offers.find(o => o.id === place.on);
    drawer.replaceChildren(h('section', { class: 'offers' }, h('h2', null, place.name), ...[...place.offers].sort((a, b) => (place.id === PATH ? Number(b.id === place.on) - Number(a.id === place.on) : 0)).map(o => card(place, o, place.id === PATH && o.id !== place.on ? 'other' : 'plain')),
      place.id === PATH ? h('p', null, say('company.fork')) : taken ? h('button', { type: 'button', class: 'take-off', onclick: () => void give('outfit.take', { stack: id, place: place.id }, 'rustle') }, say('company.take')) : null));
  };
  const drawBoard = () => {
    const places = stack().places, lacking = places.filter(p => p.offers.some(o => o.id === p.on && !o.works));
    board.replaceChildren(...[h('h2', null, say('company.board')), ...places.map(p => {
      const fit = p.offers.find(o => o.id === p.on), ghost = p.offers[0]?.id;
      return h('section', { class: `place${fit ? fit.works ? ' works' : ' partly' : ' bare'}${open === p.id ? ' open' : ''}` },
        h('button', { type: 'button', class: 'peg', 'data-place': p.id, 'aria-expanded': String(open === p.id), onclick: () => show(p.id) }, h('i', { class: 'knob' }), fit ? h('img', { src: outfitBadge(fit.id), alt: '' }) : ghost ? h('img', { class: 'ghost', src: outfitBadge(ghost), alt: '' }) : h('span', { class: 'ghost' }),
          h('span', null, h('small', null, p.name), h('b', null, fit ? fit.name : say(p.id === PATH ? 'company.unchosen' : 'company.nothing')), fit && !fit.works ? h('em', null, say('company.has', { n: fit.bodies, of: fit.of })) : null)),
        fit && !fit.works ? h('button', { type: 'button', class: 'rest-of', onclick: () => void give('outfit.give', { stack: id, id: fit.id }, 'rustle') }, h('b', null, say('company.rest', { n: fit.of - fit.bodies })), needed(fit)) : null);
    }), lacking.length ? h('button', { type: 'button', class: 'fill', onclick: () => void give('outfit.fill', { stack: id }, 'rustle') }, say('company.fill')) : null].filter(n => n !== null));
  };

  // ---- who has what is seen in the chain
  /** The thing that is looked at: the one of the open place, or of all places the one that fewest have. */
  const looked = (): { has: number; one: boolean } => {
    const s = stack(), place = s.places.find(p => p.id === open), of_ = (p: OutfitPlaceView) => p.offers.find(o => o.id === p.on)?.bodies;
    if (place) return { has: of_(place) ?? 0, one: true };
    return { has: Math.min(s.bodies, ...s.places.map(p => of_(p) ?? s.bodies)), one: false };
  };
  const painted = () => wearing(looked().has, stack().bodies, chain.links.length);
  const drawChain = (run: boolean) => {
    const { has, one } = looked(), all = stack().bodies, n = painted();
    chain.paint(n, run, i => { if (i < 12) sound.play('dab'); });
    have.textContent = n < chain.links.length && has > 0 ? say(one ? 'company.has' : 'company.hasThem', { n: has, of: all }) : '';
    lay();
  };
  /** One after another they stir. */
  const sway = () => chain.links.forEach((l, i) => void stage.clock.wait(i * 45).then(() => { const p = l.coloured || !l.grey ? l.puppet : l.grey; return p.pose({ lean: 6, head: -5, arm: 10 }, 170).then(() => p.pose({}, 400, ease.back)); }));

  /** The words under and beside the chain follow the scene. */
  const lay = () => {
    const links = chain.links, last = links.at(-1);
    if (!last) return;
    const right = Number.parseFloat(main.style.getPropertyValue('--free')) || root.clientWidth, rest = company().bodies - links.length;
    const bare = links.filter(l => !l.coloured);
    if (bare.length) { const a = stage.project(bare[0]!.at), b = stage.project(bare.at(-1)!.at), low = stage.project(bare[0]!.at.clone().setY(-0.22)).y; have.style.translate = `${Math.max(8, Math.min(right - have.offsetWidth - 8, (a.x + b.x) / 2 - have.offsetWidth / 2)).toFixed(1)}px ${(low + 6).toFixed(1)}px`; }
    more.textContent = rest > 0 ? say('company.more', { n: rest }) : '';
    // Over the fold, clear of every helmet.
    const fold = stage.project(chain.fold), top = stage.project(last.at.clone().setY(chain.tall + 0.16)).y;
    more.style.translate = `${Math.min(right - more.offsetWidth - 8, fold.x - more.offsetWidth * 0.6).toFixed(1)}px ${(top - more.offsetHeight).toFixed(1)}px`;
  };

  const frame = () => {
    const wide = Math.max(1, root.clientWidth), high = Math.max(1, root.clientHeight), right = main.classList.contains('drawn') && !main.classList.contains('forked') ? drawer.offsetLeft : board.offsetLeft;
    main.style.setProperty('--free', `${right}px`);
    stage.rest(lowEye(stage, chain.seen, { left: 0.02, right: right / wide - 0.02, top: (name.offsetTop + name.offsetHeight) / high + 0.04, bottom: Math.min(0.74, tale.offsetTop / high - 0.065) }));
  };
  const draw = (run = false) => { drawTale(); drawBoard(); drawDrawer(); if (!writing) drawName(); frame(); drawChain(run); };

  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.composedPath()[0] as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'Escape') { if (open) show(open); else leave('legion'); }
    else if (['ArrowLeft', 'ArrowRight'].includes(e.key) && ids.length > 1) leave(`company/${ids[(ids.indexOf(id) + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length]}`);
    else return;
    e.preventDefault();
  }, { signal });
  root.addEventListener('pointermove', e => { const b = root.getBoundingClientRect(); stage.lean((((e.clientX - b.left) / b.width) * 2 - 1) * 0.35, (((e.clientY - b.top) / b.height) * 2 - 1) * 0.25); }, { signal });
  stage.add({ update: () => lay() });
  const watch = new ResizeObserver(frame); watch.observe(root); onLeave(() => watch.disconnect());

  await Promise.all([vfx.load(), chain.load(species, Math.min(LINKS, company().bodies), { grey: true, more: company().bodies > LINKS })]);
  if (signal.aborted) return;
  draw();
  stage.start();
  cover.classList.add('open'); setTimeout(() => cover.remove(), 800);
  root.classList.add('ready');
  sound.play('unfold');
  main.focus({ preventScroll: true });
  await chain.open();
  main.classList.add('in');
  lay();
}, 'camp');
export default mount;
