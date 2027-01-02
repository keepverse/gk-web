import { goodPicture, groundOf, itemImage, planks, portraitOf } from '#art';
import { chance, defineScreen, deskCss, h, rim, sheet, type Say } from '#kit';
import type { ChronicleView } from '#port';
import css from './chronicle.css?inline';
import { chapters, tell, type About, type Chapter } from './telling.ts';

const url = (markup: string) => `data:image/svg+xml,${encodeURIComponent(markup)}`;
const pictures = new Map<string, string>();
function pictureFor({ kind, id }: About): string | null {
  if (kind === 'mark' || !id) return null;
  let src = pictures.get(`${kind} ${id}`);
  if (!src) pictures.set(`${kind} ${id}`, (src = kind === 'species' ? portraitOf(id, 'enemy') : kind === 'good' ? url(goodPicture(id)) : kind === 'item' ? itemImage({ base: id }) : url(groundOf(id).tile(chance(7)))));
  return src;
}

/** What has happened, newest first, one leaf for every time out and every stay in camp. */
export const mount = defineScreen(`${deskCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal }) => {
  const [view, camp] = await Promise.all([client.read('chronicle'), client.read('compendium')]);
  if (signal.aborted) return;
  let busy = false;
  const leave = () => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place: 'compendium' }); };
  const back = sheet({ tag: 'button', seed: 5, corner: 8, className: 'act quiet home' }, h('span', null, say('compendium.title')));
  back.addEventListener('click', leave);
  const all = chapters(view).reverse();
  const room = h('main', { class: `room${settings.textScale > 1.15 ? ' large' : ''}`, 'aria-label': say('chronicle.title') },
    h('div', { class: 'desk', 'aria-hidden': 'true' }, h('img', { src: url(planks(chance(79))), alt: '' }), h('i', null)), h('header', { class: 'bar' }, back, h('p', { class: 'title' }, `${camp.hero.name}: ${say('chronicle.title')}`)),
    h('div', { class: 'scroll', tabindex: '0' }, all.length ? h('ol', { class: 'leaves' }, ...all.map((c, i) => leaf(c, i, view, say))) : h('p', { class: 'nobody' }, say('chronicle.none'))));
  root.append(room);
  root.addEventListener('keydown', e => { if (e.key !== 'Escape' || e.ctrlKey || e.metaKey || e.altKey) return; leave(); e.preventDefault(); }, { signal });
  root.classList.add('ready');
  sound.play('unfold');
  room.querySelector<HTMLElement>('.scroll')!.focus({ preventScroll: true });
});
export default mount;

function leaf(c: Chapter, i: number, view: ChronicleView, say: Say): HTMLElement {
  let day = 0;
  return h('li', { class: `leaf ${c.out ? 'out' : 'in'}` }, h('i', { class: 'under', style: `clip-path:${rim(i + 710, 'torn')}` }), h('i', { class: 'face', style: `clip-path:${rim(i + 720, 'torn')}` }),
    h('div', { class: 'on' }, h('h2', null, say(c.out ? 'chronicle.out' : 'chronicle.camp'), h('small', null, c.from === c.to ? say('chronicle.day', { n: c.from }) : say('chronicle.days', { from: c.from, to: c.to }))),
      h('ul', null, ...c.facts.flatMap(f => {
        const line = tell(f, view, say);
        if (!line) return [];
        const src = pictureFor(line.about), fresh = f.day !== day;
        day = f.day;
        return [h('li', { class: `${line.great ? 'great ' : ''}${f.kind} ${line.about.kind === 'mark' ? line.about.id : ''}` }, h('span', { class: 'day' }, fresh ? say('chronicle.day', { n: f.day }) : ''), src ? h('img', { src, alt: '' }) : h('i', { class: 'mark', 'aria-hidden': 'true' }),
          h('p', null, h('b', null, line.text), line.more ? `: ${line.more}` : '', h('small', null, f.place), line.why ? h('em', null, line.why) : null))];
      }))));
}
