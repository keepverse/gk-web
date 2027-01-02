import { armed, homeOf, iconOf, portraitOf, rungArtOf, rungSeal, wholePicture } from '#art';
import { defineScreen, h, rim, svg, type Cue } from '#kit';
import { both, leadingBars, peopleCss, personHead, restsFor, stepUp, traitsOf } from '#people';
import type { LeaderView, LegionView, PersonView, Place } from '#port';
import css from './people.css?inline';

type Order = 'came' | 'rarest' | 'highest';
/** Who was looked at last, so that coming back from a sheet leads to the same person. */
let last: string | null = null, sorted: Order = 'came';

/** Everyone who has a name: who stands beside the hero, who rests and for how long. From here to anybody's sheet and tree. */
export const mount = defineScreen(`${peopleCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal }) => {
  root.append(h('div', { class: 'cover' }, h('h2', null, say('common.loading'))));
  const [first, band, altar] = await Promise.all([client.read('people'), client.read('legion'), client.read('altar').catch(() => null)]);
  if (signal.aborted) return;
  let people: readonly PersonView[] = first, legion: LegionView = band, busy = false, chosen: string | 'place' = people.some(p => p.id === last) ? last! : people[0]?.id ?? 'place';
  const kinds = new Map(altar?.rungs.flatMap(r => r.kinds).map(k => [k.kind, k.name]) ?? []), ranks = altar?.rungs.map(r => r.id) ?? [], rungName = (p: PersonView) => altar?.rungs.find(r => r.id === p.rarity)?.name ?? '';
  const leaderOf = (id: string): LeaderView | undefined => legion.leaders.find(l => l.id === id), isHero = (p: PersonView) => leaderOf(p.id)?.most === null, sheetOf = (p: PersonView): Place => (isHero(p) ? 'hero' : `hero/${p.id}`), treeOf = (p: PersonView): Place => (isHero(p) ? 'tree' : `tree/${p.id}`);

  const main = h('main', { class: `muster${settings.textScale > 1.12 ? ' large' : ''}` }), beside = h('div', { class: 'beside', role: 'group', 'aria-label': say('people.beside') }), camp = h('div', { class: 'camp', role: 'group', 'aria-label': say('people.camp') }), sorts = h('div', { class: 'sorts', role: 'group' }), side = h('div', { class: 'side-on', 'aria-live': 'polite' }), note = h('p', { class: 'note', role: 'alert' });
  const leave = (place: Place) => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  const resting = h('h2', null, ''), toAltar = h('button', { type: 'button', class: 'to-altar', onclick: () => leave('altar') }, say('people.altar'), svg(iconOf('mark.right')));
  main.append(h('i', { class: 'page under', style: `clip-path:${rim(421, 'torn')}` }), h('i', { class: 'page', style: `clip-path:${rim(422, 'torn')}` }),
    h('header', { class: 'head' }, h('button', { type: 'button', class: 'round-act', 'aria-label': say('common.back'), onclick: () => leave('camp') }, svg(iconOf('mark.left'))), h('h1', null, say('people.title')), altar ? toAltar : null), beside, h('div', { class: 'camp-head' }, resting, sorts), camp,
    h('aside', { class: 'side' }, h('i', { class: 'under', style: `clip-path:${rim(423, 'torn')}` }), h('i', { style: `clip-path:${rim(424)}` }), side), note);
  root.append(main);

  const tell = (e: unknown) => { sound.play('denied'); note.textContent = e instanceof Error ? e.message : String(e); note.classList.remove('on'); void note.offsetWidth; note.classList.add('on'); };
  /** Gives one command, and reads anew what it may have changed. */
  const act = async (give: () => Promise<unknown>, cue: Cue): Promise<void> => {
    if (busy) return;
    busy = true;
    try { await give(); [people, legion] = await Promise.all([client.read('people'), client.read('legion')]); } catch (e) { busy = false; tell(e); throw e; }
    busy = false;
    if (signal.aborted) return;
    sound.play(cue); draw();
  };
  const station = (who: string, marches: boolean) => void act(() => client.send('legion.station', { who, marches }), marches ? 'turn' : 'rustle').then(() => { if (marches) choose(who); }, () => undefined);

  /** What stands on a card besides the name: points left, a rest, a hold. */
  const signs = (p: PersonView) => { const rests = leaderOf(p.id)?.rests ?? 0, spend = p.points + p.nodes; return [spend ? h('span', { class: 'sign spend', title: say('people.spend', { n: spend }) }, spend) : null, rests ? h('span', { class: 'sign hurt', title: restsFor(leaderOf(p.id), say) ?? '' }, svg(iconOf('mark.hold')), say('people.restsShort', { n: rests })) : null, p.locked ? h('span', { class: 'sign fast', title: say('people.held') }, svg(iconOf('mark.fast'))) : null]; };
  const spoken = (p: PersonView) => [p.name, kinds.get(p.kind), say('common.level', { n: p.level }), rungName(p), p.shining ? say('people.shining') : null, restsFor(leaderOf(p.id), say), p.points + p.nodes ? say('people.spend', { n: p.points + p.nodes }) : null].filter(Boolean).join('. ');
  /** What tells two of one name apart: their kind, and of one kind what they are born with, or which of them came first. */
  const apart = (p: PersonView): string | null => {
    const same = people.filter(o => o.name === p.name);
    if (same.length < 2) return null;
    const kin = same.filter(o => o.kind === p.kind), trait = p.traits.find(t => !kin.some(o => o !== p && o.traits.some(x => x.name === t.name)))?.name;
    return [kinds.get(p.kind) ?? '', kin.length > 1 ? trait ?? `${kin.indexOf(p) + 1}` : ''].filter(Boolean).join(', ');
  };
  const card = (p: PersonView, large: boolean) => h('button', { type: 'button', class: `folk${large ? ' large-card' : ''}${p.shining ? ' shines' : ''}${chosen === p.id ? ' chosen' : ''}${leaderOf(p.id)?.rests ? ' rests' : ''}`, 'data-who': p.id, 'aria-pressed': String(chosen === p.id), 'aria-label': spoken(p), style: `--of:${homeOf(p.kind).pale};--deep:${homeOf(p.kind).deep};--rung:${p.rarity ? rungArtOf(p.rarity).ink : 'var(--gold)'}`, onclick: () => (chosen === p.id ? leave(sheetOf(p)) : choose(p.id)) },
    h('span', { class: 'figure' }, h('img', { src: large ? wholePicture(p.kind, p.worn) : portraitOf(armed(p.kind), 'warband'), alt: '', draggable: 'false' })), h('b', null, p.name), apart(p) ? h('small', { class: 'apart' }, apart(p)) : null, h('small', null, say('common.level', { n: p.level })), p.rarity ? svg(rungSeal(p.rarity), 'rung') : null, h('span', { class: 'signs' }, ...signs(p)));
  const choose = (id: string) => { chosen = id; if (id !== 'place') last = id; sound.play('select'); draw(); main.querySelector<HTMLElement>(`[data-who="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); };

  const drawSide = (): (Node | null)[] => {
    const p = people.find(x => x.id === chosen), l = p && leaderOf(p.id);
    if (!p || !l) return [stepUp(legion, people, say, who => station(who, true))];
    const leads = legion.stacks.filter(s => l.leads.includes(s.id)), act_ = (text: string, main_: boolean, icon: string | null, run: () => void, count = 0) => h('button', { type: 'button', class: `deed${main_ ? ' main' : ''}`, onclick: run }, icon ? svg(iconOf(icon)) : null, h('span', null, text), count ? h('em', null, count) : null);
    return [personHead(p, { kind: kinds.get(p.kind) ?? '', rung: rungName(p) }, { say, signal, rename: name => act(() => client.send('person.name', { who: p.id, name }), 'rustle') }),
      h('p', { class: `stands${l.rests ? ' hurt' : ''}` }, restsFor(l, say) ?? say(isHero(p) ? 'people.hero' : p.marches ? 'people.marches' : 'people.resting'), p.marches ? h('span', null, leads.length ? say('people.leads', { who: both(leads.map(s => `${s.bodies} ${s.name}`), say) }) : say('people.leadsNone', { n: l.most ?? legion.places })) : null),
      h('div', { class: 'deeds' }, act_(say('people.sheet'), true, null, () => leave(sheetOf(p)), p.points), act_(say('people.tree'), false, null, () => leave(treeOf(p)), p.nodes), ...(isHero(p) ? [] : [l.rests ? null : act_(say(p.marches ? 'people.toCamp' : 'people.march'), false, p.marches ? 'mark.leave' : 'mark.move', () => station(p.id, !p.marches)), act_(say(p.locked ? 'people.letGo' : 'people.hold'), false, 'mark.fast', () => void act(() => client.send('person.lock', { who: p.id }), 'ward').catch(() => undefined))]).filter(n => n !== null)),
      p.locked ? h('p', { class: 'held' }, say('people.held')) : null, traitsOf(p), h('section', { class: 'power-of' }, h('h3', null, say('people.power')), leadingBars(l))];
  };
  const draw = () => {
    const held = (root.getRootNode() as ShadowRoot).activeElement, at = held && side.contains(held) ? [...side.querySelectorAll('button, input')].indexOf(held) : -1;
    const marching = people.filter(p => p.marches), rest = people.filter(p => !p.marches), free = Math.max(0, legion.commanders + 1 - marching.length);
    const by: Record<Order, (a: PersonView, b: PersonView) => number> = { came: () => 0, rarest: (a, b) => ranks.indexOf(a.rarity ?? '') - ranks.indexOf(b.rarity ?? '') || b.level - a.level, highest: (a, b) => b.level - a.level };
    beside.replaceChildren(...marching.map(p => card(p, true)), ...Array.from({ length: free }, () => h('button', { type: 'button', class: `folk large-card free${chosen === 'place' ? ' chosen' : ''}`, 'data-who': 'place', onclick: () => choose('place') }, h('span', { class: 'figure' }, '+'), h('b', null, say('people.place')))));
    beside.style.setProperty('--many', String(marching.length + free));
    resting.textContent = `${say('people.camp')}${rest.length ? ` (${rest.length})` : ''}`;
    sorts.replaceChildren(...(rest.length > 7 ? (['came', 'rarest', 'highest'] as const).map(o => h('button', { type: 'button', 'aria-pressed': String(sorted === o), onclick: () => { sorted = o; sound.play('rustle'); draw(); } }, say(`people.${o}`))) : []));
    const top = camp.scrollTop; camp.replaceChildren(...[...rest].sort(by[sorted]).map(p => card(p, false))); camp.scrollTop = top;
    side.replaceChildren(...drawSide().filter(n => n !== null));
    if (at >= 0) [...side.querySelectorAll<HTMLElement>('button, input')][at]?.focus({ preventScroll: true });
  };

  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { leave('camp'); e.preventDefault(); return; }
    const ways: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, way = ways[e.key], from = (e.target as Element).closest('.folk');
    if (!way || !from) return;
    const middle = (n: Element) => { const b = n.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] as const; }, [x, y] = middle(from);
    const next = [...main.querySelectorAll<HTMLElement>('.folk')].filter(n => n !== from).map(n => { const [nx, ny] = middle(n), along = (nx - x) * way[0] + (ny - y) * way[1], aside = Math.abs((nx - x) * way[1]) + Math.abs((ny - y) * way[0]); return { n, along, cost: along + aside * 2.6 }; }).filter(c => c.along > 12).sort((a, b) => a.cost - b.cost)[0];
    if (next) { choose(next.n.dataset.who!); main.querySelector<HTMLElement>('.camp .chosen')?.scrollIntoView({ block: 'nearest' }); e.preventDefault(); }
  }, { signal });

  draw();
  root.classList.add('ready');
  sound.play('unfold');
  requestAnimationFrame(() => main.classList.add('in'));
  main.querySelector<HTMLElement>('.chosen')?.scrollIntoView({ block: 'nearest' });
}, 'camp');
export default mount;
