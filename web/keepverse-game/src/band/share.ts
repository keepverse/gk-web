import { h } from '#kit';

/** How something stands to the best of its kind: a short bar, and never a number beside it. `word` says it to whoever cannot see it. */
export const share = (percent: number, word: string): HTMLElement => h('span', { class: `share${percent >= 100 ? ' best' : ''}`, role: 'img', 'aria-label': word }, h('i', { style: `width:${percent}%` }));
