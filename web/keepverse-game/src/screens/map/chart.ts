import { remembered } from '#art';
import type { Hex, LandPiece, LandLegion, MapView, TileView } from '#port';

/** Reading the rows of a land. Nothing here decides anything: it only finds what the port has told. */
export const hexOf = (i: number, wide: number): Hex => { const r = Math.floor(i / wide); return { q: (i % wide) - (r >> 1), r }; };
/** Its place in `ages`, or -1 beyond the edge. */
export function indexOf(map: MapView, h: Hex): number { const c = h.q + (h.r >> 1); return c < 0 || c >= map.wide || h.r < 0 || h.r >= map.rows.length ? -1 : h.r * map.wide + c; }
export const ageAt = (map: MapView, h: Hex): number => map.ages[indexOf(map, h)] ?? -1;
/** The ground of a hex, or null where nobody has been. */
export function groundAt(map: MapView, h: Hex): string | null { const i = indexOf(map, h); return i < 0 || map.ages[i]! < 0 ? null : map.legend[map.rows[h.r]![i % map.wide]!] ?? null; }
export const apart = (a: Hex, b: Hex): number => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;

/** What is printed on a hex: its ground as it is seen, or as it is remembered. */
export function printOf(map: MapView, h: Hex): string | null { const ground = groundAt(map, h); return ground && ageAt(map, h) ? remembered(ground) : ground; }
/** Every hex somebody has seen, with what is printed there. */
export const seenTiles = (map: MapView): TileView[] => map.ages.flatMap((_, i) => { const at = hexOf(i, map.wide), ground = printOf(map, at); return ground ? [{ at, ground }] : []; });

/** The middles of the largest parts nobody has seen, and how many hexes there are around each, to write something there. */
export function blanks(map: MapView, most: number, least: number): { at: Hex; far: number }[] {
  const high = map.rows.length, known = map.ages.map(a => a >= 0), found: { at: Hex; far: number }[] = [];
  // Names and pieces that are only told of lie out there too.
  const told = [...map.names.map(n => n.at), ...map.pieces.map(p => p.at)].filter(h => ageAt(map, h) < 0), taken = [...map.ages.flatMap((_, i) => (known[i] ? [hexOf(i, map.wide)] : [])), ...told.flatMap(h => [-2, -1, 0, 1, 2].map(x => ({ q: h.q + x, r: h.r })))];
  while (found.length < most) {
    let best = { at: { q: 0, r: 0 }, far: 0 };
    for (let i = 0; i < known.length; i++) {
      if (known[i]) continue;
      const at = hexOf(i, map.wide), c = i % map.wide, near = found.reduce((n, f) => Math.min(n, apart(at, f.at) - f.far), Infinity);
      // Words are wide and low: the rim above and below may be twice as near as the one beside.
      let far = Math.min(c + 1, map.wide - c, (at.r + 1) * 2, (high - at.r) * 2, near);
      for (const t of taken) { if (far <= best.far) break; far = Math.min(far, apart(at, t)); }
      if (far > best.far) best = { at, far };
    }
    if (best.far < least) break;
    found.push(best);
  }
  return found;
}

/** Legions that could still do something today and have no order. */
export const idle = (map: MapView): LandLegion[] => map.legions.filter(l => l.effort.now > 0 && !l.goal);
/** What a piece is to the player: in sight, seen earlier today, seen on another day, or only told of. */
export type Known = 'now' | 'today' | 'old' | 'told';
export const knownOf = (map: MapView, p: LandPiece): Known => (p.hearsay ? 'told' : p.ago ? 'old' : ageAt(map, p.at) ? 'today' : 'now');
