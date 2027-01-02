import type { Place } from '#port';
import type { Text } from './en.ts';

/** What the way back is called, by the page it leads to. */
export const backTo = (place: Place): Text => (place === 'map' ? 'common.backLand' : place === 'road' ? 'common.backRoad' : 'common.back');
