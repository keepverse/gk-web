import { goodPicture, soul } from '#art';
import { grouped, h, svg, type Say } from '#kit';
import type { AskedView } from '#port';

const url = (picture: string) => `data:image/svg+xml,${encodeURIComponent(picture)}`;
/** What something asks for, as the things themselves with their number; what one has not enough of is only a shape. */
export const asked = (needs: readonly AskedView[], say: Say, souls = 0): HTMLElement | null => (needs.length || souls ? h('span', { class: 'asked' },
  ...needs.map(n => h('span', { class: n.have < n.needs ? 'short' : null, title: say('company.good', { name: n.name, have: n.have, needs: n.needs }) }, h('img', { src: url(goodPicture(n.good)), alt: n.name }), h('b', null, n.needs))),
  souls ? h('span', { title: say('company.souls', { n: grouped(souls) }) }, svg(soul(), 'soul'), h('b', null, grouped(souls))) : null) : null);
