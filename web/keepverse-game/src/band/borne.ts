import { hasPicture, packedPicture, packSizeOf, type PackSize } from '#art';
import type { ActorView, Fact, PileView, ThingView } from '#port';

/** What somebody bears, as the facts tell it: every good under its id, spare gear as `gear`, and the level of burden when that costs something. */
export interface Borne { goods: readonly ThingView[]; level: Fact | null; size: PackSize }
const isThing = (f: Fact) => f.kind !== null && (f.kind === 'gear' || hasPicture(f.kind)), isLevel = (f: Fact) => !!f.kind?.startsWith('burden.');

export const thingsIn = (facts: readonly Fact[]): ThingView[] => facts.filter(isThing).map(f => ({ id: f.kind!, name: f.name, n: Number(f.value) })).sort((a, b) => b.n - a.n);
export function borneBy(facts: readonly Fact[]): Borne { const level = facts.find(isLevel) ?? null; return { goods: thingsIn(facts), level, size: packSizeOf(level?.kind ?? null) }; }
/** Everything else that is told. */
export const besides = (facts: readonly Fact[]): Fact[] => facts.filter(f => !isThing(f));

/** The pack on the back of somebody in a fight, as a picture; null for one who has none there. What it took from others is seen before its own. */
export function packOn(a: Pick<ActorView, 'id' | 'carries' | 'facts'>, piles: readonly Pick<PileView, 'by' | 'holds'>[] = []): string | null {
  const taken = piles.find(p => p.by === a.id), { goods, size } = borneBy(taken?.holds ?? a.facts);
  return taken ? packedPicture(TAKEN, goods.slice(0, 3).map(g => g.id)) : a.carries ? packedPicture(size, goods.slice(0, 3).map(g => g.id)) : null;
}
/** A sack, as it lay on the ground: nothing says any more how full its owner was. */
const TAKEN: PackSize = 1;
