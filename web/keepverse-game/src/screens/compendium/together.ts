import { goodPicture, itemImage } from '#art';
import { h, rim, sheet, type Say } from '#kit';
import type { SetView } from '#port';
import { pic, url } from './creature.ts';

/** What belongs together: its pieces, what they do when all are worn, and what makes that grow. */
export function togetherOf(s: SetView, say: Say, feed: () => void): HTMLElement {
  const press = s.ready ? sheet({ tag: 'button', seed: 61, corner: 7, className: 'act feed' }, say('sets.feed')) : null;
  press?.addEventListener('click', feed);
  press?.setAttribute('aria-label', `${say('sets.feed')}: ${s.name}`);
  return h('section', { class: `together${s.whole ? ' whole' : ''}`, 'aria-label': s.name }, h('i', { class: 'under', style: `clip-path:${rim(331, 'torn')}` }), h('i', { class: 'face', style: `clip-path:${rim(332, 'torn')}` }),
    h('div', { class: 'on' },
      h('div', { class: 'pieces' }, ...s.pieces.map(p => h('figure', { class: p.worn ? 'worn' : p.have ? 'had' : 'none', title: p.name }, h('img', { src: itemImage({ base: p.base }), alt: `${p.name}, ${say(p.worn ? 'sets.worn' : p.have ? 'sets.had' : 'sets.none')}` })))),
      h('div', { class: 'does' }, h('h3', null, s.name, h('small', null, say(s.whole ? 'sets.whole' : 'sets.together'))), h('p', null, s.does),
        s.whole && s.next ? h('p', { class: 'next' }, h('b', null, say('sets.next')), ' ', s.next, ...s.needs.map(n => h('span', { class: n.have < n.needs ? 'short' : '' }, pic('', url(goodPicture(n.good))), `${n.have} / ${n.needs}`))) : null),
      press));
}
