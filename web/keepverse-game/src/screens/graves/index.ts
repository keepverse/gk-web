import { blot, iconOf, puff, star } from '#art';
import { defineScreen, h, svg } from '#kit';
import { endOf, kindNameOf, peopleCss, praiseOf, readBond, thingsOf } from '#people';
import { lowEye } from '#places';
import { Stage, Vfx } from '#stage';
import { Vector3 } from 'three';
import css from './graves.css?inline';
import { placeOf, ROW, Yard } from './yard.ts';

/** Where those lie who had a name. One walks from stone to stone; at each of them stands who it was. */
export const mount = defineScreen(`${peopleCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' });
  root.append(scene, h('div', { class: 'cover' }, h('h2', null, say('common.loading'))));
  const [bond, altar, contracts, hero] = await Promise.all([readBond(client), client.read('altar').catch(() => null), client.read('contracts').catch(() => []), client.read('people').then(all => all[0]?.id ?? null, () => null)]);
  if (signal.aborted) return;
  const graves = [...bond.wounds.graves].reverse();
  let chosen = -1, busy = false;

  const stage = new Stage(scene, settings, { y: 1.7, z: 0, near: 0.5, pitch: 0.22 });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), yard = stage.add(new Yard(stage, vfx));
  const leave = (place: 'altar' | 'camp') => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  const names = h('div', { class: 'names', role: 'group', 'aria-label': say('graves.title') }), side = h('div', { class: 'side', 'aria-live': 'polite' }), main = h('main', { class: 'yard-of', tabindex: '-1' }, h('nav', { class: 'head' }, h('button', { type: 'button', class: 'round-act', 'aria-label': say('common.back'), onclick: () => leave('camp') }, svg(iconOf('mark.left'))), h('h1', null, say('graves.title')), h('button', { type: 'button', class: 'to-gate', onclick: () => leave('altar') }, say('graves.gate'), svg(iconOf('mark.right')))), names, side);
  root.append(main);

  const visit = (i: number, loud = true) => {
    const g = graves[i];
    if (!g || i === chosen) return;
    chosen = i; main.classList.add('before'); yard.visit(i); if (loud) sound.play('step');
    [...names.children].forEach((b, n) => { b.classList.toggle('chosen', n === i); b.setAttribute('aria-pressed', String(n === i)); });
    side.replaceChildren(h('h2', { class: 'who-lies' }, g.name), h('p', { class: 'is' }, [kindNameOf(altar, g.kind), say('common.level', { n: g.level })].filter(Boolean).join(', ')), h('ul', { class: 'lines' }, ...praiseOf(g, bond, say, 5, !!bond.wounds.over && g.id === hero).map(t => h('li', null, t)), h('li', { class: 'end' }, endOf(g, say))), ...[thingsOf(g, contracts, say)].filter(n => n !== null));
    frame();
  };
  names.append(...graves.map((g, i) => h('button', { type: 'button', class: i < ROW ? null : 'back', 'data-i': i, 'aria-label': `${g.name}. ${endOf(g, say)}`, onclick: () => visit(i), onpointerenter: () => { yard.eager = i; }, onpointerleave: () => { yard.eager = -1; } }, h('b', null, g.name))));
  side.replaceChildren(h('p', { class: 'hint' }, say(graves.length ? 'graves.hint' : 'graves.none')));

  /** All who lie here, or close to the one before whom one stands. */
  const frame = () => {
    const at = chosen >= 0 ? [placeOf(chosen, graves.length)] : graves.length ? graves.map((_, i) => placeOf(i, graves.length)) : [new Vector3(0, 0, 1.5)], room = chosen >= 0 ? 1.7 : 1;
    const points = at.flatMap(p => [new Vector3(p.x - room, 0, p.z + 0.9), new Vector3(p.x + room, 0, p.z + 0.9), new Vector3(p.x, 2.1, p.z)]);
    stage.rest({ ...lowEye(stage, points, { left: 0.06, right: side.offsetLeft / Math.max(1, root.clientWidth) - 0.03, top: 0.24, bottom: 0.84 }) });
  };
  stage.add({ update: () => { graves.forEach((_, i) => { const b = names.children[i] as HTMLElement, p = placeOf(i, graves.length), low = stage.project(p.clone().setZ(p.z + 0.35)), top = stage.project(p.clone().setY(1.5)), wide = Math.abs(stage.project(p.clone().setX(p.x + 0.72)).x - low.x) * 2; b.style.transform = `translate(${(low.x - wide / 2).toFixed(1)}px,${top.y.toFixed(1)}px)`; b.style.width = `${Math.max(44, wide).toFixed(1)}px`; b.style.height = `${Math.max(44, low.y - top.y).toFixed(1)}px`; b.style.zIndex = String(40 - Math.floor(i / ROW)); b.classList.toggle('under', chosen >= 0 && low.x + wide / 2 > side.offsetLeft); }); } });
  const watch = new ResizeObserver(frame); watch.observe(root); onLeave(() => watch.disconnect());
  root.addEventListener('pointermove', e => { const b = root.getBoundingClientRect(); stage.lean((((e.clientX - b.left) / b.width) * 2 - 1) * 0.6, (((e.clientY - b.top) / b.height) * 2 - 1) * 0.4); }, { signal });
  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: ROW, ArrowDown: -ROW }[e.key];
    if (e.key === 'Escape') leave('camp'); else if (by && graves.length) { const to = chosen < 0 ? 0 : Math.max(0, Math.min(graves.length - 1, chosen + by)); visit(to); (names.children[to] as HTMLElement).focus({ preventScroll: true }); } else return;
    e.preventDefault();
  }, { signal });

  await Promise.all([vfx.load(), yard.load(graves)]);
  if (signal.aborted) return;
  frame(); stage.start();
  root.classList.add('ready'); sound.play('unfold');
  main.focus({ preventScroll: true });
  await yard.open();
}, 'camp');
export default mount;
