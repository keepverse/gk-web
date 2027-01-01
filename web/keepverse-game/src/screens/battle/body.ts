import type { ActorView, ContentId } from '#port';

/** The figure an actor wears: its kind, and for a hero the weapon in hand, in the form the art registry reads. */
export const bodyOf = (a: Pick<ActorView, 'kind' | 'weapon'>): ContentId => (a.weapon ? `${a.kind}+${a.weapon}` : a.kind);
export const standing = (a: ActorView): boolean => a.hp.now > 0;

/** Those who stand in front of someone, as the camera sees it. `swing` is the camera's turn around the page. */
export function blockers(spots: ReadonlyMap<string, { x: number; z: number }>, of: readonly string[], swing = 0): string[] {
  const c = Math.cos(swing), s = Math.sin(swing), seen = (p: { x: number; z: number }) => ({ x: p.x * c - p.z * s, z: p.x * s + p.z * c });
  return [...spots].filter(([id, p]) => !of.includes(id) && of.some(t => { const a = spots.get(t); if (!a) return false; const q = seen(a), b = seen(p); return b.z - q.z > 0.4 && b.z - q.z < 3.6 && Math.abs(b.x - q.x) < 1.35; })).map(([id]) => id);
}
