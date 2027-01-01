/**
 * Location-map engine contracts.
 *
 * Pure types and runtime guards. This module must never import Phaser, DOM,
 * HTTP, filesystem, asset files, pack names, tile sizes, or Marinara modules.
 */

export const LOCATION_KINDS = ["town", "dungeon", "interior"] as const;
export type LocationKind = (typeof LOCATION_KINDS)[number];

export const LOCATION_CAPABILITIES = ["walk-spot", "walk-cell", "leave"] as const;
export type LocationCapability = (typeof LOCATION_CAPABILITIES)[number];

export const FACINGS = ["n", "e", "s", "w"] as const;
export type Facing = (typeof FACINGS)[number];

export const LAYER_ROLES = ["ground", "decor", "overlay"] as const;
export type LayerRole = (typeof LAYER_ROLES)[number];

export interface Cell {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LocationRef {
  kind: LocationKind;
  /** Opaque owner identifier in the current chat/host scope. */
  id: string;
}

export type SemanticTile = string;

export interface LocationLayer {
  id: string;
  role: LayerRole;
  /** Row-major, length width * height; null means nothing drawn in this layer. */
  tiles: Array<SemanticTile | null>;
}

export interface LocationSpot {
  id: string;
  kind: "building" | "square" | "exit";
  /** Anchor cell used for party placement and click target. */
  cell: Cell;
  /** Optional clickable footprint in cells (building lot, square). */
  area?: Rect;
  label?: string;
  selectable: boolean;
}

export interface LocationActor {
  id: string;
  cell: Cell;
  facing?: Facing;
  /** Semantic actor key resolved by a PackProfile in the renderer. */
  visual: string;
  isParty?: boolean;
}

export interface LocationExit {
  id: string;
  cell: Cell;
  kind: "way-out" | "door" | "host-leave";
  labelKey?: string;
}

export interface LocationView {
  ref: LocationRef;
  kind: LocationKind;
  name?: string;
  /** Adapter-issued opaque token for the projected state. */
  revision: string;
  hour?: number;
  grid: {
    width: number;
    height: number;
    /** Row-major, length width * height. Display/click filtering only; owner validates. */
    walkable: boolean[];
  };
  layers: LocationLayer[];
  spots: LocationSpot[];
  actors: LocationActor[];
  exits: LocationExit[];
  capabilities: LocationCapability[];
  hand?: boolean;
}

export type WalkTarget =
  | { kind: "spot"; spotId: string }
  | { kind: "cell"; x: number; y: number };

export interface CommandEnvelope {
  requestId: string;
  baseRevision: string;
}

export type LocationCommand =
  | (CommandEnvelope & { type: "walk"; target: WalkTarget })
  | (CommandEnvelope & { type: "leave" });

export interface CommandReceipt {
  requestId: string;
  accepted: boolean;
  replayed: boolean;
  code?: string;
  messageKey?: string;
  minutes?: number;
  position?: Cell;
  ownerReceiptId?: string;
}

export interface CommandTransition {
  actorId: string;
  from?: Cell;
  path: Cell[];
}

export interface CommandOutcome {
  receipt: CommandReceipt;
  view: LocationView | null;
  exited?: boolean;
  transition?: CommandTransition;
}

export type ValidationFailure = { ok: false; code: string; message?: string };
export type ValidationOk<T> = { ok: true; value: T };
export type ValidationResult<T> = ValidationOk<T> | ValidationFailure;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isCell(value: unknown): value is Cell {
  return isRecord(value) && isInt(value.x) && isInt(value.y);
}

function isRect(value: unknown): value is Rect {
  return (
    isRecord(value) &&
    isInt(value.x) &&
    isInt(value.y) &&
    isInt(value.w) &&
    isInt(value.h) &&
    value.w > 0 &&
    value.h > 0
  );
}

function inGrid(cell: Cell, width: number, height: number): boolean {
  return cell.x >= 0 && cell.y >= 0 && cell.x < width && cell.y < height;
}

export function validateLocationView(value: unknown): ValidationResult<LocationView> {
  if (!isRecord(value)) return { ok: false, code: "invalid_view", message: "view must be an object" };
  if (!isRecord(value.ref) || !LOCATION_KINDS.includes(value.ref.kind as LocationKind) || !isNonEmptyString(value.ref.id)) {
    return { ok: false, code: "invalid_view", message: "invalid ref" };
  }
  const kind = value.ref.kind as LocationKind;
  if (value.kind !== kind) return { ok: false, code: "invalid_view", message: "kind/ref mismatch" };
  if (!isNonEmptyString(value.revision)) return { ok: false, code: "invalid_view", message: "missing revision" };
  if (value.name !== undefined && typeof value.name !== "string") {
    return { ok: false, code: "invalid_view", message: "invalid name" };
  }
  if (value.hour !== undefined && (!isInt(value.hour) || value.hour < 0 || value.hour > 23)) {
    return { ok: false, code: "invalid_view", message: "invalid hour" };
  }
  if (!isRecord(value.grid)) return { ok: false, code: "invalid_view", message: "missing grid" };
  const { width, height, walkable } = value.grid;
  if (!isInt(width) || !isInt(height) || width <= 0 || height <= 0 || width > 512 || height > 512) {
    return { ok: false, code: "invalid_view", message: "invalid grid size" };
  }
  const cells = width * height;
  if (!Array.isArray(walkable) || walkable.length !== cells || walkable.some((entry) => typeof entry !== "boolean")) {
    return { ok: false, code: "invalid_view", message: "walkable must be width*height booleans" };
  }
  if (!Array.isArray(value.layers) || value.layers.length === 0) {
    return { ok: false, code: "invalid_view", message: "layers must not be empty" };
  }
  for (const layer of value.layers) {
    if (!isRecord(layer) || !isNonEmptyString(layer.id) || !LAYER_ROLES.includes(layer.role as LayerRole)) {
      return { ok: false, code: "invalid_view", message: "invalid layer" };
    }
    if (!Array.isArray(layer.tiles) || layer.tiles.length !== cells) {
      return { ok: false, code: "invalid_view", message: "layer tiles must be width*height" };
    }
    for (const tile of layer.tiles) {
      if (tile !== null && !isNonEmptyString(tile)) {
        return { ok: false, code: "invalid_view", message: "invalid semantic tile" };
      }
    }
  }
  if (!Array.isArray(value.spots)) return { ok: false, code: "invalid_view", message: "spots must be an array" };
  for (const spot of value.spots) {
    if (
      !isRecord(spot) ||
      !isNonEmptyString(spot.id) ||
      !["building", "square", "exit"].includes(spot.kind as string) ||
      !isCell(spot.cell) ||
      !inGrid(spot.cell, width, height) ||
      typeof spot.selectable !== "boolean"
    ) {
      return { ok: false, code: "invalid_view", message: "invalid spot" };
    }
    if (spot.area !== undefined && !isRect(spot.area)) {
      return { ok: false, code: "invalid_view", message: "invalid spot area" };
    }
    if (spot.label !== undefined && typeof spot.label !== "string") {
      return { ok: false, code: "invalid_view", message: "invalid spot label" };
    }
  }
  if (!Array.isArray(value.actors)) return { ok: false, code: "invalid_view", message: "actors must be an array" };
  for (const actor of value.actors) {
    if (
      !isRecord(actor) ||
      !isNonEmptyString(actor.id) ||
      !isCell(actor.cell) ||
      !inGrid(actor.cell, width, height) ||
      !isNonEmptyString(actor.visual)
    ) {
      return { ok: false, code: "invalid_view", message: "invalid actor" };
    }
    if (actor.facing !== undefined && !FACINGS.includes(actor.facing as Facing)) {
      return { ok: false, code: "invalid_view", message: "invalid facing" };
    }
    if (actor.isParty !== undefined && typeof actor.isParty !== "boolean") {
      return { ok: false, code: "invalid_view", message: "invalid party flag" };
    }
  }
  if (!Array.isArray(value.exits)) return { ok: false, code: "invalid_view", message: "exits must be an array" };
  for (const exit of value.exits) {
    if (
      !isRecord(exit) ||
      !isNonEmptyString(exit.id) ||
      !isCell(exit.cell) ||
      !inGrid(exit.cell, width, height) ||
      !["way-out", "door", "host-leave"].includes(exit.kind as string)
    ) {
      return { ok: false, code: "invalid_view", message: "invalid exit" };
    }
    if (exit.labelKey !== undefined && typeof exit.labelKey !== "string") {
      return { ok: false, code: "invalid_view", message: "invalid exit labelKey" };
    }
  }
  if (!Array.isArray(value.capabilities)) {
    return { ok: false, code: "invalid_view", message: "capabilities must be an array" };
  }
  for (const capability of value.capabilities) {
    if (!LOCATION_CAPABILITIES.includes(capability as LocationCapability)) {
      return { ok: false, code: "invalid_view", message: "unknown capability" };
    }
  }
  if (new Set(value.capabilities).size !== value.capabilities.length) {
    return { ok: false, code: "invalid_view", message: "duplicate capability" };
  }
  if (value.hand !== undefined && typeof value.hand !== "boolean") {
    return { ok: false, code: "invalid_view", message: "invalid hand flag" };
  }
  return { ok: true, value: value as unknown as LocationView };
}

export function validateLocationRef(value: unknown): ValidationResult<LocationRef> {
  if (!isRecord(value) || !LOCATION_KINDS.includes(value.kind as LocationKind) || !isNonEmptyString(value.id)) {
    return { ok: false, code: "invalid_ref", message: "ref must be {kind,id}" };
  }
  return { ok: true, value: { kind: value.kind as LocationKind, id: value.id } };
}

export function refusalOutcome(
  requestId: string,
  code: string,
  messageKey = "location.refused",
): CommandOutcome {
  return {
    receipt: { requestId, accepted: false, replayed: false, code, messageKey },
    view: null,
  };
}

export function acceptedOutcome(view: LocationView, receipt: Partial<CommandReceipt> & { requestId: string }): CommandOutcome {
  return {
    receipt: {
      accepted: true,
      replayed: false,
      ...receipt,
    },
    view,
  };
}

export function cloneView(view: LocationView): LocationView {
  return {
    ...view,
    ref: { ...view.ref },
    grid: { ...view.grid, walkable: [...view.grid.walkable] },
    layers: view.layers.map((layer) => ({ ...layer, tiles: [...layer.tiles] })),
    spots: view.spots.map((spot) => ({
      ...spot,
      cell: { ...spot.cell },
      ...(spot.area ? { area: { ...spot.area } } : {}),
    })),
    actors: view.actors.map((actor) => ({ ...actor, cell: { ...actor.cell } })),
    exits: view.exits.map((exit) => ({ ...exit, cell: { ...exit.cell } })),
    capabilities: [...view.capabilities],
  };
}
