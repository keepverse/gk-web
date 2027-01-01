import {
  isCell,
  type LocationCommand,
  type LocationView,
  type ValidationResult,
  type WalkTarget,
} from "./contracts.ts";

export interface CommandInput {
  requestId: string;
  baseRevision: string;
  type: "walk" | "leave";
  target?: WalkTarget;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validId(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 200;
}

export function validateCommandEnvelope(command: LocationCommand): ValidationResult<LocationCommand> {
  if (!isRecord(command)) return { ok: false, code: "invalid_command", message: "command must be an object" };
  if (!validId(command.requestId)) return { ok: false, code: "invalid_command", message: "requestId required" };
  if (typeof command.baseRevision !== "string" || !command.baseRevision.trim()) {
    return { ok: false, code: "invalid_command", message: "baseRevision required" };
  }
  if (command.requestId !== command.requestId.trim()) {
    return { ok: false, code: "invalid_command", message: "requestId must be trimmed" };
  }
  if (command.type === "leave") {
    if (Object.keys(command).some((key) => !["requestId", "baseRevision", "type"].includes(key))) {
      return { ok: false, code: "invalid_command", message: "unknown leave field" };
    }
    return { ok: true, value: { requestId: command.requestId, baseRevision: command.baseRevision, type: "leave" } };
  }
  if (command.type !== "walk" || !isRecord(command.target)) {
    return { ok: false, code: "invalid_command", message: "unknown command type" };
  }
  if (Object.keys(command).some((key) => !["requestId", "baseRevision", "type", "target"].includes(key))) {
    return { ok: false, code: "invalid_command", message: "unknown walk field" };
  }
  const target = command.target;
  if (target.kind === "spot") {
    if (Object.keys(target).some((key) => !["kind", "spotId"].includes(key))) {
      return { ok: false, code: "invalid_command", message: "unknown spot target field" };
    }
    if (!validId(target.spotId)) return { ok: false, code: "invalid_command", message: "spotId required" };
    return {
      ok: true,
      value: {
        requestId: command.requestId,
        baseRevision: command.baseRevision,
        type: "walk",
        target: { kind: "spot", spotId: target.spotId },
      },
    };
  }
  if (target.kind === "cell") {
    if (Object.keys(target).some((key) => !["kind", "x", "y"].includes(key))) {
      return { ok: false, code: "invalid_command", message: "unknown cell target field" };
    }
    if (!isCell(target)) return { ok: false, code: "invalid_command", message: "cell x/y required" };
    return {
      ok: true,
      value: {
        requestId: command.requestId,
        baseRevision: command.baseRevision,
        type: "walk",
        target: { kind: "cell", x: target.x, y: target.y },
      },
    };
  }
  return { ok: false, code: "invalid_command", message: "unknown walk target" };
}

/** Validates a command against the current view's capabilities and targets. */
export function validateCommandForView(
  view: LocationView,
  command: LocationCommand,
): ValidationResult<LocationCommand> {
  const envelope = validateCommandEnvelope(command);
  if (!envelope.ok) return envelope;
  const normalized = envelope.value;
  if (normalized.type === "leave") {
    if (!view.capabilities.includes("leave")) {
      return { ok: false, code: "unsupported_command", message: "leave is not available here" };
    }
    return { ok: true, value: normalized };
  }
  const target = normalized.target;
  if (target.kind === "spot") {
    if (!view.capabilities.includes("walk-spot")) {
      return { ok: false, code: "unsupported_command", message: "spot walk is not available here" };
    }
    const spot = view.spots.find((entry) => entry.id === target.spotId);
    if (!spot) return { ok: false, code: "unknown_target", message: "no such spot" };
    if (!spot.selectable) return { ok: false, code: "not_selectable", message: "spot is not selectable" };
    return { ok: true, value: normalized };
  }
  if (!view.capabilities.includes("walk-cell")) {
    return { ok: false, code: "unsupported_command", message: "cell walk is not available here" };
  }
  const { width, height, walkable } = view.grid;
  if (target.x < 0 || target.y < 0 || target.x >= width || target.y >= height) {
    return { ok: false, code: "out_of_bounds", message: "target is outside the grid" };
  }
  if (!walkable[target.y * width + target.x]) {
    return { ok: false, code: "not_walkable", message: "target cell is not walkable" };
  }
  return { ok: true, value: normalized };
}

export function createCommand(
  view: LocationView,
  requestId: string,
  input:
    | { type: "walk"; target: WalkTarget }
    | { type: "leave" },
): LocationCommand {
  return input.type === "leave"
    ? { requestId, baseRevision: view.revision, type: "leave" }
    : { requestId, baseRevision: view.revision, type: "walk", target: input.target };
}
