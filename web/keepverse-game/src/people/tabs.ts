import { h, type Say } from '#kit';
import type { Place } from '#port';

const pages = [['legion', 'legion.places'], ['burden', 'legion.burden']] as const;
/** The pages about the legion, as tabs: who stands where, and who carries what. */
export const legionTabs = (here: (typeof pages)[number][0], say: Say, go: (place: Place) => void): HTMLElement =>
  h('nav', { class: 'tabs', 'aria-label': say('legion.pages') }, ...pages.map(([place, word]) => h('button', { type: 'button', 'aria-current': place === here ? 'page' : null, onclick: () => { if (place !== here) go(place); } }, say(word))));
