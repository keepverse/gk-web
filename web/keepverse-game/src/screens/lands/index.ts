import { groundOf, planks, portraitOf, ridge, vignette } from '#art';
import { chance, defineScreen, deskCss, h, rim, sheet } from '#kit';
import type { ContentId, LandBrief } from '#port';
import css from './lands.css?inline';

const url = (markup: string) => `data:image/svg+xml,${encodeURIComponent(markup)}`;
/** What a land is known by from afar: its sky, its hills, and the grounds one thinks of first. */
const views: Record<ContentId, { sky: string; far: string; near: string; grounds: readonly ContentId[] }> = {
  'land.birch-hollow': { sky: '#bfe3e0', far: '#5d9a7c', near: '#3d6231', grounds: ['ground.brush', 'ground.open', 'ground.stone'] },
  'land.sinking-mere': { sky: '#cfd6ef', far: '#5b7f9c', near: '#2c566e', grounds: ['ground.water', 'ground.brush', 'ground.water'] },
};
function viewOf(l: LandBrief, seed: number): HTMLElement {
  const v = views[l.id], d = chance(seed);
  if (!v) throw new Error(`nobody has drawn '${l.id}'`);
  return h('div', { class: 'view', 'aria-hidden': 'true', style: `--sky:${v.sky}` }, h('img', { class: 'hills', src: url(ridge(d, v.far, v.sky, 230, 1).replace('<svg', '<svg preserveAspectRatio="none"')), alt: '' }), h('img', { class: 'hills low', src: url(ridge(d, v.near, v.far, 170, 0).replace('<svg', '<svg preserveAspectRatio="none"')), alt: '' }), h('i', { class: 'turf', style: `--chip:${groundOf(v.grounds[0]!).chip}` }),
    ...v.grounds.map((g, i) => h('img', { class: 'patch', src: url(vignette(g, d)), alt: '', style: `left:${[-4, 31, 64][i]}%;bottom:${[6, 20, 4][i]}%` })), ...l.kinds.slice(0, 3).map((k, i) => h('img', { class: 'kin', src: portraitOf(k, 'enemy'), alt: '', style: `right:${4 + i * 17}%` })));
}

/** Where to go out to: the lands there are, what is known of each, and what opens those that are still closed. */
export const mount = defineScreen(`${deskCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal }) => {
  const view = await client.read('lands');
  if (signal.aborted) return;
  let busy = false;
  const back = sheet({ tag: 'button', seed: 5, corner: 8, className: 'act quiet home' }, h('span', null, say('common.back'))), note = h('p', { class: 'note', role: 'alert' });
  const leave = () => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place: 'camp' }); };
  back.addEventListener('click', leave);
  const go = async (l: LandBrief) => {
    if (busy) return;
    busy = true; sound.play('select');
    try { emit({ type: 'go', place: (await client.send('land.enter', { land: l.id })).place }); }
    catch (error) { busy = false; sound.play('denied'); note.textContent = error instanceof Error ? error.message : String(error); note.classList.add('shown'); setTimeout(() => note.classList.remove('shown'), 3200); }
  };
  const cards = view.lands.map((l, i) => {
    const press = l.closed ? null : sheet({ tag: 'button', seed: i + 51, corner: 8, className: 'act' }, say('lands.go'));
    press?.addEventListener('click', () => void go(l));
    press?.setAttribute('aria-label', `${say('lands.go')}: ${l.name}`);
    return h('article', { class: `land${l.closed ? ' closed' : ''}`, 'aria-label': l.name }, h('i', { class: 'under', style: `clip-path:${rim(i + 810, 'torn')}` }), h('i', { class: 'face', style: `clip-path:${rim(i + 820, 'torn')}` }),
      h('div', { class: 'on' }, viewOf(l, i + 91), h('h2', null, l.name), h('p', null, l.text),
        l.closed ? h('p', { class: 'why' }, h('b', null, say('lands.closed')), ' ', l.closed) : h('p', { class: 'known' }, h('b', null, l.ago === null ? say('lands.never') : l.ago ? say('lands.ago', { n: l.ago }) : say('lands.today')), l.ago === null ? null : h('span', null, say('lands.seen', { n: l.seen, of: l.parts }))), press));
  });
  const room = h('main', { class: `room${settings.textScale > 1.15 ? ' large' : ''}`, tabindex: '-1', 'aria-label': say('lands.title') }, h('div', { class: 'desk', 'aria-hidden': 'true' }, h('img', { src: url(planks(chance(80))), alt: '' }), h('i', null)),
    h('header', { class: 'bar' }, back, h('p', { class: 'title' }, say('lands.title'))), h('div', { class: 'lands' }, ...cards), note);
  root.append(room);
  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const all = [...room.querySelectorAll<HTMLElement>('.land button')], on = all.indexOf((root.getRootNode() as ShadowRoot).activeElement as HTMLElement), step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Escape') leave(); else if (step && all.length) all[on < 0 ? 0 : (on + step + all.length) % all.length]!.focus(); else return;
    e.preventDefault();
  }, { signal });
  root.classList.add('ready');
  sound.play('unfold');
  room.focus({ preventScroll: true });
});
export default mount;
