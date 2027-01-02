import { homeOf, picture, planks, portraitOf } from '#art';
import { chance, defineScreen, deskCss, h, rim, sheet } from '#kit';
import type { CompendiumView, CreatureView, RecipeView, SetView } from '#port';
import css from './compendium.css?inline';
import { pic, portrait, seedOf, url, type Beast } from './creature.ts';
import { makeHerd, type Herd } from './herds.ts';
import { feast, partsOf, recipesOf } from './making.ts';
import { togetherOf } from './together.ts';

/** The book's pages about wild creatures: who they are, where they are, what their dead give and what can be made of it. */
export const mount = defineScreen(`${deskCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal }) => {
  let [view, sets]: [CompendiumView, readonly SetView[]] = await Promise.all([client.read('compendium'), client.read('sets')]);
  if (signal.aborted) return;
  const d = chance(77);
  let at = 0, busy = false, herds: Herd[] = [], beast: Beast | null = null, shut: (() => void) | null = null;

  const leave = (place: 'camp' | 'map' | 'hero' | 'chronicle') => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  const back = sheet({ tag: 'button', seed: 5, corner: 8, className: 'act quiet home' }, h('span', null, say(view.hero.place === 'map' ? 'common.backLand' : 'common.back')));
  back.addEventListener('click', () => leave(view.hero.place));
  const tales = sheet({ tag: 'button', seed: 6, corner: 8, className: 'act quiet other' }, h('span', null, say('chronicle.title')));
  tales.addEventListener('click', () => leave('chronicle'));
  const note = h('p', { class: 'note', role: 'alert' });
  const refuse = (error: unknown) => { sound.play('denied'); note.textContent = error instanceof Error ? error.message : String(error); note.classList.add('shown'); setTimeout(() => note.classList.remove('shown'), 3200); };

  /** To where they are: back to the land, or out onto it. */
  const meet = async () => {
    if (busy) return;
    busy = true; sound.play('select');
    try { emit({ type: 'go', place: view.hero.place === 'map' ? 'map' : (await client.send('land.enter', undefined)).place }); }
    catch (error) { busy = false; refuse(error); }
  };

  const make = async (r: RecipeView, card: HTMLElement) => {
    if (busy) return;
    busy = true; sound.play('select');
    const answer = client.send('good.make', { recipe: r.id });
    answer.catch(() => undefined);
    try {
      if (!settings.reducedMotion) {
        const to = card.querySelector('.medal')!.getBoundingClientRect();
        await Promise.all([...card.querySelectorAll<HTMLElement>('.ask .has')].map((t, k) => { const b = t.getBoundingClientRect(); return t.animate([{}, { transform: `translate(${to.left + to.width / 2 - b.left - b.width / 2}px,${to.top + to.height / 2 - b.top - b.height / 2}px) rotate(${k % 2 ? 300 : -300}deg) scale(.5)`, opacity: 0.2 }], { duration: 420, delay: k * 60, easing: 'cubic-bezier(.5,-.3,.8,.6)', fill: 'forwards' }).finished; }));
      }
      const now = await answer, c = view.creatures[at]!;
      if (signal.aborted) return;
      view = now; sets = await client.read('sets');
      const made = feast(r, c, say, () => { busy = false; leave('hero'); }, () => shut?.());
      refresh();
      room.append(made.root); book.inert = true; bar.inert = true;
      shut = () => { shut = null; busy = false; made.root.remove(); book.inert = false; bar.inert = false; sound.play('rustle'); making.querySelector<HTMLElement>(`[data-recipe="${CSS.escape(r.id)}"] button`)?.focus(); };
      sound.play(r.makes.rarity === 'fabled' ? 'crown' : 'won');
      made.first.focus();
    } catch (error) { refresh(); busy = false; refuse(error); }
  };

  // ---- the two pages
  const left = h('div', { class: 'leaf left' }), right = h('div', { class: 'leaf right' });
  let dead = h('section', null), making = h('section', null);
  /** Of this creature, once one of its pieces is there. */
  const together = h('div', { class: 'sets' });
  const belong = () => together.replaceChildren(...sets.filter(s => s.kind === view.creatures[at]?.kind && s.pieces.some(p => p.have)).map(s => togetherOf(s, say, () => void feed(s))));
  const feed = async (s: SetView) => {
    if (busy) return;
    busy = true;
    try { sets = await client.send('set.feed', { set: s.id }); view = await client.read('compendium'); sound.play('won'); refresh(); belong(); }
    catch (error) { refuse(error); }
    busy = false;
  };
  /** Parts and recipes as they are now. */
  const refresh = () => {
    const c = view.creatures[at]!, a = partsOf(c, say), b = recipesOf(c, say, { make: (r, card) => void make(r, card), hero: () => leave('hero') });
    dead.replaceWith(a); making.replaceWith(b); dead = a; making = b;
  };
  const sheets = (seed: number) => [h('i', { class: 'edges' }), h('i', { class: 'paper', style: `clip-path:${rim(seed)}` })];
  const open = (i: number) => {
    at = i;
    const c: CreatureView | undefined = view.creatures[i], land = homeOf(c?.kind ?? '');
    book.style.setProperty('--deep', land.deep); book.style.setProperty('--ink-of', land.ink);
    cover.src = url(endpaper(c?.kind ?? ''));
    if (!c) { left.replaceChildren(...sheets(501), h('p', { class: 'nobody' }, say('compendium.none', { n: view.unknown }))); right.replaceChildren(...sheets(502)); return; }
    const star = portrait(c, say);
    beast = star.beast;
    herds = c.where.slice(0, 3).map((herd, k) => makeHerd(herd, c, k, say, () => void meet()));
    dead = partsOf(c, say); making = recipesOf(c, say, { make: (r, card) => void make(r, card), hero: () => leave('hero') });
    for (const herd of herds) for (const way of ['pointerenter', 'focusin'] as const) herd.root.addEventListener(way, () => { if (!busy) sound.play('hover'); });
    left.replaceChildren(...sheets(501), h('div', { class: 'leaf-on' }, star.root, dead, together));
    right.replaceChildren(...sheets(502), h('div', { class: 'leaf-on' }, h('section', { class: 'out', 'aria-labelledby': 'out' }, h('h2', { id: 'out' }, say('compendium.herds')), herds.length ? h('div', { class: 'herds' }, ...herds.map(x => x.root)) : h('p', { class: 'nobody' }, say('compendium.noHerds'))), making));
    belong();
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
  };
  const turn = (to: number, focus = false) => {
    const n = view.creatures.length, next = (to + n) % n;
    if (busy || n < 2 || next === at) return;
    sound.play('page');
    book.classList.remove('back', 'forth'); void book.offsetWidth; book.classList.add(next > at ? 'forth' : 'back');
    open(next);
    if (focus) tabs[next]!.focus();
  };
  const tabs = view.creatures.map((c, i) => {
    const t = h('button', { type: 'button', role: 'tab', class: 'tab', 'aria-label': c.name, title: c.name, style: `--ink-of:${homeOf(c.kind).ink};--deep:${homeOf(c.kind).deep}` }, h('i', { style: `clip-path:${rim(i + 320, 'cut', 9)}` }), h('img', { src: portraitOf(c.kind, 'enemy'), alt: '' }));
    t.addEventListener('click', () => turn(i));
    return t;
  });
  const cover = pic('', '');
  const book = h('div', { class: 'book' }, h('div', { class: 'cover' }, cover), h('div', { class: 'tabs', role: 'tablist', 'aria-label': say('compendium.turn') }, ...tabs), left, right, h('i', { class: 'gutter' }));
  const bar = h('header', { class: 'bar' }, h('div', { class: 'ways' }, back, tales), h('p', { class: 'title' }, say('compendium.title'), view.creatures.length && view.unknown ? h('small', null, say(view.unknown === 1 ? 'compendium.unknownOne' : 'compendium.unknown', { n: view.unknown })) : null));
  const room = h('main', { class: `room${settings.textScale > 1.15 ? ' large' : ''}`, tabindex: '-1', 'aria-label': say('compendium.title') },
    h('div', { class: 'desk', 'aria-hidden': 'true' }, pic('', url(planks(d))), h('i', null)), bar, book, note);
  open(0);
  root.append(room);

  // ---- depth follows the pointer
  let px = 0, py = 0, tx = 0, ty = 0;
  const ease = () => { if (signal.aborted) return; if (Math.abs(tx - px) + Math.abs(ty - py) > 0.004) { px += (tx - px) * 0.1; py += (ty - py) * 0.1; room.style.setProperty('--px', px.toFixed(3)); room.style.setProperty('--py', py.toFixed(3)); } requestAnimationFrame(ease); };
  if (!settings.reducedMotion) { ease(); room.addEventListener('pointermove', e => { const b = room.getBoundingClientRect(); tx = ((e.clientX - b.left) / b.width) * 2 - 1; ty = ((e.clientY - b.top) / b.height) * 2 - 1; }, { signal }); }
  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { if (shut) shut(); else leave(view.hero.place); e.preventDefault(); return; }
    if (busy) return;
    const now = (root.getRootNode() as ShadowRoot).activeElement, step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, typed = Number(e.key), list = herds.map(x => x.go), on = list.indexOf(now as HTMLButtonElement);
    if (e.key === 'PageDown' || e.key === 'PageUp') turn(at + (e.key === 'PageDown' ? 1 : -1));
    else if (step && tabs.includes(now as HTMLButtonElement)) turn(at + step, true);
    else if (step) list[on < 0 ? (step > 0 ? 0 : list.length - 1) : (on + step + list.length) % list.length]?.focus();
    else if (typed && list[typed - 1]) list[typed - 1]!.focus();
    else return;
    e.preventDefault();
  }, { signal });
  await Promise.all([...[...room.querySelectorAll('img')].map(i => i.decode().catch(() => undefined)), (beast as Beast | null)?.ready]);
  if (signal.aborted) return;
  root.classList.add('ready');
  sound.play('unfold');
  room.focus({ preventScroll: true });
});
export default mount;

/** The inside of the cover, printed all over with the marks of the creature's land. */
function endpaper(kind: string): string {
  const d = chance(seedOf(kind)), land = homeOf(kind), out: string[] = [];
  for (let y = 0; y < 9; y++) for (let x = 0; x < 17; x++) out.push(land.mark(d, Math.round(x * 100 + (y % 2) * 50 + d() * 20), Math.round(y * 104 + 20 + d() * 20)));
  return picture(1600, 900, ...out).replace('<svg', '<svg preserveAspectRatio="xMidYMid slice"');
}
