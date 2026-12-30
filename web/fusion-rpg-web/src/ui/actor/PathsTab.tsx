import type { Pending } from "@/contract/pending";
import type { ElementId } from "@/contract/types";
import type { ActorSheetDto } from "@/contract/actorSurface";
import { PassivesTab } from "./PassivesTab";

/** Catalog kind `paths` mounts the shipped PassivesTab body plus the sheet's species/tree summary. */
export function PathsTab({
  elementTyping,
  sheet
}: {
  elementTyping?: Pending<{ primary: ElementId; secondary?: ElementId }>;
  sheet?: ActorSheetDto | null;
}) {
  const paths = sheet?.paths;
  const trees = paths?.trees ?? [];
  // P1 CP3: sheet element typing is the source (never the permanently-pending ActorView field).
  const typing = sheet?.elementTyping
    ? ({ state: "known", value: sheet.elementTyping } as Pending<{ primary: ElementId; secondary?: ElementId }>)
    : elementTyping;
  return (
    <div data-testid="paths-tab">
      {paths ? (
        <div className="mb-3 text-xs text-muted" data-testid="paths-sheet-summary">
          <span data-testid="paths-species">
            {paths.speciesName ?? paths.speciesId ?? "No species"}
          </span>
          {paths.rankDisplayName ? <span> · {paths.rankDisplayName}</span> : null}
          {trees.length > 0 ? (
            <span data-testid="paths-owned-trees">
              {" "}· {trees.map((t) => `${t.name ?? t.treeId} (${t.ownedNodeCount})`).join(", ")}
            </span>
          ) : (
            <span data-testid="paths-owned-trees-empty"> · No owned tree nodes</span>
          )}
        </div>
      ) : null}
      <PassivesTab elementTyping={typing} />
    </div>
  );
}
