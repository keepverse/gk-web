import { figureOf, figurePicture, headstone, heldBy, homeOf, iconOf, type Known, keep, moon, pine, portraitOf, ridge } from '#art';
import { chance, defineScreen, ease, h, rim, sheet, svg } from '#kit';
import { Shut } from '#places';
import { type HeroBrief, Refused } from '#port';
import { cut, Puppet, Stage, Tome } from '#stage';
import css from './title.css?inline';

/** Where figures stand on the star of the cover. */
const alone = [[0, 0.2, 2.35]] as const, together = [[-3.1, 0.5, 1.72], [0.15, -0.9, 1.78], [3.2, 0.7, 1.72]] as const;

/** Whoever stands on the cover. Where the one the player was is dead it is a stone. */
type Stands = Known & { stone?: boolean };
const known = (hero: HeroBrief, over = false): Stands => ({ ...(over ? { stone: true } : {}), ...briefly(hero) });
const briefly = (hero: HeroBrief): Known => ({ kind: hero.species, weapon: hero.worn.Weapon?.base ?? null, worn: hero.worn });

export const mount = defineScreen(css, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' });
  root.append(scene, h('div', { class: 'cover' }));
  const view = await client.read('title');
  if (signal.aborted) return;
  const stage = new Stage(scene, settings, { x: -0.7, y: 0.5, z: -0.6, near: 1, pitch: 0.74 });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const { clock } = stage;

  // ---- the book, and who stands on it
  stage.add(new Tome(clock, false));
  const book = stage.add(new Shut(clock, { name: say('title.game'), line: say('title.line') })), d = chance(12);
  const people = (await client.read('creation').catch(() => null))?.presets.map(({ draft }): Known => ({ kind: draft.species, weapon: draft.weapon })) ?? [];
  const troupes = new Map<string, Promise<Puppet[]>>(), standing = new Set<Puppet>();
  /** The figures of one line of the list: one hero, or all the peoples when nobody is written yet. */
  const troupe = (kinds: readonly Stands[], spots: readonly (readonly [number, number, number])[]) => {
    const key = JSON.stringify(kinds);
    let made = troupes.get(key);
    if (!made) troupes.set(key, (made = Promise.all(kinds.slice(0, spots.length).map(async (kind, i) => {
      const art = figureOf(heldBy(kind)), [x, z, size] = spots[i]!, puppet = kind.stone ? new Puppet(await cut(headstone(chance(11), kind.kind), { thick: 20, margin: 5 }), { size: size * 0.8, hover: 0, sway: {}, seed: 1, facing: 1 }, clock)
        : new Puppet(await cut(figurePicture(kind), { thick: 10 }), { size: art.size * size, hover: art.hover, sway: art.sway, seed: i * 2.3 + 1, facing: 1 }, clock);
      puppet.root.position.set(x, 0, z); puppet.stand(0);
      book.stand.add(puppet.root); standing.add(puppet);
      return puppet;
    }))));
    return made;
  };
  onLeave(() => standing.forEach(p => p.dispose()));
  stage.add({ update: (_dt, now) => standing.forEach(p => p.update(now)) });
  let shown = '', asked = 0, out: Puppet[] = [];
  const show = async (kinds: readonly Stands[], spots: readonly (readonly [number, number, number])[]) => {
    const key = JSON.stringify(kinds);
    if (key === shown || leaving) return;
    shown = key;
    const turn = ++asked, old = out, next = await troupe(kinds, spots);
    out = [];
    await Promise.all(old.map(p => clock.tween(190, k => p.stand(1 - k), ease.in)));
    if (turn !== asked) return;
    out = next;
    sound.play('unfold', 0.6);
    await Promise.all(next.map((p, i) => clock.wait(i * 90).then(() => clock.tween(760, k => { if (turn === asked) p.stand(k); }, ease.spring))));
  };
  const first = () => known(view.saves[0]!.hero, !!view.saves[0]!.over);
  const showNobody = () => show(people, together);

  // ---- the list
  let leaving = false;
  const word = h('p', { class: 'refused', role: 'alert' });
  const leave = async (go: () => Promise<{ place: Parameters<typeof emit>[0] extends infer E ? E extends { type: 'go'; place: infer P } ? P : never : never }>) => {
    if (leaving) return;
    leaving = true; asked++;
    root.classList.add('leaving'); sound.play('select');
    try {
      const { place } = await go();
      sound.play('page');
      void Promise.all(out.map(p => clock.tween(240, k => p.stand(1 - k), ease.in)));
      stage.look({ x: -9.2, z: -0.6, y: 0, near: 0.66, pitch: 0.95 });
      void book.unlock(1150);
      await clock.wait(620);
      emit({ type: 'go', place });
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      leaving = false; root.classList.remove('leaving'); word.textContent = error.message; sound.play('denied'); void book.shut();
    }
  };
  const watch = (b: HTMLElement, look: () => void) => {
    for (const on of ['pointerenter', 'focus']) b.addEventListener(on, () => { if (on === 'pointerenter') sound.play('hover'); book.eager = 1; look(); }, { signal });
    for (const off of ['pointerleave', 'blur']) b.addEventListener(off, () => { book.eager = 0; }, { signal });
  };

  const tales = view.saves.map((save, i) => {
    const { hero } = save, home = homeOf(hero.species), over = !!save.over, note = save.over || save.note || say('title.unwritten');
    const b = h('button', { type: 'button', class: `tale${over ? ' over' : ''}`, 'aria-label': `${say('title.continue', { name: hero.name })}. ${say('common.level', { n: hero.level })}. ${note}`, style: `--wait:${260 + Math.min(i, 5) * 90}ms;--tilt:${(i % 2 ? 0.7 : -0.6)}deg;--home:${home.ink};--home-pale:${home.pale};--home-deep:${home.deep}` },
      h('i', { class: 'tale-back', style: `clip-path:${rim(i + 40, 'torn')}` }), h('i', { style: `clip-path:${rim(i + 7)}` }),
      h('span', { class: 'tale-window' }), h('span', { class: 'tale-bust' }, h('img', { src: portraitOf(hero.species, 'warband'), alt: '' })),
      h('span', { class: 'tale-on' }, h('strong', null, hero.name), h('span', null, note)),
      h('span', { class: 'seal', style: `--xp:${hero.xpToNext ? hero.xp / hero.xpToNext : 1}` }, h('b', null, hero.level)), over ? h('i', { class: 'mourning', 'aria-hidden': 'true' }) : null);
    watch(b, () => void show([known(hero, over)], alone));
    b.addEventListener('click', () => void leave(() => client.send('save.open', { save: save.id })), { signal });
    return b;
  });
  const begin = view.canStartNew ? sheet({ tag: 'button', seed: 8, corner: 10, className: `act begin${tales.length ? ' quiet' : ''}` }, svg(iconOf('mark.quill')), say('title.new')) : null;
  if (begin) {
    begin.style.setProperty('--wait', `${300 + Math.min(tales.length, 5) * 90}ms`);
    watch(begin, () => void showNobody());
    begin.addEventListener('click', () => void leave(async () => ({ place: 'creation' })), { signal });
  }
  const buttons = [...tales, ...(begin ? [begin] : [])];
  root.append(h('main', { class: 'tales' }, h('h1', { class: 'sr' }, say('title.game')),
    tales.length ? h('h2', { class: 'tales-head' }, say('title.tales')) : h('p', { class: 'tales-none' }, say('title.fresh')),
    tales.length ? h('ol', { class: `tale-list${tales.length > 4 ? ' long' : ''}` }, ...tales.map(t => h('li', null, t))) : null, begin, view.lost ? h('p', { class: 'lost' }, view.lost === 1 ? say('title.lost') : say('title.lostMany', { n: view.lost })) : null, word));
  root.addEventListener('keydown', e => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    buttons[(buttons.indexOf(e.target as HTMLElement) + step + buttons.length) % buttons.length]?.focus();
  }, { signal });
  root.addEventListener('pointermove', e => { const b = root.getBoundingClientRect(); stage.lean(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1); }, { signal });

  // ---- the light comes up
  const [things] = await Promise.all([
    book.furnish([
      { picture: ridge(d, '#6f6a9f', '#a59bc6', 200, 1), x: 6, out: 2.3, size: 1.9, turn: 0.02 }, { picture: keep('#433d70', '#8079ad', '#ffd27a'), x: 2.2, out: 3.2, size: 1.7, turn: 0.1 },
      { picture: pine(d, '#1f5552', '#5d9a86'), x: 7.6, out: 3.3, size: 1.6, turn: -0.12 }, { picture: pine(d, '#163f45', '#3f8379'), x: 9.3, out: 2.8, size: 1.5, turn: -0.3 }, { picture: moon(), x: 4.9, out: 3.4, size: 1.4, turn: 0.1 },
    ]),
    tales.length ? troupe([first()], alone) : troupe(people, together),
  ]);
  if (signal.aborted) return;
  stage.scene.add(things);
  stage.start();
  root.classList.add('ready');
  await clock.wait(250);
  if (root.contains(buttons[0]!)) buttons[0]!.focus({ preventScroll: true });
  void (tales.length ? show([first()], alone) : showNobody());
  book.eager = 0;
}, 'cover');
export default mount;
