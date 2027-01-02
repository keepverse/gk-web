import { blot, puff, star } from '#art';
import { backs, bandCss, gathered, lieDown, losses, storesStrip, told, wake } from '#band';
import { defineScreen, h, sheet } from '#kit';
import type { Place } from '#port';
import { farewell, lastFight, lastRites, namedLost, peopleCss, placeAfter, readBond, toll, toMourn, untold, woundOf } from '#people';
import { Stage, Vfx } from '#stage';
import { Vector3 } from 'three';
import css from './camp.css?inline';
import { askForNight } from './rest.ts';
import { Camp, type ThingName } from './camp.ts';

interface Exit { name: ThingName; /** Null for a thing that stays in the camp. */ place: Place | null; button: HTMLButtonElement }

/** Home between fights. The ways out are things in the scene; each has a button lying over it. */
export const mount = defineScreen(`${peopleCss}\n${bandCss}\n${css}`, async ({ root, client, emit, theme, settings, say, sound, signal, onLeave }) => {
  const cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading'))), scene = h('div', { class: 'scene' });
  root.append(scene, cover);
  const [camp, contracts, hero, tree, compendium, legion, altar, people, bond, burden, lands] = await Promise.all([client.read('camp'), client.read('contracts'), client.read('hero'), client.read('tree'), client.read('compendium').catch(() => null), client.read('legion').catch(() => null), client.read('altar').catch(() => null), client.read('people').catch(() => []), readBond(client), client.read('burden').catch(() => null), client.read('lands').catch(() => null)]);
  const roads = await client.read('road').then(() => true, () => false);
  const [standard, companies] = await Promise.all([client.read('standard').catch(() => null), client.read('companies').catch(() => null)]);
  if (signal.aborted) return;

  // Whoever died comes before everything else.
  const rites = bond.wounds.over || toMourn(bond.wounds).length ? await lastRites(client) : null;
  if (rites) { emit({ type: 'go', place: rites }); return; }
  // Who is on the road has struck the camp.
  if (camp.hero.place === 'road') { emit({ type: 'go', place: 'road' }); return; }

  // A narrow screen steps back, so that the whole camp stays in view.
  const near = 0.66 * Math.max(1, 1.79 / Math.max(1.62, scene.clientWidth / Math.max(1, scene.clientHeight)));
  const stage = new Stage(scene, settings, { x: -0.15, y: 2.02, z: 0, near, pitch: 0.215 });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), land = stage.add(new Camp(stage, vfx, theme));
  await land.load({ camp, contracts, hero, tree, compendium, altar, friends: people.slice(1).filter(p => p.marches).map(p => ({ ...p, wound: woundOf(bond, p.id)?.tier ?? 0 })), wound: woundOf(bond, people[0]?.id ?? '')?.tier ?? 0, graves: [...namedLost(companies).map(l => ({ kind: l.species })), ...bond.wounds.graves], burden, roads, standard: standard && { how: standard.taken || !standard.name ? 'bare' : standard.flies ? 'flies' : 'rolled', colour: standard.patterns.find(p => p.on)?.colour ?? '#8c2f39' } });
  if (signal.aborted) return;

  // ---- the ways out
  const ways = h('nav', { class: `ways${lands?.lands.every(l => l.ago === null) ? ' fresh' : ''}`, tabindex: '-1', 'aria-label': say('camp.scene') });
  let leaving = false;
  const point = (name: ThingName, on: boolean) => {
    if (leaving) return;
    land.things.get(name)?.warm(on);
    if (!others && name === 'hero') land.things.get('self')?.warm(on); else if (!others && name === 'self') land.things.get('hero')?.warm(on);
    const t = land.things.get(name)!;
    stage.look(on ? { x: -0.15 + t.at.x * 0.08, near: near * 0.97 } : {});
    if (on) { sound.play('hover'); t.hop(); }
  };
  /** A night at the fire: it mends who is hurt, and somebody else takes a contract meanwhile. The rules say what it brings. */
  const rest = async (): Promise<void> => {
    if (leaving || root.querySelector('.night')) return;
    sound.play('rustle');
    const [after, board, fed] = await Promise.all([client.preview('camp.rest', null, 'wounds').catch((e: unknown) => (e instanceof Error ? e.message : String(e))), client.preview('camp.rest', null, 'contracts').catch(() => contracts), client.preview('camp.rest', null, 'burden').catch(() => null)]);
    if (signal.aborted) return;
    if (!await askForNight(root, { after, now: bond.wounds, missed: contracts.filter(c => !board.some(b => b.id === c.id)).map(c => c.title), kinds: new Map(people.map(p => [p.id, p.kind])), stores: burden && { now: burden.stores, then: fed?.stores ?? null } }, say, signal)) { exits.find(e => e.name === 'rest')!.button.focus({ preventScroll: true }); return; }
    if (leaving) return;
    leaving = true; root.classList.add('leaving', 'asleep'); sound.play('bloom');
    lieDown(camp.hero.save, burden?.stores);
    client.send('camp.rest', null).then(async to => { await stage.clock.wait(1100); emit({ type: 'go', place: await placeAfter(client, to.place) }); }, (error: unknown) => { leaving = false; root.classList.remove('leaving', 'asleep'); sound.play('denied'); speak(error instanceof Error ? error.message : String(error)); });
  };
  const go = (name: ThingName, place: Place | null): void => {
    if (!place) { void rest(); return; }
    if (leaving) return;
    leaving = true;
    sound.play('select');
    root.classList.add('leaving');
    const t = land.things.get(name)!;
    t.hop();
    // The camera walks there while the next page is being laid under this one.
    stage.look({ x: t.at.x, y: Math.min(2.4, t.tall * 0.5), z: t.at.z, near: 0.4 });
    if (place !== 'map') { emit({ type: 'go', place }); return; }
    // Who goes out onto the land is there only when the rules say so.
    client.send('land.enter', undefined).then(to => emit({ type: 'go', place: to.place }), (error: unknown) => {
      leaving = false; root.classList.remove('leaving'); stage.look({}); sound.play('denied');
      speak(error instanceof Error ? error.message : String(error));
    });
  };
  const exit = (name: ThingName, place: Place | null, text: string, news: string | null, sign: HTMLElement | null = null): Exit => {
    const button = h('button', { type: 'button', class: `way ${name}`, onclick: () => go(name, place), onpointerenter: () => point(name, true), onpointerleave: () => point(name, false), onfocus: () => { if (button.matches(':focus-visible')) point(name, true); }, onblur: () => point(name, false) },
      sheet({ seed: text.length, corner: 7, className: 'way-name' }, h('b', null, text), sign, news ? h('em', null, news) : null));
    return { name, place, button };
  };
  const nobody = !camp.troops.some(t => t.bodies), unruly = legion?.stacks.filter(s => s.short).length ?? 0;
  const ready = compendium?.creatures.flatMap(c => c.recipes).filter(r => r.ready && r.owned === null).length ?? 0;
  // One land needs no choosing. Who has never been out is shown where it begins, and the rest waits a little more quietly.
  const open = lands?.lands.filter(l => !l.closed).length, choice = (open ?? 0) > 1, walled = !!camp.at && !camp.at.land, fresh = !!open && lands!.lands.every(l => l.ago === null);
  const others = people.length > 1, spend = people.slice(1).reduce((n, p) => n + p.points + p.nodes, 0);
  const exits = [
    exit('hero', 'hero', say('camp.hero'), camp.hero.points ? say('camp.points', { n: camp.hero.points }) : null), exit('self', others ? 'people' : 'hero', say('camp.people'), spend ? say('camp.points', { n: spend }) : null), ...(open === 0 || walled ? [] : [exit('land', choice ? 'lands' : 'map', say('camp.land'), fresh ? say('camp.begin') : null)]), ...(walled ? [] : [exit('contracts', 'contracts', say('camp.contracts'), null)]),
    exit('tree', 'tree', say('camp.tree'), camp.hero.nodes ? say('camp.nodes', { n: camp.hero.nodes }) : null), ...(roads ? [] : [exit('title', 'title', say('camp.title'), null)]),
    exit('legion', 'legion', say('camp.legion'), legion?.after?.yielded ? say('camp.asks', { n: legion.after.yielded.bodies }) : nobody ? say('camp.nobody') : unruly ? say(unruly === 1 ? 'camp.unrulyOne' : 'camp.unruly', { n: unruly }) : null, burden?.line.some(b => b.pack.length) ? backs(burden, say) : null),
    // The signpost stands beside the legion, and a press on it is its own.
    ...(roads ? [exit('road', 'road', say('camp.road'), null)] : []),
    ...(land.things.has('market') ? [exit('market', 'market', burden!.peddler.name, say('camp.market'))] : []),
    ...(altar ? [exit('altar', 'altar', say('camp.altar'), altar.rites.some(r => r.one <= altar.souls) ? say('camp.souls', { n: altar.souls }) : null)] : []),
    exit('rest', null, say('camp.rest'), bond.wounds.hurt.length ? say(bond.wounds.hurt.length === 1 ? 'camp.hurtOne' : 'camp.hurt', { n: bond.wounds.hurt.length }) : null),
    ...(land.things.has('standard') ? [exit('standard', 'standard', standard!.name ?? say('standard.title'), standard!.taken ? say('camp.taken') : null)] : []),
    ...(land.things.has('graves') ? [exit('graves', 'graves', say('camp.graves'), null)] : []),
    ...(land.things.has('compendium') ? [exit('compendium', 'compendium', say('camp.compendium'), ready ? say('compendium.ready', { n: ready }) : null)] : []),
  ];
  // A hero alone is a second way to the same page, for the pointer only.
  const self = exits[1]!.button; if (!others) { self.tabIndex = -1; self.setAttribute('aria-hidden', 'true'); self.replaceChildren(); }
  ways.append(...exits.map(e => e.button));
  // The signpost leads to the roads, so the way out of the game has a small sign of its own.
  if (roads) ways.append(h('button', { type: 'button', class: 'out', onclick: () => { if (leaving) return; leaving = true; sound.play('select'); emit({ type: 'go', place: 'title' }); } }, say('camp.title')));
  // Whoever presses one of a stack sits down with that stack. The label of the legion still leads to all of them.
  const sitting = land.ranks.flatMap(r => {
    const s = legion?.stacks.find(x => x.kind === r.kind), known = companies?.companies.find(c => c.stack === s?.id);
    if (!s || !known) return [];
    const light = (on: boolean) => { if (leaving) return; r.puppet.sheet('glow', on ? 0.28 : 0); if (on) { sound.play('hover'); void r.puppet.pose({ lean: 7, head: -5 }, 170).then(() => r.puppet.pose({}, 420)); } };
    const button = h('button', { type: 'button', class: 'of-stack', tabindex: '-1', 'aria-label': `${say('company.sit')}: ${known.called}`, onpointerenter: () => light(true), onpointerleave: () => light(false), onclick: () => { if (leaving) return; leaving = true; sound.play('select'); emit({ type: 'go', place: `company/${s.id}` }); } }, h('span', null, known.called));
    return [{ ...r, button }];
  });
  ways.append(...sitting.map(s => s.button));

  // ---- who you are
  const { level, xp, xpToNext } = camp.hero, full = xpToNext > 0 ? Math.min(1, xp / xpToNext) : 1;
  const plate = h('header', { class: 'plate' }, sheet({ seed: 12, kind: 'torn' }, h('h1', null, camp.hero.name), h('div', { class: 'plate-row' }, h('strong', null, say('common.level', { n: level })),
    h('span', { class: 'xp', role: 'img', 'aria-label': say('camp.xp', { now: xp, next: xpToNext }) }, h('i', { style: `--full:${full}` }), h('small', null, xpToNext > 0 ? `${xp} / ${xpToNext}` : `${xp}`))), burden ? storesStrip(burden.stores, say, { was: wake(camp.hero.save) }) : null));

  // ---- what the camp has to say, one line at a time, from whoever stands there
  // What the last fight brought is told first; when some of it lies on the ground the player has been there already.
  const brought = burden?.last ? gathered([...burden.last.taken, ...burden.last.parts]) : [], notes = [...(brought.length && !burden!.ground.length ? [say('burden.onBacks', { what: told(brought, say) })] : []), ...camp.notes];
  const words = h('div', { class: 'words' }), all = h('ul', { class: 'sr' }, ...notes.map(n => h('li', null, n)));
  root.append(ways, plate, words, all);
  // A word that would run out on the next contract stays on the page; a press shows what was promised.
  if (camp.warnings.length) plate.after(h('button', { type: 'button', class: 'owed', onclick: () => { if (leaving) return; leaving = true; sound.play('select'); emit({ type: 'go', place: 'quests' }); } }, ...camp.warnings.map(w => h('span', null, w))));

  // ---- who did not come back: told once aloud, and then still to be seen until the next fight
  const fight = lastFight(camp.hero.save, bond, people[0]?.id), souls = altar?.last ?? [], goods = losses(burden?.last, say), tell = () => farewell(root, legion!, souls, bond, fight, { say, signal, goods, lost: camp.news?.won === false, sound: what => sound.play(what), ask: n => client.preview('legion.accept', { bodies: n }).catch((e: unknown) => (e instanceof Error ? e.message : String(e))), take: n => client.send('legion.accept', { bodies: n }).then(() => { emit({ type: 'go', place: 'camp' }); }) });
  const missed = legion && toll(legion, bond, say, () => { sound.play('rustle'); void tell(); });
  if (missed) plate.after(missed);
  let line = 0, said: HTMLElement | null = null;
  const speak = (own?: string) => {
    if (!(own || notes.length) || leaving || signal.aborted) return;
    said?.classList.add('went'); const old = said; setTimeout(() => old?.remove(), 260);
    said = h('div', { class: 'say', 'aria-hidden': 'true' }, h('i', null), h('span', null, own ?? notes[line % notes.length]!));
    words.append(said); land.speak(own ? line : line++);
    clearTimeout(next); next = setTimeout(() => speak(), 5600);
  };
  let next: ReturnType<typeof setTimeout>;
  onLeave(() => clearTimeout(next));

  // ---- buttons and words follow the scene
  const lay = () => {
    const wide = scene.clientWidth, high = scene.clientHeight;
    for (const { name, button } of exits) {
      const t = land.things.get(name)!, low = stage.project(t.at.clone().setY(-0.1)), top = stage.project(t.at.clone().setY(t.tall)), side = stage.project(new Vector3(t.at.x + t.wide / 2, 0, t.at.z));
      const half = Math.abs(side.x - low.x), x1 = Math.max(6, low.x - half), x2 = Math.min(wide - 6, low.x + half), y1 = Math.max(6, top.y), y2 = Math.min(high - 6, low.y);
      button.style.transform = `translate(${x1.toFixed(1)}px,${y1.toFixed(1)}px)`; button.style.width = `${Math.max(44, x2 - x1).toFixed(1)}px`; button.style.height = `${Math.max(44, y2 - y1).toFixed(1)}px`;
    }
    for (const { at, tall, button } of sitting) {
      const foot = stage.project(at), head = stage.project(at.clone().setY(at.y + tall * 0.9)), high_ = Math.max(44, foot.y - head.y), wide_ = Math.max(36, high_ * 0.48);
      button.style.transform = `translate(${(foot.x - wide_ / 2).toFixed(1)}px,${(foot.y - high_).toFixed(1)}px)`; button.style.width = `${wide_.toFixed(1)}px`; button.style.height = `${high_.toFixed(1)}px`;
    }
    if (said) { const p = stage.project(land.voice), w = said.offsetWidth / 2 + 10; said.style.left = `${Math.min(wide - w, Math.max(w, p.x)).toFixed(1)}px`; said.style.top = `${p.y.toFixed(1)}px`; }
  };
  stage.add({ update: lay });
  root.addEventListener('pointermove', e => { const b = scene.getBoundingClientRect(); stage.lean(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1); }, { signal });
  root.addEventListener('keydown', e => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    const list = exits.filter(x => others || x.name !== 'self').map(x => x.button), now = list.indexOf((root.getRootNode() as ShadowRoot).activeElement as HTMLButtonElement);
    list[(now < 0 ? 1 : now + step + list.length) % list.length]!.focus();
    e.preventDefault();
  }, { signal });

  // ---- the page opens
  stage.start();
  cover.classList.add('open'); setTimeout(() => cover.remove(), 900);
  root.classList.add('ready');
  sound.play('unfold');
  ways.focus({ preventScroll: true });
  if (legion && untold(legion, fight, goods)) void tell();
  void land.open().then(() => { root.classList.add('settled'); speak(); });
});
export default mount;
