import type { Say } from '#kit';
import type { PromiseView } from '#port';

/** "Promised 7: 3 still needed". */
export const promised = (p: PromiseView, say: Say): string => say(p.short ? 'promise.short' : 'promise.met', { n: p.n, short: p.short });
/** The same, and how long they wait. */
export const waited = (p: PromiseView, say: Say): string => `${promised(p, say)}. ${say(p.days > 1 ? 'promise.days' : p.days ? 'promise.day' : 'promise.today', { n: p.days })}`;
