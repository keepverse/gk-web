import { h, svg, type Say } from '#kit';
import { iconOf } from '#art';
import type { BurdenView, GameClient, Place } from '#port';
import { gathered, things } from './things.ts';

/** Where the player goes when a fight is over. Where the rules say, unless it left something on the ground: then straight to
 *  that, for it is gone when the next fight begins. A reward comes first, and the book of creatures tells of it itself. */
export async function afterFight(client: GameClient, place: Place): Promise<Place> {
  if (place !== 'camp' && place !== 'map' && place !== 'road') return place;
  const burden = await client.read('burden').catch(() => null);
  return burden?.last && burden.ground.length ? 'burden' : place;
}

/** A strip that says what lies on the ground, on a page from which the next fight is begun; null when nothing does. */
export function lying(burden: Pick<BurdenView, 'ground'> | null, say: Say, go: () => void): HTMLElement | null {
  if (!burden?.ground.length) return null;
  const all = gathered(burden.ground), strip = h('button', { type: 'button', class: 'lying', onclick: go }, h('span', null, say('burden.lying')), things(all.slice(0, 4)), h('small', null, say('burden.gone')), svg(iconOf('mark.right')));
  return strip;
}
