import { bandage, blurred, dusk, eave, fern, iconOf, lantern, nail, pine, planks, ridge, rimmed, shaded } from '#art';
import { bandCss, lying, storesStrip } from '#band';
import { chance, defineScreen, h, rim, sheet, svg } from '#kit';
import { both, marchHurt, onTheEdge, warning } from '#people';
import css from './contracts.css?inline';
import { makeNotice } from './notice.ts';
import { putBack, takeDown } from './taking.ts';

const url = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** Three notices on the board by the fire. Everything that weighs in the choice is on the paper; one press tears it off. */
export const mount = defineScreen(`${bandCss}\n${css}`, async ({ root, client, emit, theme, settings, say, sound, signal }) => {
  const [offers, hero, legion, altar, burden, wounds, people, hauls] = await Promise.all([client.read('contracts'), client.read('hero'), client.read('legion').catch(() => null), client.read('altar').catch(() => null), client.read('burden').catch(() => null), client.read('wounds').catch(() => null), client.read('people').catch(() => []), client.read('hauls').catch(() => null)]);
  const camp = await client.read('camp').catch(() => null);
  if (signal.aborted) return;
  const d = chance(61), seals = { Safe: [theme.warband, theme.warbandDeep], Even: [theme.gold, theme.goldDeep], Bold: [theme.enemy, theme.enemyDeep] } as const;
  const layer = (name: string, near: number, ...content: HTMLElement[]) => h('div', { class: `layer ${name}`, style: `--near:${near}`, 'aria-hidden': 'true' }, ...content);
  const pic = (name: string, svg: string, style = '') => h('img', { class: name, src: url(svg), alt: '', draggable: 'false', style });

  let busy = false;
  const take = async (i: number) => {
    if (busy) return;
    busy = true;
    const c = offers[i]!, answer = client.send('contract.take', { contract: c.id });
    answer.catch(() => undefined);
    try {
      await takeDown(room, notices[i]!.root, seals[c.offer], sound, settings.reducedMotion);
      emit({ type: 'go', place: (await answer).place });
    } catch (error) {
      putBack(room); busy = false; sound.play('denied');
      note.textContent = error instanceof Error ? error.message : String(error); note.classList.add('said');
      setTimeout(() => note.classList.remove('said'), 3200);
    }
  };
  const notices = offers.map((c, i) => makeNotice(c, i, hero, altar?.board[c.id] ?? null, hauls, say, () => void take(i)));
  const back = sheet({ tag: 'button', seed: 5, corner: 8, className: 'act quiet home' }, h('span', null, say('common.back'))) as HTMLButtonElement;
  const leave = (place: 'camp' | 'legion' | 'burden' | 'quests' | 'people' = 'camp') => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place }); };
  // Before a fight is the time to hear that somebody will not do as told.
  const words = legion && warning(legion, say), unruly = words ? h('button', { type: 'button', class: 'unruly', onclick: () => leave('legion') }, svg(iconOf('mark.rein')), h('span', null, words), svg(iconOf('mark.right'))) : null;
  // And that somebody will not come back from another fall.
  const edge = wounds ? onTheEdge(wounds, people) : [], hurt = wounds ? marchHurt(wounds, people) : [], doomed = hurt.filter(w => w.doomed).map(w => w.name), dying = edge.length ? h('button', { type: 'button', class: 'unruly dying', onclick: () => leave('people') }, svg(bandage(1)), h('span', null, say(doomed.length ? 'bond.doomed' : 'contracts.edge', { who: both(doomed.length ? doomed : edge, say) })), svg(iconOf('mark.right'))) : hurt.length ? h('button', { type: 'button', class: 'unruly only-hurt', onclick: () => leave('people') }, svg(bandage(0.4)), h('span', null, say('contracts.hurt', { who: both(hurt.map(w => `${w.name} (${w.word.name})`), say) })), svg(iconOf('mark.right'))) : null;
  back.addEventListener('click', () => leave());
  const asked = sheet({ tag: 'button', seed: 6, corner: 8, className: 'act quiet asked' }, h('span', null, say('quests.title')));
  asked.addEventListener('click', () => leave('quests'));
  const note = h('p', { class: 'note', role: 'alert' });
  // And which word would be broken by the days it takes.
  const owed = camp?.warnings.length ? h('button', { type: 'button', class: 'unruly owed', onclick: () => leave('quests') }, h('span', null, ...camp.warnings.map(w => h('span', null, w))), svg(iconOf('mark.right'))) : null;
  // What somebody else has taken leaves its nail and a shred.
  const wall = h('div', { class: 'wall' }, ...notices.map(n => n.root), ...Array.from({ length: Math.max(0, Object.keys(seals).length - offers.length) }, (_, i) => h('div', { class: 'missing' }, h('i', { style: `clip-path:${rim(i + 91, 'torn')}` }), pic('nail', nail()), h('p', null, say('contracts.gone')))));
  const room = h('main', { class: `room${settings.textScale > 1.15 ? ' large' : ''}`, tabindex: '-1', 'aria-label': say('contracts.title') },
    layer('far', 0.15, pic('dusk', dusk(d)), pic('hills', blurred(ridge(d, '#4b3d6e', '#7a6792', 220, 1), 3)), ...[2, 9, 91, 98].map((x, i) => pic('pine', blurred(pine(d, '#1f4152', '#477c80'), 3), `left:${x}%;height:${74 + (i % 2) * 12}%`))),
    layer('board', 0.4, pic('planks', planks(d)), h('i', { class: 'lit' })),
    wall,
    layer('roof', 0.9, pic('eave', shaded(eave(d), 0, 12, 9, 0.62))),
    layer('lamps', 1.3, ...[3.4, 96.6].map((x, i) => h('div', { class: 'lamp', style: `left:${x}%;--wait:${i * -1.7}s` }, h('i', null), pic('', rimmed(lantern(true), '#fff3d6', 2, '#ffbe50'))))),
    layer('near', 2.2, pic('fern', blurred(fern(d, '#12283a', '#2b5a62'), 4), 'left:-5%'), pic('fern', blurred(fern(d, '#12283a', '#2b5a62'), 4), 'right:-5%')),
    h('header', { class: 'eaves' }, h('div', { class: 'left' }, back, lying(burden, say, () => leave('burden'))), h('div', { class: 'head-mid' }, h('h1', null, say('contracts.title')), hauls ? storesStrip(hauls.stores, say) : null), h('div', { class: 'you' }, h('p', null, say('contracts.you', { name: hero.hero.name, n: hero.hero.level })), dying, unruly, owed, asked)), note);
  root.append(room);

  // ---- light and depth follow the pointer
  let px = 0, py = 0, tx = 0, ty = 0;
  const ease = () => { if (signal.aborted) return; if (Math.abs(tx - px) + Math.abs(ty - py) > 0.004) { px += (tx - px) * 0.1; py += (ty - py) * 0.1; room.style.setProperty('--px', px.toFixed(3)); room.style.setProperty('--py', py.toFixed(3)); } requestAnimationFrame(ease); };
  if (!settings.reducedMotion) { ease(); room.addEventListener('pointermove', e => { const b = room.getBoundingClientRect(); tx = ((e.clientX - b.left) / b.width) * 2 - 1; ty = ((e.clientY - b.top) / b.height) * 2 - 1; }, { signal }); }
  notices.forEach((n, i) => {
    const on = () => { if (!busy) { sound.play('rustle'); room.dataset.look = String(i); } };
    n.root.addEventListener('pointerenter', on, { signal }); n.root.addEventListener('focusin', on, { signal });
    n.root.addEventListener('pointerleave', () => { delete room.dataset.look; }, { signal }); n.root.addEventListener('focusout', () => { delete room.dataset.look; }, { signal });
  });
  root.addEventListener('keydown', e => {
    if (busy) return;
    const list = notices.map(n => n.take), now = list.indexOf((root.getRootNode() as ShadowRoot).activeElement as HTMLButtonElement), step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, typed = Number(e.key);
    if (step) list[now < 0 ? (step > 0 ? 0 : list.length - 1) : (now + step + list.length) % list.length]?.focus();
    else if (typed && list[typed - 1]) list[typed - 1]!.focus();
    else if (e.key === 'Escape') leave();
    else return;
    e.preventDefault();
  }, { signal });
  await Promise.all([...room.querySelectorAll('img')].map(i => i.decode().catch(() => undefined)));
  if (signal.aborted) return;
  root.classList.add('ready');
  sound.play('unfold');
  room.focus({ preventScroll: true });
});
export default mount;
