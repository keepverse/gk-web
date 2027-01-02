import { armed, blot, cord, portraitOf, puff, star } from '#art';
import { defineScreen, h, sheet, svg } from '#kit';
import { kindNameOf, meet, pactOf, peopleCss, placeAfter, readBond, toMeet } from '#people';
import { LOW, lowEye } from '#places';
import type { CapturesView } from '#port';
import { Stage, Vfx } from '#stage';
import css from './captive.css?inline';
import { Dark, seenHere } from './dark.ts';

/** Whoever fell under the seal stands before the hero. The player looses the cord; then they look up, and kneel or go. What they do
 *  was drawn when the fight ended: this page only tells it. */
export const mount = defineScreen(`${peopleCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' });
  root.append(scene, h('div', { class: 'cover' }));
  const [captures, bond, people, altar] = await Promise.all([client.read('captures').catch((): CapturesView => ({ here: [], last: [], likelier: 0, perStatus: 0 })), readBond(client), client.read('people').catch(() => []), client.read('altar').catch(() => null)]);
  if (signal.aborted) return;
  const on = () => void placeAfter(client).then(place => emit({ type: 'go', place })), fresh = toMeet(captures), all = fresh.length ? fresh : captures.last;
  if (!all.length) { root.append(h('p', { class: 'nobody' }, say('captive.nobody'))); on(); return; }

  const stage = new Stage(scene, settings, { y: 1.9, near: 0.5, pitch: LOW });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), dark = stage.add(new Dark(stage, vfx, sound));
  const rope = svg('<svg xmlns="http://www.w3.org/2000/svg" class="rope"></svg>'), palm = h('div', { class: 'palm' }, people[0] ? h('img', { src: portraitOf(armed(people[0].kind), 'warband'), alt: people[0].name }) : null), side = h('div', { class: 'side', 'aria-live': 'polite' }), main = h('main', { class: 'captive-of', tabindex: '-1' }, rope as unknown as HTMLElement, palm, side);
  root.append(main);

  // ---- a new cord, from hand to hand: as loose as they know each other
  let grown = 0, going = false, trust = 0;
  const draw = () => {
    const wide = root.clientWidth, high = root.clientHeight, hand = stage.project(dark.hand), end: readonly [number, number] = [palm.offsetLeft + palm.offsetWidth * 0.3, palm.offsetTop + palm.offsetHeight * 0.45];
    rope.setAttribute('viewBox', `0 0 ${wide} ${high}`);
    rope.innerHTML = grown ? cord({ from: end, to: [end[0] + (hand.x - end[0]) * grown, end[1] + (hand.y - end[1]) * grown], sag: high * 0.09 * grown }, { plaited: trust, knots: [], thick: Math.max(4.5, high * 0.0105) }) : '';
  };
  const act = (text: string, run: () => void) => { const b = sheet({ tag: 'button', seed: text.length + 3, corner: 9, className: 'act quiet' }, text) as HTMLButtonElement; b.addEventListener('click', e => { e.stopPropagation(); run(); }, { signal }); return b; };
  const stand = async (n: number): Promise<void> => {
    const c = all[n]!, someone = people.find(p => p.id === c.who), pact = c.who ? pactOf(bond, c.who) : undefined;
    grown = 0; going = false; trust = pact ? pact.loyalty / pact.most : 0;
    await dark.bring(c.kind, n * 2.3 + 1);
    if (signal.aborted) return;
    const words = h('div', { class: 'what' }, h('p', null, say('captive.fell')), h('p', { class: 'odds' }, say('captive.chance', { n: c.chance }))), loose = act(say('captive.loose'), () => void go());
    side.replaceChildren(h('h1', null, c.name), words, loose);
    main.classList.remove('serves', 'gone-away'); draw();
    if (n) void dark.appear();
    loose.focus({ preventScroll: true });
    const go = async () => {
      if (going) return;
      going = true; loose.disabled = true; main.classList.add('going'); main.focus({ preventScroll: true }); words.replaceChildren();
      await dark.loose(c.who !== null, () => {
        main.classList.add(c.who ? 'serves' : 'gone-away');
        words.replaceChildren(h('p', { class: 'fate' }, say(c.who ? 'captive.kneels' : 'captive.leaves', { name: c.name })));
        if (c.who) void stage.clock.tween(1300, k => { grown = k; draw(); });
      });
      if (signal.aborted) return;
      main.classList.remove('going'); meet([c]);
      if (someone) words.append(h('p', { class: 'is' }, [kindNameOf(altar, c.kind), say('common.level', { n: someone.level })].filter(Boolean).join(', ')), h('p', null, say('captive.serves')));
      if (!c.who && captures.likelier) words.append(h('p', null, say('captive.likelier', { n: captures.likelier })));
      const on_ = act(say('captive.goOn'), () => { sound.play('rustle'); if (all[n + 1]) void stand(n + 1); else on(); });
      loose.replaceWith(on_); on_.focus({ preventScroll: true });
    };
  };
  const hurry = () => { if (main.classList.contains('going')) dark.hurry(); };
  main.addEventListener('pointerdown', hurry, { signal });
  root.addEventListener('keydown', e => { if (main.classList.contains('going') && ['Escape', ' ', 'Enter'].includes(e.key)) { hurry(); e.preventDefault(); } }, { signal });

  const frame = () => { stage.rest(lowEye(stage, seenHere, { left: 0.04, right: side.offsetLeft / Math.max(1, root.clientWidth) - 0.02, top: 0.08, bottom: 0.88 })); };
  stage.add({ update: () => { if (grown && stage.clock.busy) draw(); } });
  const watch = new ResizeObserver(() => { frame(); draw(); }); watch.observe(root); onLeave(() => watch.disconnect());
  await Promise.all([vfx.load(), dark.load()]);
  if (signal.aborted) return;
  frame();
  await stand(0);
  if (signal.aborted) return;
  stage.start();
  root.classList.add('ready');
  await dark.open();
  main.classList.add('in');
}, 'land');
export default mount;
