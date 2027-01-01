import { attributeArtOf, blot, homeOf, iconOf, itemIconOf, numberIconOf, portraitOf, puff, star, weaponPictureOf } from '#art';
import { defineScreen, h, rim, sheet, svg } from '#kit';
import { Refused, type ContentId, type HeroDraft, type NumberView } from '#port';
import { Stage, Vfx } from '#stage';
import { Vector3 } from 'three';
import css from './creation.css?inline';
import { Volvelle } from './volvelle.ts';

type Child = Node | string | null;
const paper = (className: string, seed: number, ...children: Child[]) => h('section', { class: `paper ${className}` }, h('i', { class: 'under', style: `clip-path:${rim(seed + 50, 'torn')}` }), h('i', { style: `clip-path:${rim(seed)}` }), h('div', null, ...children));
const again = (node: HTMLElement, name: string) => { node.classList.remove(name); void node.offsetWidth; node.classList.add(name); };

/** A hero without a class: people, weapon, points and a name, in any order. Each choice shows what it would change. */
export const mount = defineScreen(css, async ({ root, client, emit, theme, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' });
  root.append(scene, h('div', { class: 'cover' }, h('h2', null, say('common.loading'))));
  const view = await client.read('creation');
  if (signal.aborted) return;
  // ---- the draft. Scores the page starts with are given; everything above them is a point.
  const least = new Map(view.attributes.map(a => [a.id, a.score])), worn = (d: HeroDraft) => view.attributes.reduce((sum, a) => sum + (d.attributes[a.id] ?? a.score) - a.score, 0);
  let draft: HeroDraft = { name: '', species: view.species[0]!.id, weapon: view.weapons[0]!.base, attributes: Object.fromEntries(least) };
  const people = () => view.species.find(s => s.id === draft.species)!, same = (a: HeroDraft, b: HeroDraft) => a.species === b.species && a.weapon === b.weapon && view.attributes.every(x => a.attributes[x.id] === b.attributes[x.id]);
  let maybe: HeroDraft | null = null, shown: readonly NumberView[] = [], asked = 0, done = false;
  const known = new Map<string, Promise<readonly NumberView[] | null>>();
  const ask = (d: HeroDraft) => {
    const key = JSON.stringify([d.species, d.weapon, view.attributes.map(a => d.attributes[a.id])]);
    let answer = known.get(key);
    if (!answer) known.set(key, (answer = client.preview('hero.create', d).catch((error: unknown) => { if (!(error instanceof Refused)) known.delete(key); return null; })));
    return answer;
  };

  // ---- the page. The scene aims at the middle of what the two sides leave free.
  const NEAR = 0.74, main = h('main', { class: `make${settings.textScale > 1.12 ? ' large' : ''}` });
  root.append(main);
  const free = () => {
    const ruler = h('i', { style: 'position:absolute;left:var(--mid);width:calc(100cqw - var(--arms) - var(--side))' });
    main.append(ruler);
    const wide = root.clientWidth, shape = wide / Math.max(1, root.clientHeight), middle = ruler.offsetLeft / wide, room = ruler.offsetWidth / wide;
    ruler.remove();
    const world = 2 * 30.5 * NEAR * Math.max(1, 1.62 / shape) * Math.tan((13 * Math.PI) / 180) * shape;
    return { x: (0.5 - middle) * world, spread: Math.max(0.62, Math.min(1, ((room * world) / 2 - 1.2) / 3.72)) };
  };
  const stage = new Stage(scene, settings, { x: free().x, y: 1.5, z: 0.5, near: NEAR, pitch: 0.5 });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const volvelle = stage.add(new Volvelle(stage)), vfx = stage.add(new Vfx(stage.clock, { blot, star, puff }));
  /** Shows what a choice would do while it is only looked at. */
  const weigh = (node: HTMLElement, change: () => HeroDraft | null) => {
    for (const on of ['pointerenter', 'focus']) node.addEventListener(on, () => { if (on === 'focus' && !node.matches(':focus-visible')) return; maybe = change(); void count(); }, { signal });
    for (const off of ['pointerleave', 'blur']) node.addEventListener(off, () => { maybe = null; void count(); }, { signal });
  };
  const group = (keys: string, buttons: () => HTMLElement[]) => (e: KeyboardEvent) => {
    const all = buttons(), step = e.key === `Arrow${keys.split(' ')[0]}` ? -1 : e.key === `Arrow${keys.split(' ')[1]}` ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = all[(all.indexOf(e.target as HTMLElement) + step + all.length) % all.length]!;
    next.click(); next.focus();
  };

  const ideas = view.presets.map((p, i) => {
    const b = h('button', { type: 'button', class: 'idea', 'aria-pressed': 'false', style: `--i:${i};--home:${homeOf(p.draft.species).ink}` }, h('i', { style: `clip-path:${rim(i + 60, 'torn')}` }),
      h('span', { class: 'idea-face' }, h('img', { src: portraitOf(p.draft.species, 'warband'), alt: '' })), h('b', null, p.name), h('span', { class: 'tip' }, p.text));
    weigh(b, () => p.draft);
    b.addEventListener('click', () => change({ ...p.draft, name: draft.name || p.draft.name }), { signal });
    return b;
  });
  const arms = view.weapons.map((w, i) => {
    // What is special about a weapon comes before its plain numbers.
    const lines = [...w.gifts].sort((a, b) => Number(a.op === 'flat') - Number(b.op === 'flat')).slice(0, 2);
    const b = h('button', { type: 'button', class: 'arm', role: 'radio', style: `--tilt:${[-1.4, 0.9, -0.7][i % 3]}deg` }, h('i', { class: 'under', style: `clip-path:${rim(i + 80, 'torn')}` }), h('i', { style: `clip-path:${rim(i + 30)}` }),
      h('span', { class: 'arm-art' }, svg(weaponPictureOf(w.base) ?? itemIconOf(w.base))), h('span', { class: 'arm-on' }, h('b', null, w.name), ...lines.map(g => h('span', null, g.text))));
    weigh(b, () => (w.base === draft.weapon ? null : { ...draft, weapon: w.base }));
    b.addEventListener('click', () => change({ ...draft, weapon: w.base }), { signal });
    return b;
  });
  const persons = view.species.map((s, i) => {
    const b = h('button', { type: 'button', class: 'person', role: 'radio', style: `--home-pale:${homeOf(s.id).pale}` }, h('i', { style: `clip-path:${rim(i + 110, 'torn')}` }), h('em', null, s.name), h('span', { class: 'tip' }, s.gift));
    weigh(b, () => (s.id === draft.species ? null : { ...draft, species: s.id }));
    b.addEventListener('click', () => change({ ...draft, species: s.id }), { signal });
    return b;
  });

  const gift = h('p', { class: 'gift' }), troopFace = h('img', { alt: '' }), troopName = h('b', null), troopNumbers = h('div', { class: 'troop-numbers' });
  const plinth = paper('plinth', 21, gift, h('div', { class: 'troop' }, h('span', { class: 'troop-face' }, troopFace), troopName, troopNumbers));
  plinth.setAttribute('aria-live', 'polite');

  // ---- points
  const coins = h('div', { class: 'coins', 'aria-hidden': 'true' }, ...Array.from({ length: view.points }, (_, i) => h('i', { class: 'coin', style: `--i:${i}` }))), left = h('h2', null);
  const score = (id: ContentId) => draft.attributes[id] ?? least.get(id)!;
  const raised = (id: ContentId, to: number): HeroDraft => ({ ...draft, attributes: { ...draft.attributes, [id]: to } });
  const rows = view.attributes.map(a => {
    const art = attributeArtOf(a.id), pips = Array.from({ length: view.maximum }, (_, i) => h('span', { class: `pip${i < a.score ? ' base' : ''}` }, h('i', null)));
    const node = h('div', { class: 'row', role: 'slider', tabindex: '0', 'aria-label': a.name, 'aria-valuemin': a.score, 'aria-valuemax': view.maximum, style: `--here:${art.ink}` },
      h('span', { class: 'row-disc' }, svg(art.icon)), h('div', null, h('b', null, a.name), h('small', { title: a.gives }, a.gives)), h('div', { class: 'pips' }, ...pips));
    const room = () => Math.min(view.maximum, score(a.id) + view.points - worn(draft));
    const set = (to: number) => {
      const now = score(a.id), next = Math.max(a.score, Math.min(room(), to));
      if (next === now) { if (to > now && now < view.maximum) again(coins, 'short'); sound.play('denied'); return; }
      change(raised(a.id, next), { id: a.id, up: next > now });
      maybe = null;
    };
    /** Which score a press at this pip means: fill up to it, or take the last one back. */
    const meant = (i: number) => (i + 1 === score(a.id) ? i : i + 1);
    const look = (to: number | null) => {
      const now = score(a.id), next = to === null ? now : Math.max(a.score, Math.min(room(), to));
      pips.forEach((p, i) => { p.classList.toggle('maybe', i >= now && i < next); p.classList.toggle('off', i < now && i >= next); });
      maybe = next === now ? null : raised(a.id, next);
      void count();
    };
    pips.forEach((p, i) => { p.addEventListener('pointerenter', () => { sound.play('hover'); look(meant(i)); }, { signal }); p.addEventListener('click', e => { e.stopPropagation(); set(meant(i)); }, { signal }); });
    node.addEventListener('pointerenter', () => look(score(a.id) + 1), { signal });
    node.addEventListener('pointerleave', () => look(null), { signal });
    // The whole row is a target: one press, one point.
    node.addEventListener('click', () => set(score(a.id) + 1), { signal });
    node.addEventListener('focus', () => { if (node.matches(':focus-visible')) look(score(a.id) + 1); }, { signal });
    node.addEventListener('blur', () => look(null), { signal });
    node.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, '+': 1, ArrowLeft: -1, '-': -1 }[e.key];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') rows[(rows.findIndex(r => r.node === node) + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length]!.node.focus();
      else if (step) { set(score(a.id) + step); look(score(a.id) + step); } else return;
      e.preventDefault();
    }, { signal });
    return { a, art, node, pips, look };
  });
  const heroNumbers = h('div', { class: 'numbers', role: 'group', 'aria-label': say('creation.numbers') });

  // ---- the name and the signature
  const name = h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: say('creation.nameHint') }), word = h('p', { class: 'word', role: 'alert' });
  const begin = sheet({ tag: 'button', seed: 5, corner: 10, className: 'act' }, say('creation.begin'));
  name.addEventListener('input', () => { draft = { ...draft, name: name.value }; word.textContent = ''; }, { signal });
  name.addEventListener('keydown', e => { if (e.key === 'Enter') void finish(); e.stopPropagation(); }, { signal });
  begin.addEventListener('click', () => void finish(), { signal });
  const back = h('button', { type: 'button', class: 'round-act', 'aria-label': say('creation.leave'), onclick: () => { sound.play('select'); emit({ type: 'go', place: 'title' }); } }, svg(iconOf('mark.left')));

  main.append(
    h('header', { class: 'head' }, back, h('h1', null, say('creation.title'))),
    h('div', { class: 'people', role: 'radiogroup', 'aria-label': say('creation.people'), onkeydown: group('Left Right', () => persons) }, ...persons),
    h('div', { class: 'ideas', role: 'group', 'aria-label': say('creation.ideas') }, ...ideas, h('small', { 'aria-hidden': 'true' }, say('creation.ideas'))),
    h('div', { class: 'arms', role: 'radiogroup', 'aria-label': say('creation.weapon'), onkeydown: group('Up Down', () => arms) }, ...arms),
    plinth, paper('points', 33, h('div', { class: 'pool' }, left, coins), ...rows.map(r => r.node), heroNumbers),
    h('div', { class: 'sign' }, h('label', null, h('i', { style: `clip-path:${rim(71, 'torn')}` }), h('span', null, say('creation.name')), name), begin, word));
  const fit = () => { const f = free(); volvelle.spread = f.spread; if (!done) stage.look({ x: f.x }); }, watch = new ResizeObserver(fit);
  watch.observe(root);
  onLeave(() => watch.disconnect());

  // ---- numbers: what is, and what would be
  const chips = new Map<string, HTMLElement>();
  const chip = (n: NumberView): HTMLElement => {
    let c = chips.get(n.id);
    if (!c) {
      c = h('div', { class: `number${/skill\./.test(n.id) ? ' skill' : ''}`, title: n.name }, svg(numberIconOf(n.id)), h('b', null), h('u', null), h('small', null, n.name), h('em', null));
      chips.set(n.id, c);
      (n.id.startsWith('troop') ? troopNumbers : heroNumbers).append(c);
    }
    return c;
  };
  const value = (n: NumberView) => Number.parseFloat(n.value);
  const count = async (): Promise<void> => {
    const turn = ++asked, want = maybe, now = await ask(draft), then = want ? await ask(want) : null;
    if (turn !== asked || signal.aborted || !now) return;
    const before = new Map(shown.map(n => [n.id, n])), after = new Map((then ?? now).map(n => [n.id, n])), here = new Set(now.map(n => n.id)), first = !shown.length;
    for (const n of now) {
      const c = chip(n), to = after.get(n.id), old = before.get(n.id), [, b, u, small] = [...c.children] as HTMLElement[];
      if (!first && !old) again(c, 'born'); else if (old && old.value !== n.value) again(c, 'bump');
      b!.textContent = n.value; small!.textContent = n.name;
      c.classList.remove('opens'); c.classList.toggle('closes', !to); c.children[4]!.textContent = to ? '' : say('creation.closes');
      const moves = !!to && to.value !== n.value;
      c.classList.toggle('moves', moves); c.classList.toggle('down', moves && value(to) < value(n));
      u!.textContent = moves ? to.value : '';
      c.style.order = String(now.indexOf(n));
      c.setAttribute('aria-label', `${n.name} ${n.value}${moves ? ` → ${to.value}` : ''}`);
    }
    for (const n of after.values()) if (!here.has(n.id)) { const c = chip(n); c.classList.add('opens'); c.classList.remove('closes', 'moves'); c.children[1]!.textContent = n.value; c.children[4]!.textContent = say('creation.opens'); c.style.order = '90'; }
    for (const [id, c] of chips) if (!here.has(id) && !after.has(id)) { c.remove(); chips.delete(id); }
    if (!first && shown !== now) lift(before, now);
    shown = now;
  };
  /** What just changed rises from whom it changed. */
  const lift = (before: ReadonlyMap<string, NumberView>, now: readonly NumberView[]) => {
    const moved = now.filter(n => before.get(n.id)?.value !== n.value).slice(0, 4), used = { hero: 0, troop: 0 };
    for (const n of moved) {
      const who = n.id.startsWith('troop') ? 'troop' : 'hero', old = before.get(n.id), by = old ? Math.round((value(n) - value(old)) * 10) / 10 : value(n), i = used[who]++;
      const p = stage.project(volvelle.crown(who)), f = h('div', { class: `float${by < 0 ? ' down' : ''}` }, old ? `${by < 0 ? '\u2212' : '+'}${Math.abs(by)}` : '', h('small', null, old ? n.name.replace(/^.*: /, '') : `${n.name} ${say('creation.opens')}`));
      root.append(f);
      const x = p.x - f.offsetWidth / 2, y = Math.max(f.offsetHeight * (used[who] - 1), p.y - f.offsetHeight * (0.6 + i * 0.95));
      void f.animate([{ transform: `translate(${x}px,${y + 46}px) scale(.3)`, opacity: 0 }, { transform: `translate(${x}px,${y}px) scale(1.15)`, opacity: 1, offset: 0.16 }, { transform: `translate(${x}px,${y - 6}px)`, opacity: 1, offset: 0.7 }, { transform: `translate(${x}px,${y - 44}px)`, opacity: 0 }], { duration: 1500, delay: i * 90, easing: 'ease-out', fill: 'backwards' }).finished.then(() => f.remove(), () => f.remove());
    }
  };

  const show = (before: HeroDraft | null) => {
    const used = worn(draft), rest = view.points - used, s = people(), home = homeOf(s.id);
    ideas.forEach((b, i) => b.setAttribute('aria-pressed', String(same(draft, view.presets[i]!.draft))));
    arms.forEach((b, i) => { const on = view.weapons[i]!.base === draft.weapon; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    persons.forEach((b, i) => { const on = view.species[i]!.id === draft.species; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    plinth.style.setProperty('--home-deep', home.deep);
    gift.textContent = s.gift; troopName.textContent = s.troop.name; troopFace.src = portraitOf(s.troop.kind, 'warband');
    left.textContent = rest ? say('creation.left', { n: rest }) : say('creation.placed');
    coins.classList.toggle('spent', !rest);
    [...coins.children].forEach((c, i) => c.classList.toggle('gone', i >= rest));
    let late = 0;
    for (const r of rows) {
      const n = score(r.a.id);
      r.pips.forEach((p, i) => {
        const on = i < n, was = p.classList.contains('on');
        p.classList.remove('maybe', 'off'); p.classList.toggle('far', i >= n + rest);
        if (on && !was && before) p.style.setProperty('--late', `${late++ * 70}ms`);
        p.classList.toggle('on', on);
      });
      r.node.setAttribute('aria-valuenow', String(n)); r.node.setAttribute('aria-valuetext', say('creation.score', { name: r.a.name, n, max: view.maximum, gives: r.a.gives }));
    }
  };

  /** Every choice goes through here, a preset or a single point alike. */
  function change(next: HeroDraft, point?: { id: ContentId; up: boolean }): void {
    if (done) return;
    const before = draft;
    draft = next; maybe = null; word.textContent = '';
    if (name.value !== next.name) name.value = next.name;
    show(before);
    void count();
    if (next.species !== before.species) { volvelle.choose(next.species); sound.play('unfold'); void stage.clock.wait(330).then(() => vfx.dust(volvelle.feet(draft.species)!.setY(0.2), 5, 1.1)); } 
    if (next.weapon !== before.weapon) { void volvelle.arm(next.weapon); sound.play('swing', 0.7); }
    if (point) {
      const r = rows.find(x => x.a.id === point.id)!;
      again(r.node, 'struck');
      sound.play(point.up ? 'select' : 'rustle');
      if (point.up) {
        sound.play('ward', 0.5);
        void volvelle.perform(r.art.who, r.art.pose);
        const at = volvelle.chest(r.art.who);
        vfx.scraps(at, [r.art.ink, theme.goldLight, theme.paperLight], 20, 0.7); vfx.light(at, r.art.ink, 9, 500);
        stage.kick(0.04, 0.05, 0.5);
      }
    } else if (next.species === before.species && next.weapon === before.weapon) sound.play('select');
  }

  const finish = async (): Promise<void> => {
    if (done) return;
    done = true; word.textContent = '';
    sound.play('select');
    let place;
    try { ({ place } = await client.send('hero.create', draft)); } catch (error) {
      if (!(error instanceof Refused)) throw error;
      done = false; word.textContent = error.message; again(word, 'shaken'); sound.play('denied');
      if (!draft.name.trim()) name.focus(); else again(coins, 'short');
      return;
    }
    // The moment. Nobody has to wait for it: any press goes on.
    let gone = false;
    const go = () => { if (gone) return; gone = true; emit({ type: 'go', place }); };
    setTimeout(() => { for (const press of ['pointerdown', 'keydown'] as const) root.addEventListener(press, go, { signal, once: true }); }, 250);
    main.classList.add('signed'); root.classList.add('signed'); (document.activeElement as HTMLElement | null)?.blur();
    sound.play('page');
    stage.look({ x: 0, y: 2.5, z: 1.6, near: 0.58, pitch: 0.36 });
    await volvelle.finish(() => {
      const at = volvelle.feet(draft.species)!, high = at.clone().add(new Vector3(0, 3, 0));
      sound.play('won'); sound.play('unfold');
      vfx.light(high, theme.goldLight, 26, 1500); void vfx.star(at.clone().add(new Vector3(0, 2.6, -1)), theme.gold, theme.goldLight, 3);
      vfx.scraps(high, [theme.gold, theme.goldLight, theme.paperLight, homeOf(draft.species).ink], 110, 1.3); vfx.sparks(at.clone().setY(1), theme.goldLight, 50, 1.6); vfx.dust(at.setY(0.2), 9, 1.5);
      stage.kick(0, 0.3, 1);
      root.append(h('div', { class: 'risen', role: 'status' }, h('div', null, h('i', { class: 'under', style: `clip-path:${rim(91, 'torn')}` }), h('i', { style: `clip-path:${rim(92, 'torn')}` }), h('h2', null, draft.name)), h('p', null, say('creation.rises'))));
    });
    await stage.clock.wait(900);
    go();
  };

  // ---- names ride on the wheel
  const box = () => root.getBoundingClientRect(), rides = persons.map(() => ({ k: 0 }));
  stage.add({ update: dt => {
    // The chosen name settles on the edge of the plinth; the others stay at their feet.
    const edge = plinth.offsetTop, middle = plinth.offsetLeft;
    persons.forEach((b, i) => {
      const id = view.species[i]!.id, at = volvelle.feet(id);
      if (!at) return;
      const front = id === draft.species, ride = rides[i]!, foot = stage.project(at.clone().add(new Vector3(0, 0.02, 0.5))), top = stage.project(at.clone().add(new Vector3(0, 2.7, 0)));
      ride.k += ((front ? 1 : 0) - ride.k) * Math.min(1, settings.reducedMotion ? 1 : dt * 7);
      b.style.transform = `translate(-50%, -50%) translate(${(foot.x + (middle - foot.x) * ride.k).toFixed(1)}px, ${(foot.y + (edge - foot.y) * ride.k).toFixed(1)}px)`;
      b.style.setProperty('--tall', `${Math.round(Math.abs(foot.y - top.y))}px`);
    });
  } });
  root.addEventListener('pointermove', e => { const b = box(); stage.lean(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1); }, { signal });

  // ---- the page opens
  show(null);
  await Promise.all([volvelle.load(view.species.map(s => ({ id: s.id, troop: s.troop.kind })), draft.weapon), vfx.load(), count()]);
  if (signal.aborted) return;
  volvelle.choose(draft.species);
  stage.start();
  root.classList.add('ready');
  sound.play('unfold');
  void volvelle.rise();
  await stage.clock.wait(420);
  main.classList.add('in');
});
export default mount;
