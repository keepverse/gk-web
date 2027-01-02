import { foil, noFoil } from '#art';
import { h, svg, type Say } from '#kit';
import type { ForgedView } from '#port';

/** The gold leaf somebody has, and with `all` the places where more would go. */
export const starsOf = (f: ForgedView | undefined, all = false): HTMLElement | null => (f && (f.stars || all) ? h('span', { class: `gold-leaf${all ? ' all' : ''}`, role: 'img', 'aria-label': `${f.stars} / ${f.mostStars}` }, ...Array.from({ length: all ? f.mostStars : f.stars }, (_, i) => svg(i < f.stars ? foil() : noFoil()))) : null);
/** Who went into them, by name. Nobody is forgotten by going into somebody else. */
export const intoThem = (f: ForgedView | undefined, say: Say): HTMLElement | null => (f?.given.length ? h('p', { class: 'into-them' }, say('press.into', { names: f.given.join(', ') })) : null);
