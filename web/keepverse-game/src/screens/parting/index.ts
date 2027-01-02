import { armed, blot, cord, portraitOf, puff, star, type Hang } from '#art';
import { defineScreen, h, sheet, svg } from '#kit';
import { endOf, knotsOf, mourn, peopleCss, placeAfter, praiseOf, readBond, thingsOf, toMourn } from '#people';
import { LOW, lowEye } from '#places';
import type { GraveView } from '#port';
import { Stage, Vfx } from '#stage';
import { Beyond, seenHere } from './beyond.ts';
import css from './parting.css?inline';

/** Farewell to whoever has just died: who they were, and back through the linen they came from. Nothing moves until the player lets go
 *  of the cord; after that a press ends it at once. */
export const mount = defineScreen(`${peopleCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' });
  root.append(scene, h('div', { class: 'cover' }));
  const [bond, people, contracts] = await Promise.all([readBond(client), client.read('people').catch(() => []), client.read('contracts').catch(() => [])]);
  if (signal.aborted) return;
  // Told to the rules too, so that no page tells it again. They refuse it for the one the player was, who has a page of their own.
  const on = () => void client.send('wound.farewell', null).catch(() => null).then(() => placeAfter(client)).then(place => emit({ type: 'go', place })), dead = toMourn(bond.wounds).filter(g => !bond.wounds.over || g.id !== people[0]?.id), all = dead.length ? dead : bond.wounds.graves.slice(-1);
  if (!all.length) { root.append(h('p', { class: 'nobody' }, say('parting.nobody'))); on(); return; }

  const stage = new Stage(scene, settings, { y: 1.9, near: 0.5, pitch: LOW });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), beyond = stage.add(new Beyond(stage, vfx, sound));
  const rope = svg('<svg xmlns="http://www.w3.org/2000/svg" class="rope"></svg>'), palm = h('div', { class: 'palm' }, people[0] ? h('img', { src: portraitOf(armed(people[0].kind), 'warband'), alt: people[0].name }) : null), side = h('div', { class: 'side', 'aria-live': 'polite' }), main = h('main', { class: 'farewell-to', tabindex: '-1' }, rope as unknown as HTMLElement, palm, side);
  root.append(main);

  // ---- the cord: whole as long as it is held, and then it falls
  let cut = 0, going = false, tied: { plaited: number; knots: { at: number; tied: boolean }[] } = { plaited: 1, knots: [] };
  const draw = () => {
    const wide = root.clientWidth, high = root.clientHeight, hand = stage.project(beyond.hand), end: readonly [number, number] = [palm.offsetLeft + palm.offsetWidth * 0.3, palm.offsetTop + palm.offsetHeight * 0.45], floor = high * 0.93;
    const from: readonly [number, number] = [hand.x + (end[0] - wide * 0.17 - hand.x) * cut, hand.y + (floor - hand.y) * Math.min(1, cut * cut * 1.15)], hang: Hang = { from, to: end, sag: high * (0.1 - 0.07 * cut) };
    rope.setAttribute('viewBox', `0 0 ${wide} ${high}`); rope.innerHTML = cord(cut ? { ...hang, from: end, to: from } : hang, { plaited: tied.plaited * (1 - 0.3 * cut), knots: cut ? [] : tied.knots, thick: Math.max(4.5, high * 0.0105), cut: cut > 0 });
  };

  const act = (text: string, run: () => void) => { const b = sheet({ tag: 'button', seed: text.length + 3, corner: 9, className: 'act quiet' }, text) as HTMLButtonElement; b.addEventListener('click', e => { e.stopPropagation(); run(); }, { signal }); return b; };
  const say_ = async (g: GraveView, n: number): Promise<void> => {
    const praise = praiseOf(g, bond, say);
    // The cord is plaited as far as it was between you.
    const pact = bond.pacts.dead.find(p => p.who === g.id);
    cut = 0; going = false; tied = pact ? { plaited: pact.loyalty / pact.most, knots: knotsOf(bond.pacts, pact).filter(k => k.tied) } : { plaited: 1, knots: [] };
    await beyond.bring(g.kind, { ...g.worn, wound: 3 });
    if (signal.aborted) return;
    const things = h('div', { class: 'wore' }), button = act(say('parting.letGo'), () => void letGo());
    side.replaceChildren(h('h1', null, g.name), h('ul', { class: 'lines' }, ...praise.map((t, i) => h('li', { style: `--i:${i}` }, t)), h('li', { class: 'end', style: `--i:${praise.length}` }, endOf(g, say))), things, button);
    main.classList.remove('let-go'); draw();
    if (n) void beyond.appear();
    button.focus({ preventScroll: true });
    const letGo = async () => {
      if (going) return;
      going = true; button.disabled = true; main.classList.add('going'); main.focus({ preventScroll: true });
      await beyond.go(() => { void stage.clock.tween(900, k => { cut = k; draw(); }); });
      if (signal.aborted) return;
      cut = 1; draw(); main.classList.remove('going'); main.classList.add('let-go');
      const wore = thingsOf(g, contracts, say); if (wore) things.append(wore);
      const next = all[n + 1], go = act(say('parting.goOn'), () => { sound.play('rustle'); mourn([g]); if (next) void say_(next, n + 1); else on(); });
      button.replaceWith(go); go.focus({ preventScroll: true });
    };
  };
  const hurry = () => { if (going && main.classList.contains('going')) beyond.hurry(); };
  main.addEventListener('pointerdown', hurry, { signal });
  root.addEventListener('keydown', e => { if (main.classList.contains('going') && ['Escape', ' ', 'Enter'].includes(e.key)) { hurry(); e.preventDefault(); } }, { signal });

  const frame = () => { stage.rest(lowEye(stage, seenHere, { left: 0.02, right: side.offsetLeft / Math.max(1, root.clientWidth) - 0.01, top: 0.1, bottom: 0.9 })); };
  stage.add({ update: () => { if (!cut && stage.clock.busy) draw(); } });
  const watch = new ResizeObserver(() => { frame(); draw(); }); watch.observe(root); onLeave(() => watch.disconnect());
  const earlier = bond.wounds.graves.filter(g => !all.includes(g) && g.id !== people[0]?.id).map(g => g.kind);
  await Promise.all([vfx.load(), beyond.load(earlier)]);
  if (signal.aborted) return;
  frame();
  await say_(all[0]!, 0);
  if (signal.aborted) return;
  stage.start();
  root.classList.add('ready');
  await beyond.open();
  draw(); main.classList.add('in');
}, 'land');
export default mount;
