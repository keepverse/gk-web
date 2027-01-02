import { faded, figureOf, framed, inksOf, landOf, pencilled, thingPicture } from '#art';
import { chance, type Say } from '#kit';
import type { Hex, LandPiece, MapView } from '#port';
import { ageAt, groundAt, groundId, knownOf, type Known } from './chart.ts';

export const url = (markup: string): string => `data:image/svg+xml,${encodeURIComponent(markup)}`;
/** The print of a ground, as it lies on the page. */
export const tileOf = (ground: string): string => url(landOf(ground).tile(chance(7)));

/** What a card tells of: a piece, or the ground of a hex. */
export interface Subject { id: string; at: Hex; kind: 'wild' | 'thing' | 'ground'; known: Known; name: string; count: string | null; age: string; level: string | null; text: string; /** Why it should not be taken for certain, or that nothing is left to do. */ doubts: readonly string[]; picture(): string }

/** How old what is known of a piece is, in words. */
export function ageOf(p: LandPiece, say: Say): string {
  if (p.hearsay) return say(p.ago > 1 ? 'map.told' : p.ago ? 'map.toldDay' : 'map.toldToday', { n: p.ago });
  return say(p.ago > 1 ? 'map.seen' : p.ago ? 'map.seenDay' : 'map.seenToday', { n: p.ago });
}
export const groundAge = (map: MapView, at: Hex, say: Say): string => { const age = ageAt(map, at); return age < 0 ? '' : say(age === 0 ? 'map.seenToday' : age === 1 ? 'map.seenDay' : 'map.seen', { n: age }); };

export function ofPiece(p: LandPiece, say: Say): Subject {
  const known = knownOf(p), wild = p.kind === 'wild', as = known === 'told' ? pencilled : known === 'now' ? (x: string) => x : faded;
  return {
    id: p.id, at: p.at, kind: p.kind, known, name: p.name, age: ageOf(p, say), text: p.text,
    count: wild ? say(p.bodies === 1 ? 'map.wildOne' : 'map.wild', { n: p.bodies }) : p.state, level: wild ? say('common.level', { n: p.level }) : null,
    doubts: [...(known === 'now' ? [] : [say(known === 'told' ? 'map.hearsay' : 'map.stale')]), ...(wild || p.uses.length ? [] : [say('map.empty')])],
    picture: () => (wild ? framed(as(figureOf(p.what).draw(inksOf('enemy'))), [-30, -40, 560]) : url(as(thingPicture(p.what, p.uses.length > 0)))),
  };
}
export function ofGround(map: MapView, at: Hex, say: Say): Subject | null {
  const ground = groundAt(map, at), word = ground && map.words[ground], now = ageAt(map, at) === 0;
  return ground && word ? { id: groundId(at), at, kind: 'ground', known: now ? 'now' : 'old', name: word.name, count: null, age: groundAge(map, at, say), level: null, text: word.text, doubts: now ? [] : [say('map.stale')], picture: () => tileOf(ground) } : null;
}
