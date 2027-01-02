import { blot, iconOf, puff, star } from '#art';
import { bandCss, storesStrip, things } from '#band';
import { defineScreen, h, sheet, svg } from '#kit';
import { peopleCss, placeAfter } from '#people';
import type { ChoiceView, Place, RoadKnown, RoadReport, RoadsView, RoamersView, StoresView } from '#port';
import { Stage, Vfx } from '#stage';
import css from './road.css?inline';
import { Road, type Plan } from './scene.ts';

/** Where the camp stands and what every way from there would make of the band; on the way, how far along it is. */
export const mount = defineScreen(`${peopleCss}\n${bandCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' }), cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading')));
  root.append(scene, cover);
  const [first, hero, burden] = await Promise.all([client.read('road'), client.read('hero'), client.read('burden')]);
  if (signal.aborted) return;
  let view: RoadsView = first, busy = false, asked = 0;
  /** The road that is looked at, before one is taken. */
  let chosen = first.choices[0]?.road ?? first.roads[0]?.id ?? '';

  const stage = new Stage(scene, settings, { y: 0.6, near: 0.9, pitch: 0.25 });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  stage.add(new Vfx(stage.clock, { blot, star, puff }));
  const road = stage.add(new Road(stage));
  await road.load(hero.hero, burden.line);
  if (signal.aborted) return;

  const main = h('main', { class: `road${settings.textScale > 1.12 ? ' large' : ''}`, tabindex: '-1', 'aria-label': say('road.title') });
  const leave = (place: Place) => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  const round = (label: string, icon: string, place: Place) => h('button', { type: 'button', class: 'round-act', 'aria-label': label, title: label, onclick: () => leave(place) }, svg(iconOf(icon)));
  const title = h('div', { class: 'where' }), strip = h('div', { class: 'strip' }), camp = round(say('common.back'), 'mark.left', 'camp');
  const head = h('header', { class: 'head' }, camp, title, strip, h('nav', null, h('button', { type: 'button', class: 'slip-sign', onclick: () => leave('burden') }, say('legion.burden')), h('button', { type: 'button', class: 'slip-sign', onclick: () => leave('title') }, say('camp.title'))));
  const marks = h('div', { class: 'marks', 'aria-hidden': 'true' }), dock = h('div', { class: 'dock' }), told = h('p', { class: 'told', role: 'status' });
  main.append(head, marks, told, dock);
  root.append(main);

  const place = (id: string) => view.places.find(p => p.id === id)!, roadOf = (id: string): RoadKnown => view.roads.find(r => r.id === id)!;
  const days = (n: number) => (n === 1 ? say('road.oneDay') : say('road.days', { n }));
  const met = () => view.way?.met ?? null;

  // ---- the stores
  const showStores = (then: StoresView | null = null, was: StoresView | null = null) => strip.replaceChildren(storesStrip(view.stores, say, { then, was }));

  // ---- the scene and what is written over it
  interface Mark { at: () => ReturnType<Road['stone']>; node: HTMLElement }
  let written: Mark[] = [];
  const plan = (id: string, them: RoamersView | null): Plan => {
    const way = view.way, known = roadOf(way?.road ?? id), from = way?.from ?? view.at.id, gone = way?.gone ?? 0;
    // Whoever is in the way stands on the stone of the day on which they are met.
    const at = them?.day ? Math.min(known.days, gone + Math.max(0.6, them.day - (them === met() ? 0.2 : 0.35))) : null;
    return { road: known, from: place(from), to: place(way?.to ?? (known.from === from ? known.to : known.from)), gone, them: them && at !== null ? { who: them.who, at } : null };
  };
  /** `turned`: the day of the way on which they would have to turn back, which stands in red on that day's stone. */
  const lay = async (id: string, them: RoamersView | null, turned: number | null = null): Promise<void> => {
    const p = plan(id, them);
    await road.lay(p);
    if (signal.aborted) return;
    const name = (at: () => ReturnType<Road['stone']>, cls: string, ...text: (string | HTMLElement)[]): Mark => ({ at, node: h('span', { class: cls }, ...text) });
    const red = turned === null ? null : Math.max(1, Math.min(p.road.days, Math.ceil(p.gone) + turned));
    written = [
      name(() => road.ends.from, 'end', p.from.name), name(() => road.ends.to, 'end aim', p.to.name),
      ...Array.from({ length: p.road.days }, (_, i) => i + 1).map(n => name(() => road.stone(n), `stone${n === red ? ' turned' : ''}${n <= p.gone ? ' passed' : ''}`, say('road.day', { n }), ...(n === red ? [h('em', null, say('road.turnedHere', { n: turned! }))] : []))),
      ...(p.them && them ? [name(() => road.ends.them!, 'them', them.who.map(w => `${w.bodies} ${w.name}`).join(', '))] : []),
    ];
    marks.replaceChildren(...written.map(m => m.node));
  };
  stage.add({ update: () => { for (const m of written) { const at = stage.project(m.at()), half = m.node.offsetWidth / 2 + 6; m.node.style.transform = `translate(-50%,-50%) translate(${Math.min(root.clientWidth - half, Math.max(half, at.x)).toFixed(1)}px,${at.y.toFixed(1)}px)`; } } });

  // ---- before setting out: one paper sign for every road from here
  const who = (them: RoamersView) => them.who.map(w => `${w.bodies} ${w.name}`).join(', ');
  const roamers = (them: RoamersView | null): HTMLElement[] => (them ? [h('p', { class: 'roam' }, h('b', null, say('road.roam', { who: who(them), level: them.level, n: them.until })), ' ', them.day ? say('road.roamDay', { n: them.day }) : say('road.roamGone'), them.carry.length ? things(them.carry.slice(0, 4)) : '')] : []);
  const ahead = (c: ChoiceView): HTMLElement[] => {
    const a = c.ahead;
    if (!a) return [];
    return [h('p', { class: a.arrives ? 'ahead' : 'ahead bad' }, a.arrives ? say('road.there', { days: days(a.days) }) : say('road.turned', { n: a.turned ?? a.days, back: a.days })),
      h('p', { class: 'ahead' }, [say('road.worst', { level: a.level.name }), a.tired === null ? say('road.noneTired') : say('road.tired', { who: a.who!, n: a.tired }), a.limps === null ? null : say('road.limps', { n: a.limps }), say('road.return', { days: days(a.return) })].filter(Boolean).join(' · ')),
      ...(a.lost.length ? [h('p', { class: 'ahead bad' }, say('road.lost', { who: a.lost.join(', ') }))] : [])];
  };
  const look = (c: ChoiceView) => {
    if (busy) return;
    if (chosen !== c.road) sound.play('hover');
    chosen = c.road;
    for (const s of dock.querySelectorAll<HTMLElement>('.sign')) s.classList.toggle('on', s.dataset.road === c.road);
    showStores(c.ahead?.stores ?? null);
    void lay(c.road, c.roamers, c.ahead && !c.ahead.arrives ? c.ahead.turned : null);
  };
  const signs = (): HTMLElement[] => view.choices.map((c, i) => {
    const r = roadOf(c.road), to = place(c.to!);
    const go = sheet({ tag: 'button', seed: 40 + i, corner: 8, className: 'act go' }, say('road.setOut'));
    go.setAttribute('aria-label', `${say('road.setOut')}: ${say('road.to', { place: to.name })}`);
    if (c.no) go.setAttribute('aria-disabled', 'true');
    go.addEventListener('click', () => { if (!c.no) void order('road.take', c.road); else sound.play('denied'); });
    const sign = h('article', { class: `sign${c.road === chosen ? ' on' : ''}`, 'data-road': c.road, 'aria-label': say('road.to', { place: to.name }), onpointerenter: () => look(c), onfocusin: () => look(c), onclick: () => look(c) },
      h('h2', null, say('road.to', { place: to.name })), h('p', { class: 'what' }, `${r.name} · ${days(r.days)} · ${view.words[r.ground] ?? ''}`),
      h('p', { class: r.water ? 'water' : 'water dry' }, r.water ? say('road.water') : say('road.dry')), h('p', { class: 'finds' }, say('road.finds', { n: r.finds })),
      ...roamers(c.roamers), ...ahead(c), c.no ? h('p', { class: 'ahead bad' }, c.no) : '', go);
    return sign;
  });

  // ---- on the way
  const slipped = h('p', { class: 'slip', 'aria-live': 'polite' });
  const said = (r: RoadReport): string => {
    const went = r.days ? (r.days === 1 ? say('road.wentOne') : say('road.went', { n: r.days })) : '';
    const why = r.why === 'day' ? (r.days ? '' : say('road.why.turn')) : r.why === 'over' ? '' : say(`road.why.${r.why}`, { who: r.who ?? '' });
    return [went, why].filter(Boolean).join(' ');
  };
  /** What an order would bring, beside what it takes. */
  const foresee = async (command: 'road.on' | 'road.go' | 'road.rest', c: ChoiceView) => {
    const mine = ++asked;
    showStores(command === 'road.rest' ? null : c.ahead?.stores ?? null);
    slipped.textContent = '';
    const report = await client.preview(command, null).catch((e: unknown) => (e instanceof Error ? e.message : String(e)));
    if (mine !== asked || busy || signal.aborted) return;
    if (typeof report === 'string') { slipped.textContent = report; return; }
    if (report.road && command !== 'road.go') showStores(report.road.stores);
    slipped.textContent = said(report);
  };
  const rest = () => { asked++; slipped.textContent = ''; showStores(); };
  const act = (command: 'road.on' | 'road.go' | 'road.back' | 'road.rest' | 'road.slip' | 'road.fight', label: string, takes: string, no: string | null, look_: (() => void) | null, quiet = false) => {
    const button = sheet({ tag: 'button', seed: label.length * 3 + takes.length, corner: 8, className: `act way${quiet ? ' quiet' : ''}` }, h('b', null, label), h('small', null, takes));
    if (no) button.setAttribute('aria-disabled', 'true');
    button.addEventListener('click', () => { if (no) { sound.play('denied'); slipped.textContent = no; } else void order(command); });
    if (look_) for (const on of ['pointerenter', 'focus'] as const) button.addEventListener(on, () => { if (!busy) look_(); });
    for (const off of ['pointerleave', 'blur'] as const) button.addEventListener(off, () => { if (!busy) rest(); });
    return button;
  };
  const ways = (): HTMLElement[] => {
    const way = view.way!, of = (o: ChoiceView['order']) => view.choices.find(c => c.order === o);
    const here: HTMLElement[] = [];
    if (way.met) {
      const slip = of('road.slip')!;
      here.push(h('div', { class: 'met' }, h('h2', null, say('road.met')), h('p', { class: 'roam' }, h('b', null, say('road.here', { who: who(way.met), level: way.met.level })), way.met.carry.length ? things(way.met.carry.slice(0, 4)) : ''), slip.no ? h('p', { class: 'ahead bad' }, slip.no) : ''),
        h('div', { class: 'acts' }, act('road.slip', say('road.slip'), say('road.slipTakes'), slip.no, null), act('road.fight', say('road.fight'), say('road.fightTakes'), null, null, true)));
      return here;
    }
    const on = of('road.on'), back = of('road.back'), stay = of('road.rest'), buttons: HTMLElement[] = [];
    const to = place(way.to).name, from = place(way.from).name;
    // Only what is possible is offered, and why the rest is not.
    if (on && !on.no) buttons.push(act('road.on', say('road.on'), say('road.onTakes'), null, () => void foresee('road.on', on)), act('road.go', say('road.go'), say('road.goTakes', { days: days(way.left), place: to }), null, () => void foresee('road.go', on), true));
    if (stay && !stay.no) buttons.push(act('road.rest', say('road.rest'), say('road.restTakes'), null, () => void foresee('road.rest', stay), true));
    if (back && !back.no) buttons.push(act('road.back', say('road.back'), say('road.backTakes', { days: days(way.gone), place: from }), null, () => { showStores(back.ahead?.stores ?? null); slipped.textContent = back.roamers ? say('road.behind', { who: who(back.roamers) }) : ''; }, true));
    const why = [on?.no, back?.no, stay?.no].find(Boolean);
    here.push(h('div', { class: 'met' }, h('h2', null, say('road.between', { gone: days(way.gone), from, left: days(way.left), to })), way.worn ? h('p', { class: 'ahead bad' }, why ?? '') : way.limps ? h('p', { class: 'ahead bad' }, say('road.limping')) : '',
      ...(on && !on.no ? ahead(on) : back && !back.no ? ahead(back) : []), ...roamers(on?.roamers ?? null)), h('div', { class: 'acts' }, ...buttons));
    return here;
  };

  const draw = () => {
    title.replaceChildren(h('h1', null, say('road.day', { n: view.day })), h('p', null, view.way ? view.roads.find(r => r.id === view.way!.road)!.name : say('road.campAt', { place: view.at.name })));
    camp.hidden = !!view.way;
    showStores();
    slipped.textContent = '';
    if (view.way) {
      dock.className = 'dock on-way';
      dock.replaceChildren(...ways(), slipped);
      const on = view.choices.find(c => c.order === 'road.on');
      void lay(view.way.road, view.way.met ?? on?.roamers ?? null, on?.ahead && !on.ahead.arrives ? on.ahead.turned : null);
    } else {
      dock.className = 'dock';
      const closed = view.places.filter(p => p.closed).map(p => h('p', { class: 'closed' }, p.closed!));
      dock.replaceChildren(h('div', { class: 'signs' }, ...signs()), ...closed);
      const c = view.choices.find(x => x.road === chosen) ?? view.choices[0];
      if (c) look(c); else void lay(chosen, null);
    }
  };

  // ---- orders
  const order = async (command: ChoiceView['order'] | 'road.go', id?: string): Promise<void> => {
    if (busy) return;
    busy = true; asked++; sound.play('select');
    main.classList.add('walking'); main.focus({ preventScroll: true });
    const was = view.stores, before = view.way, known = roadOf(before?.road ?? id!);
    let report: RoadReport;
    try { report = await (command === 'road.take' ? client.send(command, { road: id! }) : client.send(command, null)); } catch (error) {
      busy = false; main.classList.remove('walking'); sound.play('denied'); told.textContent = error instanceof Error ? error.message : String(error); return;
    }
    if (signal.aborted) return;
    told.textContent = said(report);
    const now = report.road?.way ?? null;
    // The band walks to where it is now, in the picture as it was laid: from one end of the road to the other.
    const gone = now ? (before && now.from !== before.from ? known.days - now.gone : now.gone) : report.why === 'arrived' ? known.days : (before?.gone ?? 0) + report.days;
    if (report.days) sound.play('page');
    if (report.road) view = report.road;
    showStores(null, report.days ? was : null);
    await road.walk(Math.min(known.days, gone), report.days);
    if (signal.aborted) return;
    const next = await placeAfter(client, report.place).catch(() => report.place);
    if (signal.aborted) return;
    if (next !== 'road') { await stage.clock.wait(500); emit({ type: 'go', place: next }); return; }
    busy = false; main.classList.remove('walking');
    draw();
    (dock.querySelector<HTMLElement>('button:not([aria-disabled])') ?? main).focus({ preventScroll: true });
  };

  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const all = [...dock.querySelectorAll<HTMLElement>('button')], on = all.indexOf((root.getRootNode() as ShadowRoot).activeElement as HTMLElement), step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (e.key === 'Escape' && !view.way) leave('camp'); else if (step && all.length) all[on < 0 ? 0 : (on + step + all.length) % all.length]!.focus(); else return;
    e.preventDefault();
  }, { signal });

  const frame = () => road.frame(Math.max(1, root.clientWidth), Math.max(1, root.clientHeight), Math.max(0.42, Math.min(0.72, dock.offsetTop / Math.max(1, root.clientHeight))));
  const watch = new ResizeObserver(frame);
  watch.observe(root); watch.observe(dock);
  onLeave(() => watch.disconnect());

  draw();
  stage.start();
  cover.classList.add('open'); setTimeout(() => cover.remove(), 900);
  root.classList.add('ready');
  sound.play('unfold');
  main.focus({ preventScroll: true });
  void road.open();
});
export default mount;
