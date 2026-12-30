import type { LegionUnitView } from "./legionTypes";

/**
 * Pack-art mapping (pure): a fantasy unit declares `artCreature` (the VCMI creature
 * key it is dressed as); the stream catalog maps that key to its live animation id.
 * Units whose creature is absent from the catalog simply keep placeholder art.
 */
export type StreamCatalogCreature = { id: string; animation?: string };

export function resolveUnitAssets(
  units: LegionUnitView[],
  catalogCreatures: StreamCatalogCreature[],
): Record<string, string> {
  const byCreature = new Map<string, string>();
  for (const c of catalogCreatures) {
    if (!c.animation) continue;
    byCreature.set(c.id, c.animation);
    // Catalog ids are namespaced (`core:pikeman`); pack data declares the bare key.
    const bare = c.id.split(":").pop();
    if (bare) byCreature.set(bare, c.animation);
  }
  const out: Record<string, string> = {};
  for (const u of units) {
    const assetId = u.artCreature ? byCreature.get(u.artCreature) : undefined;
    if (assetId) out[u.id] = assetId;
  }
  return out;
}
