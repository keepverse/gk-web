import { blot, goodPicture, iconOf, inkedOf, portraitOf, armed, puff, rungArtOf, rungSeal, star, homeOf } from '#art';
import { defineScreen, h, rim, sheet, svg } from '#kit';
import { deedsOf, intoThem, kindNameOf, peopleCss, readBond, starsOf, woundOf } from '#people';
import { LOW, lowEye } from '#places';
import type { AskedView, FusionOffer, FusionView, PersonView, Place } from '#port';
import { Stage, Vfx } from '#stage';
import { Bench, seenHere, type Laid } from './bench.ts';
import css from './press.css?inline';
import { Screw } from './screw.ts';

const url = (markup: string) => `data:image/svg+xml,${encodeURIComponent(markup)}`;
const laid = (p: PersonView): Laid => ({ id: p.id, kind: p.kind, outfit: { ...p.worn } });

/** The press beside the altar: two people into a third, or some into one who gets a star for them. Whoever lies in it is gone, so it is
 *  turned by hand, and turns back as long as the plates have not met. */
export const mount = defineScreen(`${peopleCss}\n${css}`, async ({ root, client, of, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' });
  root.append(scene, h('div', { class: 'cover' }, h('h2', null, say('common.loading'))));
  const [first, folk, altar, ties, creatures, behind] = await Promise.all([client.read('fusion'), client.read('people'), client.read('altar').catch(() => null), readBond(client), client.read('compendium').then(c => c.creatures, () => []), client.read('patron').then(p => p.who, () => null)]);
  if (signal.aborted) return;
  let view: FusionView = first, people: readonly PersonView[] = folk, bond = ties, way: 'two' | 'star' = of ? 'star' : 'two', gets: string | null = of && folk.some(p => p.id === of) ? of : null, chosen: string[] = [], keep: string[] = [], offer: FusionOffer | null = null, done = false, busy = false;
  const person = (id: string) => people.find(p => p.id === id), forged = (id: string) => view.people.find(p => p.who === id), kindName = (kind: string) => kindNameOf(altar, kind) || (view.book.flatMap(b => b.of).find(k => k?.kind === kind)?.name ?? '');
  const hunted = (good: string) => creatures.find(c => c.parts.some(p => p.id === good))?.name ?? null;

  const stage = new Stage(scene, settings, { y: 1.9, near: 0.6, pitch: LOW });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), bench = stage.add(new Bench(stage, vfx, sound));

  /** Nobody who is hurt can be given away, and the rules say it in their own words: they are asked about each of them. */
  let hurt: ReadonlyMap<string, string> = new Map();
  const askHurt = async () => { hurt = new Map((await Promise.all(people.slice(1).filter(p => woundOf(bond, p.id)).map(p => client.preview('fusion.make', { first: p.id, second: people[0]!.id, keep: [] }).then(() => null, (e: unknown) => [p.id, e instanceof Error ? e.message : String(e)] as const)))).filter(x => x !== null)); };

  // ---- the page
  const leave = (place: Place) => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  const tabs = h('div', { class: 'ways', role: 'group' }), side = h('div', { class: 'side-on' }), aside = h('aside', { class: 'side' }, h('i', { class: 'under', style: `clip-path:${rim(511, 'torn')}` }), h('i', { style: `clip-path:${rim(512)}` }), side), tells = h('p', { class: 'tells', 'aria-live': 'polite' }), lies = h('p', { class: 'lies', 'aria-hidden': 'true' }), note = h('p', { class: 'note', role: 'alert' });
  const book = h('div', { class: 'book', role: 'group', 'aria-label': say('press.book') }), screw = new Screw(say('press.hold'), { creak: k => sound.play('creak', k), turned: p => turned(p), shut: () => void shut() });
  const main = h('main', { class: `shop${settings.textScale > 1.12 ? ' large' : ''}`, tabindex: '-1' }, h('header', { class: 'head' }, h('button', { type: 'button', class: 'round-act', 'aria-label': say('graves.gate'), onclick: () => leave('altar') }, svg(iconOf('mark.left'))), h('h1', null, say('press.title')), tabs), tells, lies, screw.root, book, aside, note);
  root.append(main);
  const tell = (e: unknown) => { sound.play('denied'); note.textContent = e instanceof Error ? e.message : String(e); note.classList.remove('on'); void note.offsetWidth; note.classList.add('on'); };
  let near = false;
  const frame = () => { stage.rest({ ...lowEye(stage, seenHere(near ? 'born' : way === 'star' && !rising() ? 'beside' : 'press'), { left: 0.02, right: main.classList.contains('met') ? 0.98 : aside.offsetLeft / Math.max(1, root.clientWidth) - 0.01, top: 0.11, bottom: main.classList.contains('met') ? 0.95 : (book.offsetTop || root.clientHeight * 0.8) / Math.max(1, root.clientHeight) - 0.03 }), pitch: LOW + 0.3 * Math.min(1, screw.at / 0.6) * (done ? 0 : 1) }); };

  // ---- turning the screw
  const given = () => chosen.map(id => person(id)!).filter(Boolean);
  const turned = (p: number) => {
    bench.turn(p); frame();
    const all = given(), n = Math.min(all.length - 1, Math.floor((p - 0.04) / (0.66 / Math.max(1, all.length)))), now = all[n];
    main.classList.toggle('turning', p > 0);
    const text = p <= 0 || !now ? '' : p > 0.72 ? say('press.back') : `${now.name}. ${deedsOf(bond.renown.find(r => r.who === now.id), say)[0]!.text}`;
    if (tells.textContent !== text) { tells.textContent = text; tells.classList.toggle('last', p > 0.72); }
  };
  const ready = () => !done && (way === 'two' ? chosen.length === 2 && !!offer : !!gets && (rising() || chosen.length === forged(gets)?.takes));
  const rising = () => !!gets && !!forged(gets)?.rises && !forged(gets)!.rises!.some(n => n.have < n.needs);
  const settle = () => { screw.ready = ready(); screw.people = Math.max(1, chosen.length); screw.quick = way === 'star' && !rising(); };

  const reread = async () => { [view, people, bond] = await Promise.all([client.read('fusion'), client.read('people'), readBond(client)]); await askHurt(); };
  const shut = async () => {
    if (busy) return;
    busy = true; main.classList.add('met'); tells.textContent = ''; if (way === 'two' || rising()) frame(); main.focus({ preventScroll: true });
    const gone = given(), names = gone.map(p => p.name), kinds = gone.map(p => p.kind), ids = [...chosen], risen = rising();
    let born: string | null = null;
    try {
      if (way === 'two') born = await client.send('fusion.make', { first: ids[0]!, second: ids[1]!, keep });
      else if (risen) view = await client.send('fusion.rise', { who: gets! }); else view = await client.send('fusion.star', { who: gets!, given: ids });
      await bench.part(); await reread();
    } catch (e) { busy = false; main.classList.remove('met'); screw.loose(); tell(e); return; }
    if (signal.aborted) return;
    done = true; screw.hide(true); settle();
    const who = person(born ?? gets!)!;
    if (born || risen) {
      tells.textContent = '';
      near = true; frame();
      await bench.rise(laid(who), born ? kinds : [who.kind]);
      // For a while one can still read on them whom they were made of.
      if (born) { lies.replaceChildren(...names.map(n => h('span', null, n))); lies.className = 'lies on'; }
    } else { await bench.strike(); bench.clear(); }
    if (signal.aborted) return;
    chosen = []; keep = []; offer = null; busy = false; main.classList.remove('met'); frame(); main.classList.add('done');
    if (!born && !risen) { done = false; main.classList.remove('done'); screw.hide(false); screw.loose(); }
    drawBook(); draw(born ?? (risen ? gets : null), names);
  };
  const anew = () => { done = near = false; lies.className = 'lies'; main.classList.remove('done'); bench.clear(); screw.hide(false); screw.loose(); frame(); draw(); };

  // ---- choosing
  const show = async () => {
    const two = given();
    await Promise.all([bench.lay(way === 'star' && rising() && !chosen.length ? [laid(person(gets!)!)] : two.map(laid)), bench.beside(way === 'star' && gets && !rising() ? laid(person(gets)!) : null)]);
  };
  const lying = (all: readonly AskedView[]) => all.flatMap(n => Array.from({ length: n.needs }, (_, i) => ({ id: n.good, here: i < n.have })));
  const ask = async (): Promise<void> => {
    offer = null;
    if (way !== 'two' || chosen.length !== 2) { void bench.things(rising() ? lying(forged(gets!)!.rises!) : []); return; }
    try { offer = await client.preview('fusion.make', { first: chosen[0]!, second: chosen[1]!, keep }); } catch (e) { tell(e); chosen = chosen.slice(0, 1); keep = []; void show(); }
    void bench.things(offer ? lying(offer.picks.filter(p => p.picked).flatMap(p => p.needs)) : []);
  };
  const choose = async (id: string) => {
    if (busy || done) return;
    if (way === 'star' && !gets) { gets = id; sound.play('select'); }
    else if (chosen.includes(id)) { chosen = chosen.filter(x => x !== id); keep = []; sound.play('rustle'); }
    else if (chosen.length < (way === 'two' ? 2 : forged(gets!)?.takes ?? 0)) { chosen = [...chosen, id]; sound.play('deal'); }
    else return;
    void show(); await ask(); if (!signal.aborted) draw();
  };
  const pick = async (trait: string) => { keep = keep.includes(trait) ? keep.filter(t => t !== trait) : [...keep, trait]; sound.play(keep.includes(trait) ? 'lift' : 'rustle'); await ask(); if (!signal.aborted) draw(); };
  const turnTo = (to: typeof way) => { if (busy || way === to) return; way = to; gets = null; chosen = []; keep = []; offer = null; if (done) anew(); sound.play('page'); void bench.things([]); void show(); frame(); draw(); };

  const face = (p: PersonView) => h('img', { src: portraitOf(armed(p.kind), 'warband'), alt: '', draggable: 'false', style: `--of:${homeOf(p.kind).pale}` });
  /** Who cannot be given away, and why, in two words. For a star they need not be free: they only stand beside it. */
  const whyNot = (p: PersonView): string | null => (way === 'star' && !gets ? null : p.marches ? say('press.marches') : p.id === behind ? say('press.behind') : p.locked ? say('press.locked') : hurt.get(p.id) ?? null);
  const card = (p: PersonView, glint: string | null) => { const no = whyNot(p); return h('button', { type: 'button', class: `one${glint ? ' glint' : ''}${no ? ' no' : ''}`, 'data-who': p.id, disabled: !!no, 'aria-pressed': String(chosen.includes(p.id)), style: `--rung:${rungArtOf(p.rarity ?? '').ink}`, onclick: () => void choose(p.id) }, face(p), h('span', null, h('b', null, p.name), h('small', null, no ?? glint ?? [kindName(p.kind), say('common.level', { n: p.level })].filter(Boolean).join(', '))), starsOf(forged(p.id))); };
  const list = (all: readonly PersonView[], glint: (p: PersonView) => string | null) => h('div', { class: 'folk-list' }, ...[...all].sort((a, b) => Number(!!whyNot(a)) - Number(!!whyNot(b)) || Number(!!glint(b)) - Number(!!glint(a))).map(p => card(p, glint(p))));
  /** What is asked for as the things themselves: those one has, and the shapes of those one has not. */
  const needed = (all: readonly AskedView[]) => all.map(n => { const who = n.have < n.needs ? hunted(n.good) : null; return h('span', { class: `need${n.have < n.needs ? ' short' : ''}`, title: n.name }, ...Array.from({ length: n.needs }, (_, i) => h('img', { class: i < n.have ? null : 'gap', src: url(goodPicture(n.good)), alt: '' })), h('small', null, `${n.name}, ${say('press.have', { have: Math.min(n.have, n.needs), n: n.needs })}${who ? `, ${say('press.from', { who })}` : ''}`)); });
  const farewell = () => h('section', { class: 'given' }, h('h3', null, say('press.youGive')), ...given().map(p => h('div', { class: 'gives-up' }, face(p), h('div', null, h('b', null, p.name), ...deedsOf(bond.renown.find(r => r.who === p.id), say).slice(0, 2).map(d => h('p', null, d.text)), p.worn && Object.values(p.worn).some(Boolean) ? h('p', { class: 'gear' }, say('press.gear')) : null), h('button', { type: 'button', class: 'take-back', 'aria-label': say('press.clear', { name: p.name }), onclick: () => void choose(p.id) }, svg(iconOf('mark.no'))))));

  const drawTwo = (): (Node | null)[] => {
    const a = chosen[0] ? person(chosen[0]) : undefined;
    if (!offer) { const answers = (p: PersonView) => (a && p.id !== a.id && view.book.some(b => { const k = b.of.map(x => x?.kind); return (k[0] === a.kind && k[1] === p.kind) || (k[1] === a.kind && k[0] === p.kind); }) ? say('press.answers', { name: a.name }) : null); return [h('h2', null, a ? say('press.second', { name: a.name }) : say('press.first')), list(people.slice(1), answers)]; }
    const o = offer, full = keep.length >= o.traits;
    return [h('h2', { class: 'comes', style: `--rung:${rungArtOf(o.rung).ink}` }, svg(rungSeal(o.rung)), o.name ? say('press.comesOf', { name: o.name, rung: o.rung }) : say('press.comes', { rung: o.rung })), o.name ? null : h('p', { class: 'still' }, say('press.notMade')), h('p', { class: 'anew' }, say('press.anew', { n: o.level })),
      h('p', { class: 'room' }, say('press.traits', { n: o.traits })), h('div', { class: 'picks' }, ...o.picks.map(p => { const short = p.needs.some(n => n.have < n.needs); return h('button', { type: 'button', class: `pick${p.picked ? ' on' : ''}${short ? ' wants' : ''}`, 'aria-pressed': String(p.picked), disabled: (short || full) && !p.picked, onclick: () => void pick(p.trait) }, h('span', null, h('b', null, p.word.name), ` ${p.word.text}`), ...needed(p.needs)); })), keep.length < o.traits ? h('p', { class: 'chance' }, say('press.chance')) : null, farewell()];
  };
  const drawStar = (): (Node | null)[] => {
    const f = gets ? forged(gets) : undefined, p = gets ? person(gets) : undefined;
    if (!f || !p) return [h('h2', null, say('press.whoStar')), list(people.slice(1), () => null)];
    const head = h('header', { class: 'for' }, face(p), h('div', null, h('h2', null, p.name), starsOf(f, true), h('p', null, f.next !== null ? say(f.stars ? 'press.strength' : 'press.strengthFirst', { n: f.strength, next: f.next }) : say('press.strengthAll', { n: f.strength }))), h('button', { type: 'button', class: 'take-back', 'aria-label': say('press.clear', { name: p.name }), onclick: () => { if (busy) return; gets = null; chosen = []; sound.play('rustle'); void show(); frame(); draw(); } }, svg(iconOf('mark.no')))), into = intoThem(f, say);
    if (f.takes === null) return [head, h('p', { class: 'room' }, say('press.every')), ...(f.rises ? [h('section', { class: 'rises' }, h('h3', null, say('press.riseTitle')), h('p', null, say('press.riseWhat')), ...needed(f.rises))] : []), into];
    const left = f.takes - chosen.length, same = people.slice(1).filter(x => x.id !== p.id && forged(x.id)?.rung === f.rung);
    return [head, h('h3', null, say('press.given', { name: p.name }), left ? h('em', null, say('press.more', { n: left })) : null), left ? h('p', { class: 'still' }, say(same.length ? 'press.sameRung' : 'press.noneSame')) : null, left && same.length ? list(same.filter(x => !chosen.includes(x.id)), () => null) : null, chosen.length ? farewell() : into];
  };
  /** Whoever came out of it, or stands a rung higher. */
  const drawBorn = (id: string, names: readonly string[]): (Node | null)[] => {
    const p = person(id)!, name = h('input', { type: 'text', maxlength: 24, autocomplete: 'off', spellcheck: 'false', value: p.name, 'aria-label': say('people.name') });
    name.addEventListener('change', () => { const text = name.value.trim(); if (!text || text === p.name) { name.value = p.name; return; } void client.send('person.name', { who: id, name: text }).then(all => { people = all; sound.play('rustle'); }, e => { name.value = p.name; tell(e); }); }, { signal });
    name.addEventListener('keydown', e => { if (e.key === 'Enter') name.blur(); e.stopPropagation(); }, { signal });
    const act = (text: string, quiet: boolean, run: () => void) => { const b = sheet({ tag: 'button', seed: text.length + 9, corner: 8, className: `act${quiet ? ' quiet' : ''}` }, text); b.addEventListener('click', run, { signal }); return b; };
    return [h('label', { class: 'person-name' }, name, svg(iconOf('mark.pen'))), h('p', { class: 'is', style: `--rung:${rungArtOf(p.rarity ?? '').ink}` }, p.rarity ? svg(rungSeal(p.rarity)) : null, [kindName(p.kind), p.rarity, p.shining ? say('people.shining') : ''].filter(Boolean).join(', ')), starsOf(forged(id)), names.length ? h('p', { class: 'into' }, say('press.cameOf', { names: names.join(', ') })) : null,
      h('ul', { class: 'born-with' }, ...p.traits.map((t, i) => h('li', { style: `--i:${i}` }, h('b', null, t.name), ` ${t.text}`))), h('div', { class: 'acts' }, act(say('press.sit'), false, () => leave(`person/${id}`)), act(say('press.another'), true, anew))];
  };
  /** The book is found out, not read: two silhouettes that answer each other, and what comes of them only once it has come. */
  const drawBook = () => book.replaceChildren(...view.book.map(b => { const ink = '#3a2b46', knows = b.of.every(k => k), shade = (kind: string | undefined) => (kind ? h('img', { src: url(inkedOf(kind, ink, true)), alt: kindName(kind) }) : h('i', null, '?')); return h('div', { class: `leaf-of${b.makes ? ' made' : ''}${b.ready.length ? ' can' : ''}`, title: knows ? b.name ?? say('press.notMade') : say('press.unknown'), style: `--rung:${rungArtOf(b.rung).ink}` }, shade(b.of[0]?.kind), shade(b.of[1]?.kind), h('span', null, b.makes ? h('img', { src: portraitOf(armed(b.makes), 'warband'), alt: b.name ?? '' }) : h('i', null, '?')), svg(rungSeal(b.rung))); }));

  const draw = (born: string | null = null, names: readonly string[] = []) => {
    settle(); main.classList.toggle('stars-way', way === 'star');
    tabs.replaceChildren(...(['two', 'star'] as const).map(w => h('button', { type: 'button', 'aria-pressed': String(way === w), onclick: () => turnTo(w) }, say(`press.${w}`))));
    const at = side.querySelector('.folk-list')?.scrollTop ?? 0;
    side.replaceChildren(...(born ? drawBorn(born, names) : way === 'two' ? drawTwo() : drawStar()).filter(n => n !== null));
    const box = side.querySelector('.folk-list'); if (box && chosen.length > 1) box.scrollTop = at;
  };

  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'Escape') { if (busy) bench.hurry(); else if (chosen.length) void choose(chosen.at(-1)!); else leave('altar'); e.preventDefault(); }
  }, { signal });
  main.addEventListener('pointerdown', () => { if (busy) bench.hurry(); }, { signal });
  root.addEventListener('pointermove', e => { const b = root.getBoundingClientRect(); stage.lean((((e.clientX - b.left) / b.width) * 2 - 1) * 0.5, (((e.clientY - b.top) / b.height) * 2 - 1) * 0.4); }, { signal });
  stage.add({ update: dt => { screw.update(dt, stage.clock.rate); if (lies.classList.contains('on')) { const c = stage.project(bench.chest); lies.style.transform = `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px) translate(-50%,-50%) rotate(-7deg)`; } } });
  const watch = new ResizeObserver(frame); watch.observe(root); onLeave(() => watch.disconnect());
  screw.listen(root, signal);

  await Promise.all([vfx.load(), bench.load(), askHurt()]);
  if (signal.aborted) return;
  drawBook(); draw(); frame(); await Promise.all([show(), ask()]);
  if (signal.aborted) return;
  stage.start();
  root.classList.add('ready'); sound.play('unfold');
  void bench.open();
  main.focus({ preventScroll: true });
}, 'camp');
export default mount;
