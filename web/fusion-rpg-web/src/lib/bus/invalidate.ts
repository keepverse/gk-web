import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { queryKeys } from "./keys";

export function keysForEventKind(kind: string): QueryKey[] {
  if (kind.includes("mix") || kind.includes("recipe") || kind.startsWith("fusion.")) {
    return [queryKeys.recipes];
  }
  if (kind.startsWith("board.") || kind.startsWith("match.") || kind.startsWith("wave.")) {
    return [queryKeys.runs, queryKeys.metrics, queryKeys.health];
  }
  if (kind.startsWith("plant.") || kind.startsWith("zombie.") || kind.startsWith("mower.")) {
    return [queryKeys.types, queryKeys.sim, queryKeys.metrics];
  }
  return [];
}


/**
 * One invalidation helper for the unified character read (`GET /api/actors/{id}/sheet`, AE-2.5).
 * A specific instanceId refreshes only that actor's sheet; omitting it refreshes every open sheet
 * (for player-scope writes that do not name an actor). Callers never hand-copy the key tuple.
 */
export function invalidateActorSheet(
  qc: Pick<QueryClient, "invalidateQueries">,
  instanceId?: string | null
) {
  if (instanceId) {
    void qc.invalidateQueries({ queryKey: queryKeys.actorSheet(instanceId) });
  } else {
    void qc.invalidateQueries({ queryKey: ["actorSheet"] });
  }
}
