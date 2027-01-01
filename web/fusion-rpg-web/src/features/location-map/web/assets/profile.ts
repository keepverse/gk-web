/**
 * Pure pack-profile contract/resolver shared by the Phaser renderer and tests.
 * No DOM/Phaser imports here.
 */

export interface FrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ActorProfile {
  image?: string;
  anchor: "bottom-center";
  footprintCells?: number;
  /** Direction key -> frames. Use "*" as a direction-agnostic fallback. */
  frames: Record<string, FrameRect[]>;
  fps?: number;
}

export interface TileProfileEntry {
  image?: string;
  frame: FrameRect;
}

export interface PackProfile {
  schemaVersion: number;
  id: string;
  projection: "top-down-3/4";
  tile: { width: number; height: number };
  atlas: { image: string };
  tiles: Record<string, TileProfileEntry>;
  actors?: Record<string, ActorProfile>;
  fallback?: { mode?: string };
  license?: string;
  source?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFrame(value: unknown): value is FrameRect {
  return (
    isRecord(value) &&
    typeof value.x === "number" &&
    typeof value.y === "number" &&
    typeof value.w === "number" &&
    typeof value.h === "number" &&
    value.w > 0 &&
    value.h > 0
  );
}

export function validatePackProfile(value: unknown): { ok: true; profile: PackProfile } | { ok: false; error: string } {
  if (!isRecord(value)) return { ok: false, error: "profile must be an object" };
  if (value.schemaVersion !== 1) return { ok: false, error: "unsupported schemaVersion" };
  if (typeof value.id !== "string" || !value.id.trim()) return { ok: false, error: "id required" };
  if (value.projection !== "top-down-3/4") return { ok: false, error: "unsupported projection" };
  if (!isRecord(value.tile) || typeof value.tile.width !== "number" || typeof value.tile.height !== "number") {
    return { ok: false, error: "tile size required" };
  }
  if (!isRecord(value.atlas) || typeof value.atlas.image !== "string" || !value.atlas.image) {
    return { ok: false, error: "atlas image required" };
  }
  if (!isRecord(value.tiles)) return { ok: false, error: "tiles map required" };
  for (const [key, entry] of Object.entries(value.tiles)) {
    if (!isRecord(entry) || !isFrame(entry.frame)) return { ok: false, error: `invalid tile frame for ${key}` };
  }
  if (value.actors !== undefined) {
    if (!isRecord(value.actors)) return { ok: false, error: "actors must be an object" };
    for (const [key, actor] of Object.entries(value.actors)) {
      if (!isRecord(actor) || actor.anchor !== "bottom-center" || !isRecord(actor.frames)) {
        return { ok: false, error: `invalid actor ${key}` };
      }
      for (const [dir, frames] of Object.entries(actor.frames)) {
        if (!Array.isArray(frames) || frames.length === 0 || !frames.every(isFrame)) {
          return { ok: false, error: `invalid actor frames ${key}/${dir}` };
        }
      }
    }
  }
  return { ok: true, profile: value as unknown as PackProfile };
}

export interface ResolvedTileFrame {
  image: string;
  frame: FrameRect;
}

export function resolveTileFrame(profile: PackProfile | null, semanticKey: string): ResolvedTileFrame | null {
  if (!profile) return null;
  const entry = profile.tiles[semanticKey];
  if (!entry) return null;
  return { image: entry.image ?? profile.atlas.image, frame: entry.frame };
}

export interface ResolvedActorFrame {
  image: string;
  frame: FrameRect;
  anchor: "bottom-center";
  footprintCells: number;
}

export function resolveActorFrame(
  profile: PackProfile | null,
  visualKey: string,
  facing: string | undefined,
): ResolvedActorFrame | null {
  if (!profile?.actors) return null;
  const actor = profile.actors[visualKey];
  if (!actor) return null;
  const direction = facing && actor.frames[facing] ? facing : actor.frames["*"] ? "*" : Object.keys(actor.frames)[0];
  const frames = direction ? actor.frames[direction] : undefined;
  if (!frames?.length) return null;
  return {
    image: actor.image ?? profile.atlas.image,
    frame: frames[0]!,
    anchor: actor.anchor,
    footprintCells: actor.footprintCells ?? 1,
  };
}

export function resolveActorFrames(
  profile: PackProfile | null,
  visualKey: string,
  facing: string | undefined,
): ResolvedActorFrame[] | null {
  if (!profile?.actors) return null;
  const actor = profile.actors[visualKey];
  if (!actor) return null;
  const direction = facing && actor.frames[facing] ? facing : actor.frames["*"] ? "*" : Object.keys(actor.frames)[0];
  const frames = direction ? actor.frames[direction] : undefined;
  if (!frames?.length) return null;
  return frames.map((frame) => ({
    image: actor.image ?? profile.atlas.image,
    frame,
    anchor: actor.anchor,
    footprintCells: actor.footprintCells ?? 1,
  }));
}

export function stableHash(text: string): number {
  let hash = 7;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 31) + text.charCodeAt(i)) >>> 0;
  return hash;
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const s = saturation / 100;
  const l = lightness / 100;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** Deterministic flat color for a semantic key when no pack frame resolves. */
export function fallbackColor(semanticKey: string): string {
  const prefix = semanticKey.split(".")[0] ?? semanticKey;
  const key = semanticKey.replace(/^[^.]+\./, "");
  if (key === "water" || key === "liquid") return "#356b8e";
  if (key === "rock" || key === "wall") return "#5c5f6d";
  if (key === "floor" || key === "street" || key === "square") return prefix === "terrain" ? "#8c8678" : "#6c655c";
  if (key === "door") return "#5a3b22";
  if (key === "roof") return "#a24e3b";
  const hue = stableHash(semanticKey) % 360;
  const lightness = prefix === "actor" ? 42 : prefix === "terrain" ? 44 : 48;
  return hslToHex(hue, 42, lightness);
}

/** Placeholder friendly label used only by diagnostic screenshots/tests. */
export function fallbackLabel(semanticKey: string): string {
  const parts = semanticKey.split(".");
  return (parts[parts.length - 1] ?? semanticKey).slice(0, 2).toUpperCase();
}
