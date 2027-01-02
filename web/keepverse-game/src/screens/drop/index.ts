import { afterFight, bandCss, gathered, things } from '#band';
import { attributeArtOf, blot, dressedParts, iconOf, portraitOf, puff, soul, star } from '#art';
import { changeLine, defineScreen, elementOf, groupChanges, grouped, h, needPips, rim, sheet, svg, waiting, type ChangeGroup } from '#kit';
import type { HeroView, SkillView } from '#port';
import { farewell, lastFight, lastRites, peopleCss, readBond, toMourn, wasTold } from '#people';
import { Stage, Vfx } from '#stage';
import css from './drop.css?inline';
import { Scene, type Places } from './scene.ts';

const lock = '<svg viewBox="0 0 32 36"><path d="M7 15C4 -3 28 -3 25 15L30 16L29 35L3 35L2 16ZM11 15L21 15C22 4 10 4 11 15Z" fill="currentColor" fill-rule="evenodd"/></svg>';
const order = { plain: 0, wrought: 1, fabled: 2 } as const;

/** The reward: the fight pays, the parcels open from the plainest to the rarest, and the player takes one. */
export const mount = defineScreen(`${peopleCss}\n${bandCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading')));
  const scene = h('div', { class: 'scene' });
  root.append(scene, cover);
  const [view, hero, bond, legion, altar, troop, burden] = await Promise.all([client.read('drop'), client.read('hero'), readBond(client), client.read('legion').catch(() => null), client.read('altar').catch(() => null), client.read('camp').then(c => c.troops[0] ?? null, () => null), client.read('burden').catch(() => null)]);
  if (signal.aborted) return;
  // Whoever died comes before everything that was won.
  const rites = bond.wounds.over || toMourn(bond.wounds).length ? await lastRites(client) : null;
  if (rites) { emit({ type: 'go', place: rites }); return; }
  const items = view.items.map(i => i.item);

  // ---- the page
  const card = ({ item, changes }: (typeof view.items)[number], i: number) => {
    const groups = groupChanges(changes, hero.skills, troop?.name ?? null), own = item.gifts.filter(g => item.fabled !== null && g.from === item.fabled),
      // A named find says its rule in one sentence; the pieces of that rule are not told again.
      told = groups.filter(g => g.words && !own.some(o => o.source === g.title)), counted = groups.filter(g => !g.words).map(g => { const loss = g.lines.find(l => l.better === false), gain = g.lines.find(l => l.better !== false), front = [gain, loss].filter(l => l !== undefined); return { ...g, lines: [...front, ...g.lines.filter(l => !front.includes(l))] }; });
    // Folded it shows three, each with its best and its worst: a card must not hide what is lost.
    const first = counted.findIndex(g => g.lines.some(l => l.better === false)); if (first > 2) counted.splice(2, 0, ...counted.splice(first, 1));
    const worse = counted.slice(3).filter(g => g.lines.some(l => l.better === false)).length;
    const wear = sheet({ tag: 'button', seed: i + 3, corner: 9, className: 'act' }, say('drop.wear')), keep = sheet({ tag: 'button', seed: i + 13, corner: 7, className: 'act quiet' }, say('drop.keep'));
    wear.addEventListener('click', e => { e.stopPropagation(); void take(i, true); }); keep.addEventListener('click', e => { e.stopPropagation(); void take(i, false); });
    const now = hero.worn[item.slot];
    const many = changes.length > 5;
    const node = h('article', { class: `find ${item.rarity}${many ? ' many' : ''}`, tabindex: '-1', role: 'group', 'aria-label': `${item.name}, ${say(`item.${item.rarity}`)}` },
      h('i', { class: 'find-back', style: `clip-path:${rim(i + 70)}` }), h('i', { class: 'find-face', style: `clip-path:${rim(i + 60)}` }), h('span', { class: 'rarity' }, say(`item.${item.rarity}`)),
      h('div', { class: 'find-on' }, h('div', { class: 'find-head' }, h('h2', null, item.name), item.once ? h('small', { class: 'of-the-dead' }, say('item.once', { name: item.once })) : null, now ? h('small', null, say('drop.instead', { name: now.name })) : null),
        ...own.map(g => h('p', { class: 'rule' }, g.text)),
        ...told.flatMap(g => g.lines.map(l => { const gone = l.after.length < l.before.length; return h('p', { class: `rule${gone ? ' gone' : ''}` }, gone ? l.before : l.after); })),
        h('ul', { class: 'about' }, ...counted.map(g => h('li', null, subject(g, hero, troop?.kind ?? null), h('div', { class: 'chgs' }, g.title ? h('span', { class: 'subject' }, g.title) : null, ...g.lines.map(l => changeLine(l)))))),
        many && counted.length > 3 ? h('div', { class: 'rest' }, ...counted.slice(3).map(g => subject(g, hero, troop?.kind ?? null)), say('drop.more', { n: counted.length - 3 }), worse ? h('em', null, say('drop.worse', { n: worse })) : null) : null,
        groups.length ? null : h('p', null, say('drop.same')),
        ...waiting(item.gifts, hero.attributes).map(s => h('div', { class: 'shut' }, svg(lock), h('div', null, s.text, ' ', ...s.needs.map(n => needPips(n, attributeArtOf(n.score), say('common.short', { n: n.minimum - n.have })))))),
        h('div', { class: 'choose' }, wear, keep)));
    node.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') choose(i); });
    node.addEventListener('focusin', () => choose(i));
    node.addEventListener('click', () => choose(i));
    return node;
  };
  const cards = view.items.map(card), finds = h('div', { class: 'finds' }, ...cards);
  const rank = h('b', null, ''), badge = h('div', { class: 'rank' }, h('i', null), h('i', null), rank), bar = h('b', null), souls = altar?.last.reduce((n, t) => n + t.souls, 0) ?? 0, gained = h('span', null, say('drop.xp', { n: view.xp }));
  const spend = h('p', null, [hero.hero.points ? say(hero.hero.points === 1 ? 'drop.point' : 'drop.points', { n: hero.hero.points }) : '', hero.hero.nodes ? say(hero.hero.nodes === 1 ? 'drop.node' : 'drop.nodes', { n: hero.hero.nodes }) : ''].filter(Boolean).join(', '));
  const growth = h('div', { class: 'growth', role: 'status' }, badge, h('div', { class: 'xp' }, bar, gained), souls ? h('p', { class: 'souls on' }, svg(soul()), say('drop.souls', { n: grouped(souls) })) : null, spend);
  const title = h('header', { class: 'title' }, h('i', { style: `clip-path:${rim(8)}` }), h('i', { style: `clip-path:${rim(9)}` }), h('h1', null, say('drop.title')), view.cost ? h('p', { class: 'cost' }, view.cost) : null), taken = gathered(burden?.last?.taken ?? []), haul = taken.length ? h('p', { class: 'haul' }, h('span', null, say('drop.taken')), things(taken)) : '';
  root.append(h('div', { class: 'veil' }), title, haul, growth, finds);

  // ---- the stage
  const stage = new Stage(scene, settings, { z: -1.2, y: 0.5, near: 0.64 });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff }));
  const world = stage.add(new Scene(stage, vfx, items.map(i => i.rarity), hero.hero.species));
  const places = (): Places => {
    const all = scene.getBoundingClientRect(), high = all.height;
    return {
      hero: { x: growth.offsetLeft + growth.offsetWidth * 0.44, foot: high * 0.79, tall: high * 0.47 },
      finds: cards.map(c => { const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2 - all.left, foot: high * 0.475, tall: Math.min(high * 0.335, b.width * 0.84) }; }),
    };
  };
  await Promise.all([vfx.load(), world.load(items, hero.hero.species, hero.worn)]);
  if (signal.aborted) return;
  world.place(places());
  const watch = new ResizeObserver(() => world.place(places()));
  watch.observe(scene);
  onLeave(() => watch.disconnect());

  // ---- choosing
  let chosen = -1, ready = false, done = false, quiet = !!legion, trying = 0;
  const choose = (i: number) => {
    if (!ready || done || i === chosen) return;
    chosen = i;
    sound.play('hover');
    cards.forEach((c, n) => c.classList.toggle('on', n === i));
    world.finds.forEach((f, n) => { f.chosen = n === i; });
    const item = items[i]!, place = places().finds[i]!, above = place.foot - (cards[i]!.getBoundingClientRect().top - scene.getBoundingClientRect().top);
    world.finds[i]!.lift = Math.max(0.12, Math.min(0.36, above / place.tall + 0.08));
    clearTimeout(trying);
    trying = setTimeout(() => { world.hero.shine = 1; void world.hero.wear(dressedParts(hero.hero.species, { ...hero.worn, [item.slot]: item })); }, 130);
  };
  const take = async (i: number, wear: boolean): Promise<void> => {
    if (!ready || done) return;
    done = true;
    const item = items[i]!;
    sound.play('select');
    try {
      const arrival = await client.send('drop.take', { item: item.id });
      if (wear) await client.send('gear.wear', { item: item.id }).catch(() => null);
      root.classList.add('taken'); cards[i]!.classList.add('mine');
      sound.play('swing');
      await Promise.all(world.finds.map((f, n) => n === i ? f.give(world.chest) : f.burn()));
      sound.play(item.rarity === 'plain' ? 'ward' : 'won');
      void vfx.sparks(world.chest, '#ffe08a', 40, 1.2); vfx.light(world.chest, '#ffd98a', 80, 700);
      if (!wear) void world.hero.wear(dressedParts(hero.hero.species, hero.worn));
      await world.hero.pose({ lean: -6, arm: -26, head: -4, cape: 12 }, 240);
      await stage.clock.wait(340);
      emit({ type: 'go', place: await afterFight(client, arrival.place) });
    } catch (error) {
      done = false;
      sound.play('denied');
      const note = h('p', { class: 'hush', role: 'alert' }, error instanceof Error ? error.message : String(error));
      root.append(note); setTimeout(() => note.remove(), 3200);
    }
  };

  // Anything pressed while the page performs makes it hurry.
  const hurry = () => { if (!ready && !quiet) stage.clock.rate = 7; };
  root.addEventListener('pointerdown', hurry, { signal });
  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (quiet) return;
    if (!ready) { hurry(); return; }
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, typed = Number(e.key);
    if (step || (typed && cards[typed - 1])) { const to = typed ? typed - 1 : (chosen + step + cards.length) % cards.length; cards[to]!.focus(); }
    else if (e.key === 'Enter' && cards.includes(e.target as HTMLElement)) void take(chosen, true);
    else return;
    e.preventDefault();
  }, { signal });
  root.addEventListener('pointermove', e => { const b = root.getBoundingClientRect(); stage.lean(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1); }, { signal });
  scene.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const at = cards.findIndex(c => { const b = c.getBoundingClientRect(); return e.clientX > b.left && e.clientX < b.right; }); if (at >= 0) choose(at); }, { signal });
  scene.addEventListener('pointerdown', e => { const at = cards.findIndex(c => { const b = c.getBoundingClientRect(); return e.clientX > b.left && e.clientX < b.right; }); if (at >= 0) choose(at); }, { signal });

  // ---- the page performs
  const clock = stage.clock, fill = (k: number) => { bar.style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; };
  const { level, xp, xpToNext } = hero.hero, full = xpToNext > 0 ? xp / xpToNext : 1;
  const shout = (text: string, extra = '') => { const s = h('div', { class: `shout ${extra}`, 'aria-hidden': 'true' }, h('i', { style: `clip-path:${rim(31, 'torn')}` }), h('i', { style: `clip-path:${rim(33)}` }), h('span', null, text)); root.append(s); setTimeout(() => s.remove(), 2400); };
  rank.textContent = view.levelled ? '' : String(level);
  fill(view.levelled ? 0.35 : Math.max(0, (xp - view.xp) / Math.max(1, xpToNext)));
  stage.start();
  cover.classList.add('open');
  setTimeout(() => cover.remove(), 800);
  const fight = lastFight(hero.hero.save, bond, legion?.leaders[0]?.id);
  if (legion && !wasTold(fight)) {
    // First those it cost, and those who would come. The rest waits.
    stage.dim = 0.5;
    await farewell(root, legion, altar?.last ?? [], bond, fight, {
      say, signal, home: view.home, sound: what => sound.play(what), ask: n => client.preview('legion.accept', { bodies: n }).catch((e: unknown) => (e instanceof Error ? e.message : String(e))),
      take: n => client.send('legion.accept', { bodies: n }).then(() => undefined),
    });
    if (signal.aborted) return;
    quiet = false;
    void clock.tween(500, k => { stage.dim = 0.5 * (1 - k); });
  }
  sound.play('unfold');
  world.open();
  await clock.wait(620);
  const from = view.levelled ? 0.35 : Math.max(0, (xp - view.xp) / Math.max(1, xpToNext));
  void Promise.all(world.finds.map((f, i) => clock.wait(i * 130).then(() => f.land()).then(() => sound.play('step'))));
  await clock.tween(700, k => fill(from + ((view.levelled ? 1 : full) - from) * k));
  if (view.levelled) {
    rank.textContent = String(level);
    badge.classList.add('up'); spend.classList.add('on');
    shout(say('drop.newLevel', { n: level }));
    sound.play('won');
    void clock.wait(200).then(() => clock.tween(600, k => fill(full * k)));
    await world.levelUp();
  } else if (hero.hero.points || hero.hero.nodes) spend.classList.add('on');

  for (const i of items.map((_, n) => n).sort((a, b) => order[items[a]!.rarity] - order[items[b]!.rarity])) {
    const find = world.finds[i]!, rare = items[i]!.rarity === 'fabled';
    if (rare) {
      // The candle goes down, the book leans in, and only then the paper gives way.
      sound.play('rustle');
      stage.look({ x: find.root.position.x * 0.72, y: 1, z: -1.6, near: 0.47 });
      await clock.tween(420, k => { stage.dim = 0.6 * k; });
      await find.reveal().then(() => { shout(items[i]!.name, 'name'); });
      sound.play('won');
      await clock.tween(700, k => { stage.dim = 0.6 * (1 - k); });
      await clock.wait(420);
      stage.look();
    } else { sound.play(items[i]!.rarity === 'wrought' ? 'rustle' : 'unfold'); await find.reveal(); if (items[i]!.rarity === 'wrought') sound.play('ward'); }
  }
  clock.rate = 1;
  cards.forEach((c, i) => { c.style.animationDelay = `${i * 70}ms`; c.classList.add('out'); });
  ready = true;
  root.classList.add('choosing');
  cards.forEach(c => c.setAttribute('tabindex', '0'));
  // The rarest is offered first.
  const first = items.reduce((best, item, i) => (order[item.rarity] > order[items[best]!.rarity] ? i : best), 0);
  cards[first]!.focus({ preventScroll: true });
  choose(first);
});
export default mount;

/** The picture of what a change is about. */
function subject(g: ChangeGroup<SkillView>, hero: HeroView, troop: string | null): HTMLElement {
  if (g.skill) return h('i', { class: 'disc', style: `--el:${elementOf(g.skill.tags).ink}` }, svg(iconOf(g.skill.id, g.skill.tags)));
  return h('i', { class: 'disc', style: `--el:${g.troop ? '#1b8577' : '#e3a72c'}` }, h('img', { src: portraitOf(g.troop && troop ? troop : hero.hero.species, 'warband'), alt: '' }));
}
