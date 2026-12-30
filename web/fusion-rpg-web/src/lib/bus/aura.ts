import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getJson, sendJson } from "./rest";
import { queryKeys } from "./keys";
import { invalidateActorSheet } from "./invalidate";

// ---- DTOs (aura-skill T18c wire shapes -- AuraCatalogEndpoints.cs / AuraRuntimeEndpoints.cs /
// AuraDerivedEndpoints.cs) ----

export type AuraUpkeepCostDto = {
  resourceId: string;
  amountMin: number;
  amountMax: number;
  when: string;
};

export type AuraCatalogItemDto = {
  auraId: string;
  aptitudeId: string;
  displayName?: string;
  icon?: string;
  reading?: string;
  attributeId?: string;
  containerId?: string;
  slot?: string;
  maxActive?: number;
  scope?: { where: string; host: string; who: string; relation: string };
  grantChannels?: string[];
  contestChannels?: string[];
  isReversed?: boolean;
  scaling?: { attributeId: string; perScoreMilli: number };
  upkeep: AuraUpkeepCostDto[];
};

export type AuraCatalogDto = {
  items: AuraCatalogItemDto[];
};

export type AuraRuntimeStateDto = {
  instanceId: string;
  activeAuraIds: string[];
  equippedAuraIds: string[];
  maxActiveAuras: number;
  revision: number;
  upkeepByAura?: Record<string, AuraUpkeepCostDto[]>;
};

export type AuraEnableResultDto = {
  instanceId: string;
  enabledAuraId: string;
  evictedAuraId: string | null;
  activeAuraIds: string[];
  revision: number;
};

export type AuraDisableResultDto = {
  instanceId: string;
  disabledAuraId: string;
  wasActive: boolean;
  activeAuraIds: string[];
  revision: number;
};

export type DerivedContributionDto = {
  sourceId: string;
  op: string;
  value: number;
};

export type DerivedChannelDto = {
  channelId: string;
  value: number;
  contributions: DerivedContributionDto[];
};

export type ActorDerivedDto = {
  instanceId: string;
  channels: DerivedChannelDto[];
};

/** Wire shape for GET /api/actors/{id}/sheet (ActorSheetDto). */
export type ActorContributionDto = {
  sourceId: string;
  label: string;
  op: string;
  value: number;
};

export type ActorSheetChannelDto = {
  channelId: string;
  displayName: string;
  reading: string;
  composeKind: string;
  /** D6: wire twin of Contracts double Value (overflow widen is a separate Core ticket). */
  value: number;
  contributions: ActorContributionDto[];
  unitClass: string;
  defaultValue: number;
  /** Null when uncapped (e.g. status.resist.omni). */
  cap: number | null;
  /** D2 authoritative: active|default|capped|stub|no-producer|unregistered. */
  renderState: string;
};

export type ActorElementTypingDto = {
  primary: string;
  secondary?: string;
};

export type ActorStatusGlyphDto = {
  statusId: string;
  remainingPermille?: number | null;
};

export type ActorResourcePoolDto = {
  resourceId: string;
  current?: number | null;
  max?: number | null;
};

export type ActorShieldSummaryDto = {
  elementId?: string | null;
  current?: number | null;
  max?: number | null;
  stacks?: number | null;
};

/** Wire shape for one drain-order shield layer on ActorSheetDto (S1). */
export type ActorShieldLayerDto = {
  shieldId: string;
  elementId?: string | null;
  current: number;
  max: number;
  priority: number;
  sourceId: string;
  isInnate: boolean;
  regenPerSecond?: number | null;
  broken?: boolean;
};

export type ActorStandingDto = {
  offense: number;
  survivability: number;
  control: number;
  utility: number;
  economy: number;
};

export type ActorSheetDto = {
  instanceId: string;
  playerId: number;
  side: string;
  typeId: number;
  displayName: string | null;
  speciesId?: string | null;
  speciesName?: string | null;
  phase?: string | null;
  roleLabel?: string | null;
  level: number;
  xp?: number;
  xpToNext?: number | null;
  elementTyping?: ActorElementTypingDto | null;
  standing?: ActorStandingDto | null;
  liveStatuses?: ActorStatusGlyphDto[];
  resourcePools?: ActorResourcePoolDto[];
  shieldSummary?: ActorShieldSummaryDto | null;
  shieldLayers?: ActorShieldLayerDto[];
  derived: ActorSheetChannelDto[];
  primary: ActorContributionDto[];
  traits?: ActorTraitDto[];
  attributes?: ActorAttributesSectionDto;
  progression?: ActorProgressionSectionDto;
  identity?: Record<string, unknown>;
  equipment?: ActorEquipmentSectionDto;
  actions?: ActorActionsSectionDto;
  paths?: ActorPathsSectionDto;
  roles?: ActorRolesSectionDto;
  auras?: ActorAuraRowDto[];
  /** Attribute-state revision (written by allocation/XP owning gates). */
  revision?: number;
};

/** UI-facing alias of the sheet projection (keeps DTO-named imports out of ui/ per contractGuard). */
export type ActorSheetProjection = ActorSheetDto;

export type ActorTraitDto = {
  traitId: string;
  displayName: string;
  reading: string;
  contributions: ActorContributionDto[];
};

export type ActorAttributesSectionDto = {
  baseScore: number;
  creationPoints: number;
  pointsPerLevel: number;
  totalPoints: number;
  unspentPoints: number;
  scores: Record<string, number>;
};

export type ActorProgressionSectionDto = {
  level: number;
  xp: number;
  xpToNext: number | null;
  hpCurrent: number;
  hpMax: number;
  unspentAttributePoints: number;
};

export type ActorActionsSectionDto = {
  actionLoadout?: string[];
  heldActionIds?: string[];
};

export type ActorAuraUpkeepDto = {
  resourceId: string;
  amountMin: number;
  amountMax: number;
  when: string;
};

export type ActorAuraRowDto = {
  auraId: string;
  aptitudeId: string;
  displayName: string;
  icon: string;
  reading: string;
  attributeId: string;
  slot: string;
  maxActive: number;
  exclusiveGroup?: string | null;
  scopeWhere: string;
  scopeRelation: string;
  grantChannels: string[];
  contestChannels: string[];
  isReversed: boolean;
  upkeep: ActorAuraUpkeepDto[];
  perScoreMilli: number;
  equipped: boolean;
  active: boolean;
  state: "active" | "equipped-inactive" | "locked" | string;
  owningGateId: string;
};

export type ActorEquipmentSlotDto = {
  slot: string;
  refKind: string;
  refId: string;
  itemInstanceId?: string | null;
  containerId?: string | null;
};

export type ActorEquipmentModDto = {
  channelId: string;
  sourceId: string;
  label: string;
  op: string;
  value: number;
};

export type ActorEquipmentSectionDto = {
  slots: ActorEquipmentSlotDto[];
  modsJson: string;
  mods: ActorEquipmentModDto[];
  loadout: string[];
};

export type ActorPathTreeDto = {
  treeId: string;
  name?: string | null;
  category: string;
  ownedNodeCount: number;
  soulLevels: number;
};

export type ActorPathsSectionDto = {
  speciesId?: string | null;
  speciesName?: string | null;
  rank?: string | null;
  rankDisplayName?: string | null;
  trees: ActorPathTreeDto[];
};

export type ActorRolesSectionDto = {
  roleLabel: string;
  isCommander: boolean;
  commanderEmpireId?: string | null;
  contextLabels: string[];
};

/** GG-49 fiction labels when lean `/derived` omits `label`. */
export function contributionFictionLabel(sourceId: string): string {
  if (!sourceId.trim()) return "(unattributed)";
  if (sourceId === "rpg.progression") return "Progression";
  if (sourceId === "rpg.resource.base") return "Resource base";
  if (sourceId.startsWith("equip:")) {
    const parts = sourceId.split(":");
    const role = parts[1] ?? "unknown";
    const item = parts[2] ?? "";
    return !item || item === "unknown" ? `Equip · ${role}` : `Equip · ${role} (${item})`;
  }
  if (sourceId.startsWith("aptitude.")) return `Aptitude · ${sourceId.slice("aptitude.".length)}`;
  if (sourceId.startsWith("tree.")) return `Tree · ${sourceId.slice("tree.".length).replace(/\./g, "/")}`;
  if (sourceId.startsWith("status:")) return `Status · ${sourceId.slice("status:".length)}`;
  if (sourceId.startsWith("grant:")) return `Grant · ${sourceId.slice("grant:".length)}`;
  if (sourceId.startsWith("primary:")) return `Primary · ${sourceId.slice("primary:".length)}`;
  return sourceId;
}

// ---- Queries ----

export function useAuraCatalog() {
  return useQuery({
    queryKey: ["auraCatalog"] as const,
    queryFn: () => getJson<AuraCatalogDto>("/api/auras"),
    staleTime: Infinity // authored data, never changes at runtime
  });
}

/** Q2 / AE-2B.5: actor-owned aura state (durable active set + actor loadout + authored upkeep). */
export function useActorAuras(instanceId: string | null | undefined) {
  return useQuery({
    queryKey: ["actorAuras", instanceId ?? ""] as const,
    queryFn: () => getJson<AuraRuntimeStateDto>(`/api/actors/${encodeURIComponent(instanceId!)}/auras`),
    enabled: !!instanceId
  });
}

export function useActorDerived(instanceId: string | null | undefined) {
  return useQuery({
    queryKey: ["actorDerived", instanceId ?? ""] as const,
    queryFn: () => getJson<ActorDerivedDto>(`/api/actors/${encodeURIComponent(instanceId!)}/derived`),
    enabled: !!instanceId
  });
}

export function useActorSheet(instanceId: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.actorSheet(instanceId ?? ""),
    queryFn: () => getJson<ActorSheetDto>(`/api/actors/${encodeURIComponent(instanceId!)}/sheet`),
    enabled: !!instanceId
  });
}

// ---- Mutations ----

export function useEnableActorAura(instanceId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    meta: { entity: "Aura" },
    mutationFn: (auraId: string) =>
      sendJson<AuraEnableResultDto>(
        `/api/actors/${encodeURIComponent(instanceId!)}/auras/enable`,
        "POST",
        { auraId }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["actorAuras", instanceId ?? ""] });
      // Actor-owned toggle: refresh the unified sheet (Derived/Standing includes aura:{id}).
      invalidateActorSheet(qc, instanceId);
    }
  });
}

export function useDisableActorAura(instanceId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    meta: { entity: "Aura" },
    mutationFn: (auraId: string) =>
      sendJson<AuraDisableResultDto>(
        `/api/actors/${encodeURIComponent(instanceId!)}/auras/disable`,
        "POST",
        { auraId }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["actorAuras", instanceId ?? ""] });
      invalidateActorSheet(qc, instanceId);
    }
  });
}
