import { attributeArtOf, blot, nodeIconOf, nodeRankOf, puff, star } from '#art';
import { chance, defineScreen, h, rim, sheet, svg } from '#kit';
import type { ChangeView, ContentId, HeroBrief, TreeView } from '#port';
import { Stage, Vfx } from '#stage';
import { Vector3 } from 'three';
import { Glade, Grove } from './grove.ts';
import { needsOf, needsOfAll, Paths, type Need, type TreeNode } from './plan.ts';
import css from './tree.css?inline';

/** The route a player has in mind, kept in this browser for each save. It is a note of the player's, not a rule, so the port knows nothing of it. */
const notes = {
  key: (hero: HeroBrief, who: string | null): string => `keepverse.route.${hero.save ?? hero.name}${who ? `.${who}` : ''}`,
  read: (hero: HeroBrief, who: string | null): ContentId[] => { try { const kept: unknown = JSON.parse(localStorage.getItem(notes.key(hero, who)) ?? '[]'); return Array.isArray(kept) ? kept.filter(id => typeof id === 'string') : []; } catch { return []; } },
  write: (hero: HeroBrief, who: string | null, goals: readonly ContentId[]): void => { try { if (goals.length) localStorage.setItem(notes.key(hero, who), JSON.stringify(goals)); else localStorage.removeItem(notes.key(hero, who)); } catch { /* Then it holds for this visit. */ } },
};

export const mount = defineScreen(css, async ({ root, client, of, emit, settings, say, sound, signal, onLeave }) => {
  const cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading')));
  const scene = h('div', { class: 'scene' });
  root.append(scene, cover);
  // Anybody of the player's people has one; the hero needs not be named.
  const other = of && of !== 'hero' ? of : null, about = other ? { who: other } : {};
  const [first, self] = await Promise.all([client.read(other ? `tree/${other}` : 'tree'), client.read(other ? `hero/${other}` : 'hero')]);
  if (signal.aborted) return;
  let view: TreeView = first, paths = new Paths(view, self.attributes);
  const goals = notes.read(self.hero, other);
  for (const id of [...goals]) if ((paths.nodes.get(id)?.state ?? 'owned') === 'owned') goals.splice(goals.indexOf(id), 1);

  const stage = new Stage(scene, settings, { x: 1.1, y: 5.9, z: -1.6, near: 0.955, pitch: 0.2 });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), glade = stage.add(new Glade(stage)), grove = stage.add(new Grove(stage, vfx));
  await Promise.all([settings.off.includes('world') ? null : glade.load(), grove.load(view)]);
  if (signal.aborted) return;

  // ---- what is written over the scene
  const nameOf = (arm: string | null) => self.attributes.find(a => a.id === arm)?.name ?? '';
  const arms = (n: TreeNode): string[] => n.arm ? [n.arm] : [...new Set(paths.around(n.id).flatMap(id => paths.nodes.get(id)!.arm ?? []))];
  const live = h('p', { class: 'sr', 'aria-live': 'polite' });
  const field = h('div', { class: 'nodes', role: 'group', 'aria-label': say('tree.field') });
  const tags = new Map(view.nodes.map((n, i) => {
    const needs = h('small', null), step = h('b', { class: 'step', 'aria-hidden': 'true' }), name = h('span', { class: 'name' }, h('i', { style: `clip-path:${rim(i + 11)}` }), h('em', null, n.name), needs);
    const button = h('button', { type: 'button', class: `node ${nodeRankOf(n.id)}`, 'data-node': n.id, tabindex: '-1', style: `--arm:${attributeArtOf(n.arm).ink};--deep:${attributeArtOf(n.arm).deep}` }, h('i', { class: 'hit' }), step, name);
    field.append(button);
    return [n.id, { button, needs, step }] as const;
  }));
  const ends = self.attributes.flatMap(a => {
    const end = view.nodes.filter(n => n.arm === a.id).sort((p, q) => Math.hypot(q.x, q.y) - Math.hypot(p.x, p.y))[0];
    if (!end) return [];
    const flag = h('div', { class: `flag${end.x < 0 ? ' left' : ''}`, style: `--arm:${attributeArtOf(a.id).ink};--deep:${attributeArtOf(a.id).deep}`, title: a.gives }, h('b', null, a.score), a.name);
    field.append(flag);
    return [{ id: end.id, flag, side: end.x < 0 ? -1 : 1 }];
  });
  const purse = h('div', { class: 'purse' }), plaque = h('header', { class: 'plaque' }, h('i', { style: `clip-path:${rim(4, 'torn')}` }), h('div', null, h('h1', null, other ? say('tree.of', { name: self.hero.name }) : say('tree.title')), purse));
  const plan = h('section', { class: 'plan' }), slip = h('section', { class: 'about' });
  const back = sheet({ tag: 'button', seed: 5, corner: 10, className: 'act quiet' }, other ? say('tree.back', { name: self.hero.name }) : say(self.hero.place === 'map' ? 'common.backLand' : 'common.back')) as HTMLButtonElement;
  const reset = sheet({ tag: 'button', seed: 8, corner: 10, className: 'act quiet' }, say('tree.reset')) as HTMLButtonElement;
  const word = h('p', { class: 'word', role: 'status' });
  const on = sheet({ tag: 'button', seed: 6, corner: 10, className: 'act' }, say(other ? 'hero.people' : 'common.contracts')) as HTMLButtonElement;
  on.addEventListener('click', () => emit({ type: 'go', place: other ? 'people' : 'contracts' }));
  const foot = h('footer', null, reset, back, on, word);
  root.append(h('div', { class: 'page' }, field, plaque, plan, slip, foot, live));

  let current: ContentId = view.nodes.find(n => n.state === 'open')?.id ?? view.nodes[0]!.id, busy = false, asked = 0;
  /** The node that was pressed once: now it says that the next press opens it. */
  let held: ContentId | null = null;
  /** The upper left corner of the sheet about a node, where it lies by itself. */
  let corner = { x: Infinity, y: Infinity };
  const seen = new Map<ContentId, Promise<readonly ChangeView[] | string>>();
  /** What the port says would change; a refusal comes back as its words. */
  const ask = (id: ContentId) => {
    let answer = seen.get(id);
    if (!answer) seen.set(id, (answer = client.preview('tree.open', { node: id, ...about }).catch((error: unknown) => (error instanceof Error ? error.message : String(error)))));
    return answer;
  };
  const mini = (id: ContentId, extra = '') => h('i', { class: `mini ${nodeRankOf(id)}${extra}`, style: `--arm:${attributeArtOf(paths.nodes.get(id)!.arm).ink}` }, svg(nodeIconOf(id)));
  const scores = (needs: readonly Need[]) => h('ul', { class: 'needs' }, ...needs.map(n => h('li', { class: n.have >= n.need ? 'met' : '', style: `--arm:${attributeArtOf(n.id).ink}` },
    h('b', null, n.name), h('span', { class: 'pips' }, ...Array.from({ length: n.need }, (_, i) => h('i', { class: i < n.have ? 'on' : '' }))), h('span', null, say('tree.score', { have: Math.min(n.have, n.need), need: n.need })))));
  const inHand = (have: number, need: number) => (have >= need ? ' enough' : '');

  /** Reached, needs met, and a node in hand. Anything else can only be planned. */
  const mayOpen = (n: TreeNode) => n.state === 'open' && view.points > 0;
  /** Everything about the pointed node, in the same corner every time. */
  const tell = async (): Promise<void> => {
    const n = paths.nodes.get(current)!, turn = ++asked, answer = n.state === 'owned' ? null : await ask(n.id);
    if (turn !== asked || signal.aborted) return;
    const where = arms(n).map(nameOf).filter(Boolean), way = n.state === 'owned' ? [] : paths.way(n.id), needs = needsOfAll(way.map(id => paths.nodes.get(id)!), self.attributes), aimed = goals.includes(n.id);
    const changes = Array.isArray(answer) ? (answer as readonly ChangeView[]) : [], worth = changes.filter(c => c.after !== n.text), refused = typeof answer === 'string' ? answer : null;
    const shown = worth.slice(0, 4);
    const go = n.state === 'owned' ? null : sheet({ tag: 'button', seed: 3, corner: 9, className: `act${mayOpen(n) ? '' : ' quiet'}` }, say(mayOpen(n) ? 'tree.open' : aimed ? 'tree.forget' : 'tree.aim'));
    go?.addEventListener('click', () => void choose(n.id));
    const paper = sheet({ seed: 21, kind: 'torn' },
      h('header', null, mini(n.id, ` big ${n.state}`), h('div', null, h('h2', null, n.name), where.length ? h('p', { class: 'where' }, ...where.flatMap((w, i) => [i ? ' + ' : null, h('b', { style: `color:${attributeArtOf(arms(n)[i]!).deep}` }, w)])) : null)),
      n.text ? h('p', { class: 'text' }, n.text) : null,
      shown.length ? h('dl', { class: 'changes' }, ...shown.flatMap(c => { const long = c.before.length + c.after.length > 14 ? ' long' : ''; return [h('dt', { class: long }, c.name), h('dd', { class: `${c.better === null ? '' : c.better ? 'good' : 'bad'}${long}` }, h('s', null, c.before), h('b', null, c.after))]; }), worth.length > shown.length ? h('dt', { class: 'rest' }, say('tree.more', { n: worth.length - shown.length })) : null) : null,
      Array.isArray(answer) && !answer.length ? h('p', { class: 'why' }, say('tree.same')) : null,
      n.state === 'closed' && way.length > 1 ? h('div', { class: 'way' }, h('span', null, say('tree.far', { n: way.length })), h('div', null, ...way.map(id => mini(id)))) : null,
      needs.length && n.state === 'closed' ? scores(needs) : n.state === 'closed' && n.needs ? h('p', { class: 'why' }, say('common.need', { what: n.needs })) : null,
      refused ? h('p', { class: 'why' }, refused) : null,
      go ? h('div', { class: 'do' }, go) : null);
    slip.style.setProperty('--arm', attributeArtOf(n.arm).ink);
    slip.replaceChildren(paper);
    slip.classList.remove('aside');
    const box = slip.getBoundingClientRect(), page = root.getBoundingClientRect();
    corner = { x: box.left - page.left, y: box.top - page.top };
    const spot = tags.get(n.id)!.button.querySelector('.hit')!.getBoundingClientRect();
    if (spot.right > box.left && spot.bottom > box.top) { slip.style.setProperty('--foot', `${foot.offsetHeight}px`); slip.classList.add('aside'); }
  };

  /** The plan, or the invitation to make one. */
  const draft = (): void => {
    const order = paths.plan(goals), needs = needsOfAll(order.map(id => paths.nodes.get(id)!), self.attributes), missing = needs.reduce((sum, n) => sum + Math.max(0, n.need - n.have), 0);
    plan.classList.toggle('on', order.length > 0);
    if (!order.length) { plan.replaceChildren(h('p', { class: 'dream' }, say('tree.planEmpty'))); return; }
    const clear = h('button', { type: 'button', class: 'clear', 'aria-label': say('tree.clear'), title: say('tree.clear') }, '\u00d7');
    clear.addEventListener('click', () => { goals.length = 0; sound.play('rustle'); refresh(); tags.get(current)!.button.focus(); });
    plan.replaceChildren(sheet({ seed: 33, kind: 'torn' }, h('h3', null, say('tree.plan')), clear,
      h('div', { class: 'row' }, ...order.map((id, i) => { const m = mini(id, `${goals.includes(id) ? ' goal' : ''}${i === 0 ? ' next' : ''}`); const b = h('button', { type: 'button', 'aria-label': paths.nodes.get(id)!.name, title: paths.nodes.get(id)!.name }, m); b.addEventListener('click', () => point(id, true)); return b; })),
      h('p', { class: `count${inHand(view.points, order.length)}` }, say('tree.planNodes', { n: order.length, have: view.points })),
      scores(needs),
      missing ? h('p', { class: `count${inHand(self.hero.points, missing)}` }, say('tree.planPoints', { n: missing, have: self.hero.points })) : null));
  };

  /** The golden thread: to the pointed node, and along the plan. */
  const wind = (): void => {
    const order = paths.plan(goals), here = paths.nodes.get(current)!, all = [...order], more = here.state === 'closed' ? paths.way(current, new Set(order)) : [];
    for (const id of more) if (!all.includes(id)) all.push(id);
    const have = new Set(view.nodes.filter(n => n.state === 'owned').map(n => n.id)), steps: [ContentId, ContentId][] = [];
    for (const id of all) { const from = paths.around(id).find(o => have.has(o)); have.add(id); if (from) steps.push([from, id]); }
    grove.thread(steps);
    for (const [id, tag] of tags) { const i = all.indexOf(id); tag.step.textContent = i < 0 ? '' : String(i + 1); tag.button.classList.toggle('on-way', i >= 0); tag.button.classList.toggle('goal', goals.includes(id)); }
  };

  const refresh = (): void => {
    for (const n of view.nodes) {
      const { button, needs } = tags.get(n.id)!, read = needsOf(n, self.attributes), short = read.filter(x => x.have < x.need);
      for (const state of ['owned', 'open', 'closed']) button.classList.toggle(state, n.state === state);
      // Only what is still missing is written under a name; the rest waits in the corner.
      needs.replaceChildren(...(n.id === held ? [h('b', { class: 'next-press' }, say('tree.open'))] : n.state !== 'closed' ? [] : read.length ? short.map(x => h('b', { style: `--arm:${attributeArtOf(x.id).ink}` }, `${x.name} ${x.need}`)) : n.needs ? [h('b', null, n.needs)] : []));
      button.setAttribute('aria-label', `${n.name}, ${say(n.state === 'owned' ? 'tree.stateOwned' : n.state === 'open' ? 'tree.stateOpen' : 'tree.stateClosed')}. ${n.text} ${n.needs ? say('common.need', { what: n.needs }) : ''}`);
      button.tabIndex = n.id === current ? 0 : -1;
      button.classList.toggle('here', n.id === current);
    }
    purse.replaceChildren(...Array.from({ length: Math.min(9, view.points) }, (_, i) => h('i', { class: 'seed', style: `--i:${i}` }, svg(nodeIconOf('centre')))), h('span', null, view.points === 1 ? say('tree.point') : view.points ? say('tree.points', { n: view.points }) : say('tree.none')), h('small', null, say('tree.most', { n: view.nodes.filter(n => n.state === 'owned').length - 1, most: view.most })));
    reset.hidden = view.nodes.filter(n => n.state === 'owned').length < 2;
    draft(); wind();
    notes.write(self.hero, other, goals);
    void tell();
  };

  const point = (id: ContentId, focus = false): void => {
    if (held && id !== held) { held = null; refresh(); }
    if (id !== current) { sound.play('hover'); tags.get(current)!.button.classList.remove('here'); tags.get(current)!.button.tabIndex = -1; current = id; tags.get(id)!.button.classList.add('here'); tags.get(id)!.button.tabIndex = 0; wind(); void tell(); }
    grove.point(id);
    if (focus) tags.get(id)!.button.focus();
  };

  const choose = async (id: ContentId): Promise<void> => {
    if (busy) return;
    const n = paths.nodes.get(id)!;
    if (n.state === 'owned') { sound.play('hover'); return; }
    if (!mayOpen(n)) {
      const at = goals.indexOf(id);
      if (at < 0) { goals.push(id); sound.play('thread'); } else { goals.splice(at, 1); sound.play('rustle'); }
      refresh();
      return;
    }
    busy = true; held = null;
    root.classList.add('growing');
    try {
      const next = await client.send('tree.open', { node: id, ...about });
      if (signal.aborted) return;
      view = next; paths = new Paths(view, self.attributes); seen.clear();
      const reached = goals.indexOf(id);
      if (reached >= 0) goals.splice(reached, 1);
      refresh();
      live.textContent = `${n.name}, ${say('tree.stateOwned')}`;
      await grove.grow(id, view, moment => { if (moment === 'sap') sound.play('sap'); else if (moment === 'bloom') { sound.play('unfold'); sound.play(nodeRankOf(id) === 'crown' ? 'crown' : 'bloom'); } else sound.play('wake'); });
    } catch (error) { sound.play('denied'); word.textContent = error instanceof Error ? error.message : String(error); }
    busy = false;
    root.classList.remove('growing');
  };

  back.addEventListener('click', () => emit({ type: 'go', place: other ? `hero/${other}` : self.hero.place }));
  reset.title = say('tree.resetHint');
  reset.addEventListener('click', () => void (async () => {
    if (busy) return;
    busy = true;
    try {
      const next = await client.send('tree.reset', other ? about : null);
      if (signal.aborted) return;
      view = next; paths = new Paths(view, self.attributes); seen.clear();
      sound.play('fall');
      if (root.contains(reset)) tags.get(current)!.button.focus({ preventScroll: true });
      refresh();
      word.textContent = '';
      await grove.fold(view);
    } catch (error) { sound.play('denied'); word.textContent = error instanceof Error ? error.message : String(error); }
    busy = false;
  })());

  // ---- hand and keys. Opening spends a node, so the first press only shows what it is and the second opens it. A key has
  // walked there and read it; a plan costs nothing and is made at once, save by a finger, which has not seen it yet.
  let before: ContentId = current, touch = false;
  const idOf = (e: Event) => (e.target as Element).closest?.('[data-node]')?.getAttribute('data-node') ?? null;
  field.addEventListener('pointerover', e => { const id = idOf(e); if (id && e.pointerType !== 'touch') point(id); }, { signal });
  field.addEventListener('pointerdown', e => { before = current; touch = e.pointerType === 'touch'; }, { signal });
  field.addEventListener('focusin', e => { const id = idOf(e); if (id) point(id); }, { signal });
  field.addEventListener('click', e => {
    const id = idOf(e), byKey = e.detail === 0, seenBefore = byKey || !touch || before === id;
    touch = false;
    if (!id) return;
    point(id);
    if (!byKey && mayOpen(paths.nodes.get(id)!) && held !== id) { if (!busy) { held = id; sound.play('select'); refresh(); } } else if (seenBefore) void choose(id);
  }, { signal });
  const arrows: Record<string, readonly [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  field.addEventListener('keydown', e => { const go = arrows[e.key]; if (!go) return; e.preventDefault(); const to = paths.step(current, go[0], go[1]); if (to) point(to, true); }, { signal });
  root.addEventListener('pointermove', e => { const box = root.getBoundingClientRect(); stage.lean(((e.clientX - box.left) / box.width) * 2 - 1, ((e.clientY - box.top) / box.height) * 2 - 1); }, { signal });

  // ---- labels follow the paper
  const drift = chance(5), shake = new Map(view.nodes.map(n => [n.id, drift() * 3 - 1.5]));
  const follow = () => {
    const spots = [...tags].map(([id, tag]) => { const at = grove.at(id), p = stage.project(at), q = stage.project(at.clone().add(new Vector3(grove.reach(id), 0, 0))); return { id, tag, x: p.x, y: p.y, r: Math.max(22, q.x - p.x) }; });
    for (const { tag, id, x, y, r } of spots) { const s = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (tag.button.style.transform !== s) { tag.button.style.transform = s; tag.button.style.setProperty('--r', `${r.toFixed(1)}px`); tag.button.style.setProperty('--tilt', `${shake.get(id)!.toFixed(1)}deg`); } }
    for (const { id, flag, side } of ends) { const s = spots.find(p => p.id === id)!, tight = side > 0 && s.y > corner.y - 30 && s.x + s.r + 10 + flag.offsetWidth > corner.x; flag.style.transform = tight ? `translate(${s.x.toFixed(1)}px,${(s.y + s.r * 2.2).toFixed(1)}px) translate(-50%,0)` : `translate(${(s.x + side * (s.r + 10)).toFixed(1)}px,${s.y.toFixed(1)}px) translate(${side < 0 ? -100 : 0}%,-50%)`; }
  };
  onLeave(stage.clock.every(follow));

  refresh();
  stage.start();
  requestAnimationFrame(() => cover.classList.add('open'));
  sound.play('unfold');
  void glade.open();
  void grove.enter().then(() => grove.point(current));
  void stage.clock.wait(950).then(() => root.classList.add('ready'));
});
export default mount;
