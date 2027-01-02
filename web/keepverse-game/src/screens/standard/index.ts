import { armed, blot, campStandard, dressed, figureOf, iconOf, inksOf, portraitOf, puff, star } from '#art';
import { defineScreen, h, rim, svg } from '#kit';
import { asked, peopleCss } from '#people';
import { LOW, lowEye } from '#places';
import type { Commands, PatternView, PersonView, Place, RibbonView, StandardView } from '#port';
import { Stage, Vfx } from '#stage';
import { Rise, type How, type Worn } from './rise.ts';
import css from './standard.css?inline';

type Deed = Extract<keyof Commands, `standard.${string}`>;
/** So many stitches are shown at most; with more deeds than that each stands for some of them. */
const STITCHES = 24;
const url = (picture: string) => `data:image/svg+xml,${encodeURIComponent(picture)}`;

/** The legion's standard on the rise over the camp: what its cloth is cut for, who carries it, and the ribbons that tell what was done under it. */
export const mount = defineScreen(`${peopleCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' }), cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading')));
  root.append(scene, cover);
  const [first, people] = await Promise.all([client.read('standard'), client.read('people').catch((): readonly PersonView[] => [])]);
  if (signal.aborted) return;
  let view: StandardView = first, chosen = first.bearer ?? people[0]?.id ?? '', naming: string | null = null, busy = false;

  const stage = new Stage(scene, settings, { y: 2.4, near: 0.7, pitch: LOW * 0.4 });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), rise = stage.add(new Rise(stage, vfx, sound));

  // ---- the page
  const leave = (place: Place) => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  const side = h('div', { class: 'side-on' }), sky = h('p', { class: 'sky', 'aria-live': 'polite' }), faces = h('section', { class: 'bearers' }), note = h('p', { class: 'note', role: 'alert' });
  const main = h('main', { class: `flag${settings.textScale > 1.12 ? ' large' : ''}`, tabindex: '-1' }, h('nav', { class: 'head' }, h('button', { type: 'button', class: 'round-act', 'aria-label': say('common.back'), onclick: () => leave('camp') }, svg(iconOf('mark.left'))), h('span', null, say('common.back'))), sky, faces,
    h('aside', { class: 'side' }, h('i', { class: 'under', style: `clip-path:${rim(611, 'torn')}` }), h('i', { style: `clip-path:${rim(612)}` }), side), note);
  root.append(main);
  const tell = (e: unknown) => { sound.play('denied'); note.textContent = e instanceof Error ? e.message : String(e); note.classList.remove('on'); void note.offsetWidth; note.classList.add('on'); };
  /** What was pressed in vain shakes, and marks what it lacks; the rules say why. */
  const refused = (e: unknown, at: string) => { tell(e); const el = side.querySelector<HTMLElement>(at); if (!el) return; el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); };

  const how = (v: StandardView): How => (!v.name ? 'bare' : v.taken ? 'taken' : v.flies ? 'flies' : 'rolled');
  const person = (id: string | null) => people.find(p => p.id === id);
  const picture = (p: PersonView) => (p.worn ? dressed(p.kind, p.worn) : figureOf(armed(p.kind)).draw(inksOf('warband')));
  const colourOf = (v: StandardView) => v.patterns.find(p => p.on)?.colour ?? '#8c2f39';
  const worn = (v: StandardView): Worn => {
    const p = person(v.bearer), art = p ? figureOf(armed(p.kind)) : null;
    return { how: how(v), name: v.name ?? '', colour: colourOf(v), ribbons: v.ribbons.map(r => ({ colour: r.colour, rank: r.rank })), bearer: p && art ? { picture: picture(p), kind: { size: art.size, hover: art.hover, sway: { ...art.sway } } } : null };
  };
  /** The pages do not keep the colour of a cloth that is not on the pole: taken or not, the last one shown is kept. */
  let shown = colourOf(first);

  // ---- what is done
  const send = async <C extends Deed>(what: C, give: Commands[C]['give'], at: string | null = null): Promise<boolean> => {
    if (busy) return false;
    busy = true;
    try { view = await client.send(what, give) as StandardView; } catch (e) { busy = false; if (at) refused(e, at); else tell(e); return false; }
    return !signal.aborted;
  };
  const raise = async (pattern: PatternView, name: string) => {
    const before = how(view), from = shown;
    if (!await send('standard.raise', { pattern: pattern.id, who: view.taken || !view.bearer ? chosen : view.bearer, name }, view.name ? `[data-pattern="${pattern.id}"]` : '.slip')) return;
    naming = null; shown = pattern.colour; chosen = view.bearer ?? chosen; draw();
    if (before === 'flies' && how(view) === 'flies') await rise.cutAnew(from, pattern.colour); else sound.play('crown', 0.7);
    busy = false;
    await rise.show(worn(view));
  };
  const bear = async (who: string) => {
    if (who === chosen && who === view.bearer) return;
    if (!view.name || view.taken) { chosen = who; sound.play('select'); drawFaces(); return; }
    if (!await send('standard.bear', { who })) return;
    busy = false; chosen = who; sound.play('lift'); draw();
    await rise.show(worn(view));
  };
  const sew = async (ribbon: RibbonView) => {
    if (!await send('standard.sew', { ribbon: ribbon.id }, `[data-ribbon-of="${ribbon.id}"]`)) return;
    draw();
    const slot = view.ribbons.findIndex(r => r.id === ribbon.id);
    if (how(view) === 'flies') await rise.sewOn(slot, worn(view)); else sound.play('thread');
    busy = false;
  };

  // ---- the sheet
  /** A cloth that cannot be paid for is not given a name first: the rules are asked, and their refusal is said at once. */
  const pickUp = async (p: PatternView) => {
    if (p.needs.some(n => n.have < n.needs)) {
      const why = await client.preview('standard.raise', { pattern: p.id, who: view.bearer ?? chosen, name: p.name }).then(() => null, (e: unknown) => e);
      if (signal.aborted) return;
      if (why) { refused(why, `[data-pattern="${p.id}"]`); return; }
    }
    naming = p.id; sound.play('rustle'); drawSide(); const field = side.querySelector('input')!; field.focus({ preventScroll: true }); field.select();
  };
  const swatch = (p: PatternView) => h('button', { type: 'button', class: `swatch${p.on ? ' on' : ''}${naming === p.id ? ' picked' : ''}`, 'aria-pressed': String(p.on), 'data-pattern': p.id, style: `--cloth:${p.colour}`, onclick: () => {
    if (p.on) return;
    if (view.name) { void raise(p, ''); return; }
    void pickUp(p);
  } }, h('i', { class: 'flag-of' }), h('b', null, p.name), p.on ? h('em', null, say('standard.on')) : null, h('small', null, p.text), h('span', { class: 'gifts' }, ...p.gifts.map(g => h('i', null, g.text))), p.on ? null : asked(p.needs, say));
  const slip = (): HTMLElement | null => {
    const p = view.patterns.find(x => x.id === naming);
    if (!p || view.name) return null;
    const field = h('input', { type: 'text', maxlength: 24, autocomplete: 'off', spellcheck: 'false', value: p.name, 'aria-label': say('standard.name') }), go = () => void raise(p, field.value.trim());
    field.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); else if (e.key === 'Escape') { naming = null; drawSide(); main.focus({ preventScroll: true }); } }, { signal });
    return h('div', { class: 'slip', style: `--cloth:${p.colour}` }, h('label', null, h('span', null, say('standard.name')), field), h('button', { type: 'button', class: 'do', onclick: go }, say('standard.raise')), h('button', { type: 'button', class: 'not-yet', onclick: () => { naming = null; sound.play('rustle'); drawSide(); } }, say('standard.cancel')));
  };
  const stitches = (r: RibbonView) => {
    if (r.for === null) return h('p', { class: 'deeds' }, say('standard.full'));
    const n = Math.min(r.for, STITCHES), filled = Math.floor(Math.min(1, r.done / r.for) * n);
    return h('p', { class: 'deeds' }, h('span', { class: 'stitches', 'aria-hidden': 'true' }, ...Array.from({ length: n }, (_, i) => h('i', { class: i < filled ? 'in' : null }))), h('span', null, say('standard.deeds', { done: Math.min(r.done, r.for), for: r.for })));
  };
  const ribbon = (r: RibbonView) => h('li', { class: `ribbon${r.ready ? ' ready' : ''}`, 'data-ribbon-of': r.id, style: `--ribbon:${r.colour}` },
    h('header', null, h('i', { class: 'strips', 'aria-label': say('standard.sewn', { n: r.rank, of: r.ranks }) }, ...Array.from({ length: r.ranks }, (_, i) => h('i', { class: i < r.rank ? 'in' : null }))), h('b', null, r.name)),
    h('p', null, r.text), stitches(r),
    r.gifts.length ? h('p', { class: 'gives' }, h('b', null, `${say('standard.now')} `), r.gifts.map(g => g.text).join(', ')) : null,
    r.next.length ? h('p', { class: 'gives next' }, h('b', null, `${say('standard.next')} `), r.next.map(g => g.text).join(', ')) : null,
    r.for === null ? null : h('div', { class: 'sewing' }, asked(r.needs, say), h('button', { type: 'button', class: 'do', 'data-ribbon': r.id, 'aria-disabled': String(!r.ready), onclick: () => void sew(r) }, say('standard.sew'))));
  const drawSide = () => {
    const state = how(view), at = side.scrollTop;
    const words = state === 'bare' ? say('standard.none') : state === 'rolled' ? say('standard.rests') : state === 'taken' ? say('standard.taken') : null;
    side.replaceChildren(...[h('h1', null, view.name ?? say('standard.title')), words ? h('p', { class: 'state' }, words) : null, slip(),
      h('h2', null, say(state === 'taken' ? 'standard.anew' : 'standard.cloth')), h('div', { class: 'swatches' }, ...view.patterns.map(swatch)),
      ...(state === 'flies' || state === 'rolled' ? [h('h2', null, say('standard.ribbons')), h('ul', { class: 'ribbons' }, ...view.ribbons.map(ribbon))] : [])].filter(n => n !== null));
    side.scrollTop = at;
  };
  const drawFaces = () => {
    const marching = people.filter(p => p.marches || p.id === view.bearer), carried = view.name && !view.taken ? view.bearer : chosen;
    faces.hidden = view.taken !== null || !marching.length;
    faces.replaceChildren(h('h2', null, say('standard.bearer')), h('div', null, ...marching.map(p => {
      const is = p.id === carried, label = !p.marches ? say('standard.atCamp', { name: p.name }) : say(is ? 'standard.carries' : 'standard.give', { name: p.name });
      return h('button', { type: 'button', class: `face${is ? ' bears' : ''}${p.marches ? '' : ' resting'}`, 'aria-pressed': String(is), 'aria-label': label, title: label, onclick: () => void bear(p.id) }, h('img', { src: portraitOf(armed(p.kind), 'warband'), alt: '' }), is ? h('img', { class: 'carried', src: url(campStandard(view.name ? 'flies' : 'bare', colourOf(view))), alt: '' }) : null, h('b', null, p.name));
    })));
  };
  const draw = () => {
    drawSide(); drawFaces();
    sky.textContent = view.taken ? say('standard.has', { who: view.taken }) : '';
    main.classList.toggle('taken', !!view.taken);
    frame();
  };
  const frame = () => {
    const wide = Math.max(1, root.clientWidth), high = Math.max(1, root.clientHeight), aside = main.querySelector<HTMLElement>('.side')!;
    stage.rest({ ...lowEye(stage, rise.seen, { left: 0.02, right: aside.offsetLeft / wide - 0.015, top: 0.08, bottom: (faces.hidden ? high : faces.offsetTop) / high - 0.015 }), pitch: LOW * 0.4 });
  };

  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.composedPath()[0] as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'Escape') { if (naming) { naming = null; drawSide(); } else leave('camp'); e.preventDefault(); }
  }, { signal });
  root.addEventListener('pointermove', e => { const b = root.getBoundingClientRect(); stage.lean((((e.clientX - b.left) / b.width) * 2 - 1) * 0.4, (((e.clientY - b.top) / b.height) * 2 - 1) * 0.25); }, { signal });
  const watch = new ResizeObserver(frame); watch.observe(root); onLeave(() => watch.disconnect());

  draw();
  await Promise.all([vfx.load(), rise.load()]);
  if (signal.aborted) return;
  await rise.show(worn(view));
  frame();
  stage.start();
  cover.classList.add('open'); setTimeout(() => cover.remove(), 800);
  root.classList.add('ready');
  sound.play('unfold');
  main.focus({ preventScroll: true });
}, 'camp');
export default mount;
