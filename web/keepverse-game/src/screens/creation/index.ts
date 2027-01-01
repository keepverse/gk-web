import { armed, attributeArtOf, blot, homeOf, iconOf, itemImage, numberIconOf, pictureOf, portraitOf, puff, star } from '#art';
import { defineScreen, elementOf, h, rim, sheet, svg } from '#kit';
import { Refused, type ContentId, type HeroDraft, type NumberView } from '#port';
import { Stage, Vfx } from '#stage';
import { MathUtils, Vector3 } from 'three';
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
  let draft: HeroDraft = { name: '', species: view.species[0]!.id, stack: view.stacks[0]!.kind, weapon: view.weapons[0]!.base, attributes: Object.fromEntries(least) };
  const same = (a: HeroDraft, b: HeroDraft) => a.species === b.species && a.stack === b.stack && a.weapon === b.weapon && view.attributes.every(x => a.attributes[x.id] === b.attributes[x.id]);
  let maybe: HeroDraft | null = null, shown: readonly NumberView[] = [], asked = 0, done = false;
  const known = new Map<string, Promise<readonly NumberView[] | null>>();
  const ask = (d: HeroDraft) => {
    const key = JSON.stringify([d.species, d.stack, d.weapon, view.attributes.map(a => d.attributes[a.id])]);
    let answer = known.get(key);
    if (!answer) known.set(key, (answer = client.preview('hero.create', d).catch((error: unknown) => { if (!(error instanceof Refused)) known.delete(key); return null; })));
    return answer;
  };

  // ---- the page. The scene aims at the middle of what the two sides, the ideas and the plinth leave free.
  const NEAR = 0.74, PITCH = 0.5, main = h('main', { class: `make${settings.textScale > 1.12 ? ' large' : ''}` });
  root.append(main);
  let sides = { from: 0, to: 0 };
  const free = () => {
    const ruler = h('i', { style: 'position:absolute;left:var(--mid);width:calc(100cqw - var(--arms) - var(--side));height:var(--rem)' });
    main.append(ruler);
    // With little room between the sides the plinth puts one thing under the other, and only the name one looks at is shown.
    main.classList.toggle('tight', ruler.offsetWidth < ruler.getBoundingClientRect().height * 36);
    const wide = root.clientWidth, high = Math.max(1, root.clientHeight), shape = wide / high, middle = ruler.offsetLeft / wide, room = ruler.offsetWidth / wide;
    ruler.remove();
    sides = { from: (middle - room / 2) * wide, to: (middle + room / 2) * wide };
    // What must be seen, from the heads at the back to the feet in front, takes seven tenths of the page; with less room the eye steps back.
    const top = (hanging.offsetTop + hanging.offsetHeight) / high, foot = plinth.offsetTop / high - 0.012, near = NEAR * Math.max(1, Math.min(1.5, 0.64 / Math.max(0.1, foot - top)));
    const away = 30.5 * near * Math.max(1, 1.62 / shape), world = 2 * away * Math.tan(MathUtils.degToRad(13)) * shape, at = Volvelle.stand;
    // The feet of the chosen one stand on the plinth: the camera looks as far past them as that takes.
    const down = Math.atan((foot - 0.5) * 2 * Math.tan(MathUtils.degToRad(13))), y = 1.5, rise = y - at.y, back = away * Math.cos(PITCH), up = away * Math.sin(PITCH) + rise, z = at.z + up / Math.tan(PITCH + down) - back;
    return { look: { x: (0.5 - middle) * world, y, z, near }, spread: Math.max(0.56, Math.min(1, ((room * world) / 2 - 0.9) / 4.3)) };
  };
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
  }), hanging = h('div', { class: 'ideas', role: 'group', 'aria-label': say('creation.ideas') }, ...ideas, h('small', { 'aria-hidden': 'true' }, say('creation.ideas')));
  const arms = view.weapons.map((w, i) => {
    // What is special about a weapon comes before its plain numbers.
    const lines = [...w.gifts].sort((a, b) => Number(a.op === 'flat') - Number(b.op === 'flat')).slice(0, 2);
    const b = h('button', { type: 'button', class: 'arm', role: 'radio', style: `--tilt:${[-1.4, 0.9, -0.7][i % 3]}deg` }, h('i', { class: 'under', style: `clip-path:${rim(i + 80, 'torn')}` }), h('i', { style: `clip-path:${rim(i + 30)}` }),
      h('span', { class: 'arm-art' }, h('img', { src: itemImage(w), alt: '' })), h('span', { class: 'arm-on' }, h('b', null, w.name), ...lines.map(g => h('span', null, g.text))));
    weigh(b, () => (w.base === draft.weapon ? null : { ...draft, weapon: w.base }));
    b.addEventListener('click', () => change({ ...draft, weapon: w.base }), { signal });
    return b;
  });
  // The fourth choice is none: then it fights with what its people is born with, which the card shows.
  const born = h('img', { alt: '' }), blow = h('span', null), blowKind = h('span', null), bare = h('button', { type: 'button', class: 'arm bare', role: 'radio', style: '--tilt:1.1deg' }, h('i', { class: 'under', style: `clip-path:${rim(83, 'torn')}` }), h('i', { style: `clip-path:${rim(33)}` }),
    h('span', { class: 'arm-art' }, born), h('span', { class: 'arm-on' }, h('b', null, say('creation.bare')), blow, blowKind));
  weigh(bare, () => (draft.weapon === null ? null : { ...draft, weapon: null }));
  bare.addEventListener('click', () => change({ ...draft, weapon: null }), { signal });
  arms.push(bare);
  const weaponOf = (i: number) => view.weapons[i]?.base ?? null, people = (id: ContentId) => view.species.find(s => s.id === id)!, strong = (d: HeroDraft, stack = d.stack) => people(d.species).bodies[stack] ?? 0;
  const brings = view.species.map(() => h('b', null));
  const persons = view.species.map((s, i) => {
    const b = h('button', { type: 'button', class: 'person', role: 'radio', style: `--home-pale:${homeOf(s.id).pale}` }, h('i', { style: `clip-path:${rim(s.name.length + 110, 'torn')}` }), h('em', null, s.name), h('span', { class: 'tip' }, s.gift, brings[i]!));
    weigh(b, () => (s.id === draft.species ? null : { ...draft, species: s.id }));
    for (const on of ['pointerenter', 'focus']) b.addEventListener(on, () => { volvelle.eager = s.id; }, { signal });
    for (const off of ['pointerleave', 'blur']) b.addEventListener(off, () => { if (volvelle.eager === s.id) volvelle.eager = null; }, { signal });
    b.addEventListener('click', () => change({ ...draft, species: s.id }), { signal });
    return b;
  });
  /** One step along the wheel. */
  const step = (by: number) => { const all = view.species; change({ ...draft, species: all[(all.findIndex(s => s.id === draft.species) + by + all.length) % all.length]!.id }); };
  // The same as the arrow keys, for a hand without a keyboard.
  const turns = ([[-1, 'mark.left', 'creation.before'], [1, 'mark.right', 'creation.after']] as const).map(([by, icon, name]) => h('button', { type: 'button', class: `round-act turn${by > 0 ? ' on' : ''}`, tabindex: '-1', 'aria-label': say(name), onclick: () => step(by) }, svg(iconOf(icon))));

  // ---- who marches along: the same page tells of the chosen people and of the stack
  const mates = view.stacks.map((s, i) => {
    const b = h('button', { type: 'button', class: 'mate', role: 'radio' }, h('span', { class: 'mate-face', style: `clip-path:${rim(i + 130, 'cut', 9)}` }, h('img', { src: portraitOf(s.kind, 'warband'), alt: '' })), h('u', null), h('b', null, s.name));
    weigh(b, () => (s.kind === draft.stack ? null : { ...draft, stack: s.kind }));
    for (const on of ['pointerenter', 'focus']) b.addEventListener(on, () => { told(s.kind); }, { signal });
    for (const off of ['pointerleave', 'blur']) b.addEventListener(off, () => { told(draft.stack); }, { signal });
    b.addEventListener('click', () => change({ ...draft, stack: s.kind }), { signal });
    return b;
  });
  // Every text lies in the same place and only one can be seen, so the page never grows or shrinks.
  const gifts = view.species.map(s => h('p', null, s.gift, ...s.skills.map(k => h('span', { class: 'born' }, svg(iconOf(k.id)), h('b', null, k.name), ` ${k.text}`)))), words = view.stacks.map(s => h('p', null, h('b', null), ` ${s.text}`)), troopNumbers = h('div', { class: 'troop-numbers' });
  const told = (kind: ContentId) => words.forEach((w, i) => w.classList.toggle('told', view.stacks[i]!.kind === kind));
  const plinth = paper('plinth', 21, h('div', { class: 'gift' }, ...gifts),
    h('div', { class: 'troop' }, h('div', { class: 'mates', role: 'radiogroup', 'aria-label': say('creation.stack'), onkeydown: group('Left Right', () => mates) }, ...mates), h('div', { class: 'troop-on' }, h('div', { class: 'words' }, ...words), troopNumbers)));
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

  // ---- the wheel turns under a hand: drag it, roll it, or press who stands on it
  const reel = h('div', { class: 'reel' }), crowd = h('div', { class: 'people', role: 'radiogroup', 'aria-label': say('creation.people'), onkeydown: group('Left Right', () => persons) }, ...persons);
  let held: { at: number; id: number } | null = null, rolled = 0, dragged = false;
  for (const at of [reel, crowd]) {
    at.addEventListener('pointerdown', e => { if (!done && e.isPrimary && e.button === 0) { held = { at: e.clientX, id: e.pointerId }; dragged = false; } }, { signal });
    at.addEventListener('wheel', e => { e.preventDefault(); rolled += e.deltaY + e.deltaX; if (Math.abs(rolled) > 50) { step(Math.sign(rolled)); rolled = 0; } }, { signal, passive: false });
  }
  root.addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.id) return;
    const far = e.clientX - held.at;
    if (!dragged && Math.abs(far) < 9) return;
    if (!dragged) { dragged = true; reel.setPointerCapture(held.id); reel.classList.add('held'); }
    held.at = e.clientX;
    volvelle.spin(-far / (root.clientWidth * 0.085));
    if (volvelle.front !== draft.species) change({ ...draft, species: volvelle.front }, undefined, true);
  }, { signal });
  for (const end of ['pointerup', 'pointercancel'] as const) root.addEventListener(end, e => { if (held?.id !== e.pointerId) return; held = null; reel.classList.remove('held'); if (dragged) volvelle.choose(draft.species); }, { signal });
  // A drag that ends over someone is not a press on them.
  crowd.addEventListener('click', e => { if (dragged) { e.stopPropagation(); dragged = false; } }, { signal, capture: true });

  plinth.append(...turns);
  main.append(
    reel, h('header', { class: 'head' }, back, h('h1', null, say('creation.title'))),
    crowd,
    hanging,
    h('div', { class: 'arms', role: 'radiogroup', 'aria-label': say('creation.weapon'), onkeydown: group('Up Down', () => arms) }, ...arms),
    plinth, paper('points', 33, h('div', { class: 'pool' }, left, coins), ...rows.map(r => r.node), heroNumbers),
    h('div', { class: 'sign' }, h('label', null, h('i', { style: `clip-path:${rim(71, 'torn')}` }), h('span', null, say('creation.name')), name), begin, word));
  const first = free(), stage = new Stage(scene, settings, { ...first.look, pitch: PITCH });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const volvelle = stage.add(new Volvelle(stage)), vfx = stage.add(new Vfx(stage.clock, { blot, star, puff }));
  const fit = () => { const f = free(); volvelle.spread = f.spread; if (!done) stage.rest(f.look); }, watch = new ResizeObserver(fit);
  watch.observe(root); watch.observe(plinth);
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
    const moved = now.filter(n => before.get(n.id)?.value !== n.value).sort((a, b) => Number(b.id === 'troop/bodies') - Number(a.id === 'troop/bodies')).slice(0, 4), used = { hero: 0, troop: 0 };
    for (const n of moved) {
      const who = n.id.startsWith('troop') ? 'troop' : 'hero', old = before.get(n.id), by = old ? Math.round((value(n) - value(old)) * 10) / 10 : value(n), i = used[who]++;
      const p = stage.project(volvelle.crown(who)), f = h('div', { class: `float${by < 0 ? ' down' : ''}` }, old ? `${by < 0 ? '\u2212' : '+'}${Math.abs(by)}` : '', h('small', null, old ? n.name.replace(/^.*: /, '') : `${n.name} ${say('creation.opens')}`));
      root.append(f);
      const x = p.x - f.offsetWidth / 2, y = Math.max(f.offsetHeight * (used[who] - 1), p.y - f.offsetHeight * (0.6 + i * 0.95));
      void f.animate([{ transform: `translate(${x}px,${y + 46}px) scale(.3)`, opacity: 0 }, { transform: `translate(${x}px,${y}px) scale(1.15)`, opacity: 1, offset: 0.16 }, { transform: `translate(${x}px,${y - 6}px)`, opacity: 1, offset: 0.7 }, { transform: `translate(${x}px,${y - 44}px)`, opacity: 0 }], { duration: 1500, delay: i * 90, easing: 'ease-out', fill: 'backwards' }).finished.then(() => f.remove(), () => f.remove());
    }
  };

  const show = (before: HeroDraft | null) => {
    const used = worn(draft), rest = view.points - used;
    ideas.forEach((b, i) => b.setAttribute('aria-pressed', String(same(draft, view.presets[i]!.draft))));
    arms.forEach((b, i) => { const on = weaponOf(i) === draft.weapon; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    persons.forEach((b, i) => { const on = view.species[i]!.id === draft.species; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    mates.forEach((b, i) => { const on = view.stacks[i]!.kind === draft.stack; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    gifts.forEach((g, i) => g.classList.toggle('told', view.species[i]!.id === draft.species)); told(draft.stack);
    // Every warband is worth the same, so another hero brings other numbers.
    const own = people(draft.species);
    view.stacks.forEach((s, i) => {
      const n = strong(draft, s.kind), count = mates[i]!.querySelector('u')!, was = count.textContent;
      count.textContent = String(n); if (was && was !== String(n)) again(count, 'bump');
      words[i]!.firstElementChild!.textContent = `${n} ${s.name}`; mates[i]!.setAttribute('aria-label', `${n} ${s.name}. ${s.text}`);
    });
    const marching = view.stacks.find(s => s.kind === draft.stack)!;
    view.species.forEach((s, i) => { brings[i]!.textContent = say('creation.brings', { n: s.bodies[draft.stack] ?? 0, name: marching.name }); });
    born.src = pictureOf(armed(own.id), 'warband');
    blow.textContent = say(own.blow.range > 1 ? 'creation.blowFar' : 'creation.blowNear', { power: own.blow.power, range: own.blow.range });
    blowKind.textContent = own.blow.tags.join(', '); blowKind.style.color = elementOf(own.blow.tags).deep;
    plinth.style.setProperty('--home-deep', homeOf(draft.species).deep);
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
  function change(next: HeroDraft, point?: { id: ContentId; up: boolean }, byHand = false): void {
    if (done) return;
    const before = draft;
    draft = next; maybe = null; word.textContent = '';
    if (name.value !== next.name) name.value = next.name;
    show(before);
    void count();
    if (next.species !== before.species && byHand) { volvelle.turned(next.species); sound.play('hover'); }
    else if (next.species !== before.species) { volvelle.choose(next.species); sound.play('unfold'); void stage.clock.wait(330).then(() => vfx.dust(volvelle.feet(draft.species)!.setY(0.2), 5, 1.1)); }
    if (next.stack !== before.stack) { void volvelle.muster(next.stack); sound.play('rustle'); }
    if (strong(next) !== strong(before)) { const more = strong(next) > strong(before); void stage.clock.wait(next.stack !== before.stack || byHand ? 0 : 420).then(() => { void volvelle.headcount(strong(draft)); sound.play(more ? 'select' : 'rustle'); }); }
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
    } else if (next.species === before.species && next.stack === before.stack && next.weapon === before.weapon) sound.play('select');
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
  const box = () => root.getBoundingClientRect(), rides = persons.map(() => ({ k: 0, lift: 0, tall: 0, off: 0 }));
  stage.add({ update: dt => {
    // The chosen name settles on the edge of the plinth; the others stay over their heads, and none lies on another.
    const edge = plinth.offsetTop, middle = plinth.offsetLeft, soon = settings.reducedMotion ? 1 : Math.min(1, dt * 7);
    const tags = persons.flatMap((b, i) => {
      const id = view.species[i]!.id, feet = volvelle.feet(id), head = volvelle.head(id);
      if (!feet || !head) return [];
      const top = stage.project(head), high = b.offsetHeight, room = b.offsetWidth / 2;
      return [{ b, ride: rides[i]!, front: id === draft.species, x: Math.max(sides.from + room, Math.min(sides.to - room, top.x)), y: top.y - high * 0.45, wide: b.offsetWidth * 0.86, high: high * 0.94, tall: Math.round(stage.project(feet).y - top.y) }];
    });
    const laid: { x: number; y: number; wide: number; high: number }[] = [];
    for (const t of tags.filter(t => !t.front).sort((p, q) => q.y - p.y)) {
      let y = t.y;
      for (const o of laid) if (Math.abs(o.x - t.x) < (o.wide + t.wide) / 2 && Math.abs(o.y - y) < (o.high + t.high) / 2) y = o.y - (o.high + t.high) / 2;
      laid.push({ ...t, y });
      t.ride.lift += (y - t.y - t.ride.lift) * soon;
    }
    for (const { b, ride, front, x, y, tall } of tags) {
      ride.k += ((front ? 1 : 0) - ride.k) * soon;
      b.style.transform = `translate(-50%, -50%) translate(${(x + (middle - x) * ride.k).toFixed(1)}px, ${(y + ride.lift + (edge - y - ride.lift) * ride.k).toFixed(1)}px)`;
      if (Math.abs(ride.tall - tall) > 2) { ride.tall = tall; b.style.setProperty('--tall', `${tall}px`); }
      // What is said of someone at the side of the wheel leans to its middle, where there is room.
      const off = Math.max(-1, Math.min(1, (x - middle) / (plinth.offsetWidth * 0.45)));
      if (Math.abs(ride.off - off) > 0.05) { ride.off = off; b.style.setProperty('--off', off.toFixed(2)); }
    }
  } });
  root.addEventListener('pointermove', e => { const b = box(); stage.lean(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1); }, { signal });

  // ---- the page opens
  show(null);
  await Promise.all([volvelle.load(view.species.map(s => s.id), draft.species, draft.weapon, draft.stack, strong(draft)), vfx.load(), count()]);
  if (signal.aborted) return;
  stage.start();
  root.classList.add('ready');
  sound.play('unfold');
  void volvelle.rise();
  await stage.clock.wait(420);
  main.classList.add('in');
}, 'cover');
export default mount;
