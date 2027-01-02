import type { ContentId, Hex, MapView, TrackView } from '#port';
import { hexKey, sameHex } from '#port';

/** What one herd has left behind in one night, as far as somebody has found it. */
export interface Walk { what: ContentId; name: string; bodies: number; /** Nights since; 0 is last night. */ age: number; /** From where they were first read to the hex the last ones point to. */ path: readonly Hex[] }

/** Single tracks put together to walks. */
export function walksOf(tracks: readonly TrackView[]): Walk[] {
  const from = new Map(tracks.map(t => [hexKey(t.at), t])), left = new Set(tracks), walks: Walk[] = [];
  const next = (t: TrackView): TrackView | null => { const n = from.get(hexKey(t.to)); return n && n.what === t.what && n.bodies === t.bodies && n.age === t.age ? n : null; };
  const follow = (first: TrackView) => { const path = [first.at]; for (let t: TrackView | null = first; t && left.delete(t); t = next(t)) path.push(t.to); walks.push({ what: first.what, name: first.name, bodies: first.bodies, age: first.age, path }); };
  const led = new Set(tracks.map(next));
  for (const t of tracks) if (!led.has(t)) follow(t);
  // Who came back to where they began has no first step.
  for (const t of left) follow(t);
  return walks;
}

export const endOf = (w: Walk): Hex => w.path.at(-1)!;
/** The freshest tracks on a hex. */
export const walkAt = (walks: readonly Walk[], at: Hex): Walk | null => walks.filter(w => w.path.some(h => sameHex(h, at))).sort((a, b) => a.age - b.age)[0] ?? null;
/** Walks that lead somewhere one does not see: they do not end where that herd was seen, or where it went on later. */
export const loose = (map: MapView, walks: readonly Walk[]): Walk[] => walks.filter(w => !map.pieces.some(p => p.what === w.what && !p.hearsay && sameHex(p.at, endOf(w))) && !walks.some(o => o.what === w.what && o.age < w.age && o.path.slice(0, -1).some(h => sameHex(h, endOf(w)))));

/** How many rows of feet they make: one alone, a few, or many. */
export const rowsOf = (bodies: number): number => (bodies < 2 ? 1 : bodies < 6 ? 2 : 3);

const winds = ['east', 'southEast', 'south', 'southWest', 'west', 'northWest', 'north', 'northEast'] as const;
/** Radians from the east, clockwise, as on the page. */
export const turnOf = (a: Hex, b: Hex): number => Math.atan2((b.r - a.r) * 1.5, (b.q - a.q + (b.r - a.r) / 2) * Math.sqrt(3));
/** The way from one hex to another, as the compass on the page calls it. */
export const windOf = (a: Hex, b: Hex): (typeof winds)[number] => winds[(Math.round(turnOf(a, b) / (Math.PI / 4)) + 8) % 8]!;
