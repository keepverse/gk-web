import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCreatureRoster } from "@/lib/bus/creatures";
import { adaptActor } from "@/contract/adapt";
import { known } from "@/contract/pending";

// Same pattern RelicsLayer.tsx already uses for this exact situation: a layer may never import a
// raw REST DTO type directly (contractGuard.ts, T4's sealed-contract rule) — derive it from the
// adapter function's own parameter instead.
type UniqueActorDto = Parameters<typeof adaptActor>[0];
import { PanelShell } from "@/shell/PanelShell";
import { Banner, Button, Select } from "@/ui";
import {
  ActorCard,
  ActorCollection,
  ActorSheetStandalone,
  type ActorCollectionItem,
  type ActorCollectionQuery,
  type ActorRungState
} from "@/ui/actor";
import { EmptyState } from "@/ui/EmptyState";

type SortOrder = "level-desc" | "level-asc";

/**
 * The bound roster (information-architecture.md §3: `C`, replaces
 * `/roster`). Ladder rungs: ActorCollection (GG-50/51) for the list, card for the
 * selected creature's detail — the same `ActorView` contract T8 built, never a
 * second rendering of the same data (GG-9). No `typeId` anywhere: every
 * label here comes from the adapted view, not the raw DTO.
 */
export function CreaturesLayer({
  open,
  onOpenChange,
  playerId,
  selectedId,
  onSelect
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  playerId: number;
  selectedId: string | null;
  onSelect: (instanceId: string | null) => void;
}) {
  const navigate = useNavigate();
  // AE-3.5: roster comes from /api/creatures/{playerId} (profile names/species/rarity).
  const query = useCreatureRoster(playerId);
  const rawItems = query.data?.items ?? [];
  const specimens = rawItems.map((row: unknown) => {
    const r = row as { actor?: UniqueActorDto; profile?: { nickname?: string | null; speciesId?: string; rarity?: string; star?: number } } & UniqueActorDto;
    const actor = r.actor ?? r;
    return { actor, profile: r.profile ?? null };
  });
  const toView = (s: { actor: UniqueActorDto; profile: { nickname?: string | null; speciesId?: string; rarity?: string; star?: number } | null }) => {
    const base = adaptActor(s.actor);
    const label = s.profile?.nickname ?? s.profile?.speciesId ?? null;
    return { ...base, displayName: label ? known(label) : base.displayName };
  };
  const actors = specimens.map((s) => s.actor);
  const selected = selectedId ? specimens.find((s) => s.actor.instanceId === selectedId) : undefined;
  const selectedState: ActorRungState | null = selected ? { kind: "ready", data: toView(selected) } : null;

  // T27/GG-51: query + sort belong to the layer — plain `useState` already survives close/reopen
  // within the session (`SanctumStage.tsx`'s `mountedLayers` gate keeps the instance mounted).
  // Volume cutoffs (GG-50) live in ActorCollection / lawnPresentationTokens — not restated here.
  const [collectionQuery, setCollectionQuery] = useState<ActorCollectionQuery>({
    search: "",
    side: "all",
    sort: "default"
  });
  const [sortOrder, setSortOrder] = useState<SortOrder>("level-desc");
  const [sheetActorId, setSheetActorId] = useState<string | null>(null);

  const items: ActorCollectionItem[] = useMemo(() => {
    const sorted = [...actors].sort((a, b) =>
      sortOrder === "level-desc" ? b.level - a.level : a.level - b.level
    );
    return sorted.map((a: UniqueActorDto) => {
      const specimen = specimens.find((s) => s.actor.instanceId === a.instanceId);
      const view = specimen ? toView(specimen) : adaptActor(a);
      const species = specimen?.profile?.speciesId ?? "";
      const rarity = specimen?.profile?.rarity ?? "";
      const name = view.displayName && view.displayName.state === "known" ? view.displayName.value : "";
      return {
        key: a.instanceId,
        label: `lvl ${a.level} ${a.phase} ${name} ${species} ${rarity}`.trim(),
        sideLabel: a.side,
        rungState: { kind: "ready" as const, data: view }
      };
    });
  }, [actors, sortOrder]);

  return (
    <PanelShell
      open={open}
      onOpenChange={onOpenChange}
      title="Creatures"
      subtitle={`${actors.length} bound`}
      testId="creatures-layer"
    >
      {query.isLoading ? (
        <p className="text-sm text-muted" data-testid="creatures-loading" aria-busy="true">
          Loading creatures…
        </p>
      ) : query.isError ? (
        <Banner tone="error" data-testid="creatures-error">
          Couldn't load your creatures.
          <Button size="sm" variant="ghost" className="ml-2" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </Banner>
      ) : actors.length === 0 ? (
        <EmptyState
          title="No creatures bound yet"
          hint="Bind one to see it here — the roster fills in as you play."
        />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2" data-testid="creatures-controls">
            <Select
              data-testid="creatures-sort"
              aria-label="Sort creatures"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
            >
              <option value="level-desc">Level (high to low)</option>
              <option value="level-asc">Level (low to high)</option>
            </Select>
          </div>

          <p className="text-xs text-muted" data-testid="creatures-rung-note">
            Rows keep the virtualized list's row-height math simple at volume; names, species and
            rarity come from the unified creature profile.
          </p>

          <ActorCollection
            testId="creatures"
            items={items}
            density="list"
            query={collectionQuery}
            onQueryChange={setCollectionQuery}
            selectionKey={selectedId}
            onSelect={(key) => onSelect(key === selectedId ? null : key)}
            empty={
              <EmptyState
                testId="creatures-no-match"
                title="No creatures match"
                hint="Try a different search or filter."
              />
            }
          />

          {selectedState ? (
            <div data-testid="creatures-detail">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Selected</p>
              <ActorCard
                state={selectedState}
                onInspect={() => setSheetActorId(selected?.actor.instanceId ?? null)}
              />
              {selected?.actor.phase === "Roster" ? (
                <Button
                  size="sm"
                  className="mt-2"
                  data-testid="creatures-deploy"
                  onClick={() => navigate(`/lawn?deploy=${encodeURIComponent(selected.actor.instanceId)}`)}
                >
                  Deploy to the lawn
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
      {sheetActorId ? (
        <ActorSheetStandalone actorId={sheetActorId} onClose={() => setSheetActorId(null)} />
      ) : null}
    </PanelShell>
  );
}
