import { armed, headstone, homeOf, portraitOf, wholePicture } from '#art';
import { chance, defineScreen, ease, h, rim, sheet } from '#kit';
import { endOf, kindNameOf, mourn, peopleCss, praiseOf, readBond } from '#people';
import { Shut } from '#places';
import type { Place } from '#port';
import { Stage, Tome } from '#stage';
import css from './waiting.css?inline';

const url = (markup: string) => `data:image/svg+xml,${encodeURIComponent(markup)}`, MOST = 10;
/** How the eye looks at the open book, and how the title page looks at the shut one. */
const OPEN = { x: -9.2, y: 0, z: -0.6, near: 0.72, pitch: 0.95 }, SHUT = { x: -0.7, y: 0.5, z: -0.6, near: 1, pitch: 0.74 };

/** Where a tale waits after the one the player was has died: who that was, whom they led, and who lies with them. What comes of it is for
 *  the story to say. The player closes the book, and it lies there as on the title page. */
export const mount = defineScreen(`${peopleCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' });
  root.append(scene, h('div', { class: 'cover' }));
  const [bond, people, view, altar] = await Promise.all([readBond(client), client.read('people').catch(() => []), client.read('hero'), client.read('altar').catch(() => null)]);
  if (signal.aborted) return;
  const { hero } = view, stone = bond.wounds.graves.find(g => g.id === people[0]?.id), led = people.slice(1), with_ = bond.wounds.graves.filter(g => g !== stone).reverse();
  if (stone) mourn([stone]);

  const stage = new Stage(scene, settings, OPEN);
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  stage.add(new Tome(stage.clock, false));
  const book = stage.add(new Shut(stage.clock, { name: say('title.game'), line: say('title.line') }));
  book.open = 1; book.lit = 0.3;

  let busy = false;
  const go = (place: Place) => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  const act = (text: string, quiet: boolean, run: () => void) => { const b = sheet({ tag: 'button', seed: text.length + 5, corner: 9, className: `act${quiet ? ' quiet' : ''}` }, text) as HTMLButtonElement; b.addEventListener('click', run, { signal }); return b; };
  const row = <T>(all: readonly T[], one: (x: T, i: number) => HTMLElement, none: string) => (all.length ? h('ul', { class: 'who' }, ...all.slice(0, MOST).map(one), all.length > MOST ? h('li', { class: 'more' }, say('waiting.more', { n: all.length - MOST })) : null) : h('p', { class: 'none' }, none));
  const close = act(say('waiting.close'), false, () => void shut());
  const spread = h('main', { class: 'spread', tabindex: '-1' },
    h('section', { class: 'leaf one' }, h('i', { class: 'paper', style: `clip-path:${rim(401)}` }), h('div', { class: 'on' },
      h('img', { class: 'print', src: wholePicture(hero.species, hero.worn), alt: '' }),
      h('h1', null, hero.name), h('p', { class: 'is' }, [kindNameOf(altar, hero.species), say('common.level', { n: hero.level })].filter(Boolean).join(', ')),
      h('ul', { class: 'lines' }, ...(stone ? [...praiseOf(stone, bond, say, 3, true).map((t, i) => h('li', { style: `--i:${i}` }, t)), h('li', { class: 'end', style: '--i:4' }, endOf(stone, say))] : [])))),
    h('section', { class: 'leaf two' }, h('i', { class: 'paper', style: `clip-path:${rim(402)}` }), h('div', { class: 'on' },
      h('h2', null, say('waiting.led')), row(led, (p, i) => h('li', { style: `--i:${i}` }, h('img', { src: portraitOf(armed(p.kind), 'warband'), alt: '', style: `--of:${homeOf(p.kind).pale}` }), h('span', null, p.name)), say('waiting.alone')),
      h('h2', null, say('waiting.with')), row(with_, (g, i) => h('li', { class: 'stone', style: `--i:${i}` }, h('img', { src: url(headstone(chance(i * 7 + 11), g.kind)), alt: '' }), h('span', null, g.name)), say('waiting.noneWith')),
      h('p', { class: 'ends' }, bond.wounds.over ?? ''))),
    h('nav', { class: 'acts' }, close, act(say('camp.graves'), true, () => go('graves')), act(say('waiting.told'), true, () => go('chronicle'))));
  root.append(spread);

  /** The pages go back into the book, and the cover falls. What is left is what the title page shows. */
  const shut = async () => {
    if (busy) return;
    busy = true; root.classList.add('closing'); spread.focus({ preventScroll: true }); sound.play('page');
    await stage.clock.wait(520);
    stage.look(SHUT);
    await stage.clock.tween(1500, k => { book.open = 1 - k; }, ease.in);
    sound.play('stone');
    await stage.clock.wait(900);
    if (!signal.aborted) emit({ type: 'go', place: 'title' });
  };
  root.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') { void shut(); e.preventDefault(); } else if (busy && ['Enter', ' '].includes(e.key)) { stage.clock.hurry = 12; e.preventDefault(); } }, { signal });
  spread.addEventListener('pointerdown', () => { if (root.classList.contains('closing')) stage.clock.hurry = 12; }, { signal });

  const things = await book.furnish([]);
  if (signal.aborted) return;
  stage.scene.add(things); stage.start();
  root.classList.add('ready'); sound.play('toll');
  await stage.clock.wait(500);
  close.focus({ preventScroll: true });
}, 'land');
export default mount;
