/**
 * Phaser cue shape. Keepverse VFX SSOT stays semantic: cue id + anchor, no colors or timings.
 * Catalog data binds a cue id to a streamed clip. Boards do not invent a second VFX language.
 */
import type { ClipRequest } from "./clip";

export type PhaserVfxCue = {
  cueId: string;
  x: number;
  y: number;
};

export type CueClipCatalog = Readonly<Record<string, ClipRequest>>;

export function clipForCue(catalog: CueClipCatalog, cueId: string): ClipRequest | null {
  return catalog[cueId] ?? null;
}
