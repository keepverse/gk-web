import Phaser from "phaser";
import { VISUAL_TOKENS } from "../visualTokens";
import { motionDuration, motionShake } from "../motionSettings";
import { createBoardLayers, type BoardLayers } from "@/game/board/BoardLayers";
import { ClipStage, type ClipScene } from "@/game/presentation/ClipStage";
import { clipKey } from "@/game/presentation/clip";
import {
  createHexGeometry,
  type BattlefieldConfig,
  type HexCoord,
  type HexGeometry,
  VCMI_FIELD_CONFIG,
} from "../geometry/HexGeometry";

/**
 * Battlefield composition-root scene (Layer 1, M2+M3). Owns the camera, the layered
 * display list and pointer→hex interaction; owns no gameplay rule. Units/effects are
 * later milestones (M5/M6) plugging into the same layer containers.
 *
 * Environment-first rendering: the field is a painted ground (generated backdrop),
 * not 187 opaque hexagons. The grid is an overlay with three visibility modes:
 * hidden (default) / interactive (hover+selection only) / tactical (full grid,
 * reserved edges marked).
 */

export type GridMode = "hidden" | "interactive" | "tactical";

export interface BattlefieldSceneData {
  config?: BattlefieldConfig;
  gridMode?: GridMode;
  /** Unit archetypes for placeholder texture generation (streamed real art replaces
   * these textures later without touching placement/sync code). */
  archetypes?: { id: string; tier: number; role: string; flying: boolean; assetId?: string }[];
}

/** One stack as the stage syncs it: server footprint coords, pool state, selection. */
export interface BattlefieldActorSync {
  key: string;
  side: string;
  unitId: string;
  tier: number;
  role: string;
  survived: boolean;
  unitsRemaining: number;
  hpRemaining: number;
  maxHp: number;
  /** Server playable coords (15-wide window); the scene maps them into the field. */
  footprint: { x: number; y: number }[];
}

export const BATTLEFIELD_SCENE_KEY = "legion-battlefield";

/** Decode PNG bytes via an <img> element (reliable for PNG in every engine). */
async function decodeViaImage(bytes: Uint8Array): Promise<HTMLCanvasElement> {
  const blob = new Blob([bytes as BlobPart], { type: "image/png" });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("backdrop PNG decode failed"));
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d")!.drawImage(img, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Decode an uncompressed 24/32-bit BMP (BI_RGB) into a canvas. Throws on anything else. */
function decodeBmp(bytes: Uint8Array): HTMLCanvasElement {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] !== 0x42 || bytes[1] !== 0x4d) throw new Error("backdrop is not a BMP");
  const dataOffset = view.getUint32(10, true);
  const width = view.getInt32(18, true);
  const rawHeight = view.getInt32(22, true);
  const bpp = view.getUint16(28, true);
  const compression = view.getUint32(30, true);
  if (compression !== 0 || (bpp !== 24 && bpp !== 32) || width <= 0 || rawHeight === 0) {
    throw new Error(`unsupported BMP (bpp=${bpp}, compression=${compression})`);
  }
  const height = Math.abs(rawHeight);
  const topDown = rawHeight < 0;
  const rowStride = Math.floor(((bpp * width + 31) / 32)) * 4;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(width, height);
  const bytesPerPixel = bpp / 8;
  for (let y = 0; y < height; y++) {
    const srcRow = topDown ? y : height - 1 - y;
    const rowStart = dataOffset + srcRow * rowStride;
    for (let x = 0; x < width; x++) {
      const si = rowStart + x * bytesPerPixel;
      const di = (y * width + x) * 4;
      image.data[di] = bytes[si + 2]!;
      image.data[di + 1] = bytes[si + 1]!;
      image.data[di + 2] = bytes[si]!;
      image.data[di + 3] = bytesPerPixel === 4 ? bytes[si + 3]! : 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Procedural battlefield ground: grass gradient, dirt lane down the middle, blotches. */
function makeBackdropCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#5d7a43");
  grad.addColorStop(0.5, "#677d46");
  grad.addColorStop(1, "#556f3c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const rnd = mulberry32(20261230);
  // Dirt lane across the middle (the armies' meeting ground).
  ctx.fillStyle = "rgba(146, 118, 84, 0.55)";
  const laneY = height * 0.38;
  const laneH = height * 0.24;
  ctx.fillRect(0, laneY, width, laneH);
  for (let i = 0; i < 260; i++) {
    const dirt = rnd() < 0.5;
    ctx.fillStyle = dirt
      ? `rgba(${120 + rnd() * 60}, ${95 + rnd() * 40}, ${60 + rnd() * 30}, ${0.12 + rnd() * 0.25})`
      : `rgba(${60 + rnd() * 50}, ${95 + rnd() * 55}, ${40 + rnd() * 30}, ${0.12 + rnd() * 0.22})`;
    const r = 4 + rnd() * 22;
    ctx.beginPath();
    ctx.ellipse(rnd() * width, rnd() * height, r, r * (0.4 + rnd() * 0.5), rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass tufts
  ctx.strokeStyle = "rgba(38, 64, 30, 0.5)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 420; i++) {
    const x = rnd() * width;
    const y = rnd() * height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 4, y - 4 - rnd() * 5);
    ctx.stroke();
  }
  // Edge darkening (reserved columns read as border ground, not playable field).
  const edge = ctx.createLinearGradient(0, 0, width, 0);
  edge.addColorStop(0, "rgba(20,16,10,0.55)");
  edge.addColorStop(0.06, "rgba(20,16,10,0)");
  edge.addColorStop(0.94, "rgba(20,16,10,0)");
  edge.addColorStop(1, "rgba(20,16,10,0.55)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, width, height);
  return canvas;
}

export class BattlefieldScene extends Phaser.Scene {
  private geometry!: HexGeometry;
  private layers!: BoardLayers;
  private overlay!: Phaser.GameObjects.Graphics;
  private gridMode: GridMode = "hidden";
  private hovered: HexCoord | null = null;
  private selected: HexCoord | null = null;
  private dragStart: { x: number; y: number; scrollX: number; scrollY: number } | null = null;
  private dragMoved = false;
  private archetypes: { id: string; tier: number; role: string; flying: boolean; assetId?: string }[] = [];
  private assetByUnit = new Map<string, string>();
  private spriteUnitByKey = new Map<string, string>();
  private shadowByKey = new Map<string, Phaser.GameObjects.Image>();
  private hpBars = new Map<string, Phaser.GameObjects.Graphics>();
  private activeRing: Phaser.GameObjects.Graphics | null = null;
  private frameBBoxCache = new Map<string, { w: number; h: number; originX: number; originY: number } | null>();
  private clips: ClipStage | null = null;
  private unitContainers = new Map<string, Phaser.GameObjects.Container>();
  private unitBadges = new Map<string, Phaser.GameObjects.Text>();
  private unitSprites = new Map<string, Phaser.GameObjects.Sprite>();
  private selectionRing: Phaser.GameObjects.Graphics | null = null;
  private legalG: Phaser.GameObjects.Graphics | null = null;
  private intentG: Phaser.GameObjects.Graphics | null = null;
  private approachG: Phaser.GameObjects.Graphics | null = null;
  private rangeG: Phaser.GameObjects.Graphics | null = null;
  private threatG: Phaser.GameObjects.Graphics | null = null;
  private pendingSync: { actors: BattlefieldActorSync[]; selectedKey: string | null } | null = null;
  private pendingLegal: {
    moves: { x: number; y: number }[];
    targetCells: { x: number; y: number }[][];
    activeHead: { x: number; y: number } | null;
  } | null = null;
  private backdropImage: Phaser.GameObjects.Image | null = null;
  private pendingBackdropUrl: string | null = null;
  private prevPositions = new Map<string, { x: number; y: number }>();
  /** Actors whose movement is currently owned by playMovementPath (B1 guard):
   * syncActors must not kill, snap or straight-tween them mid-path. */
  private pathOwned = new Set<string>();
  /** Persistent corpse markers drawn for stacks that died this session (T4.2). */
  private corpseGhosts: Phaser.GameObjects.Graphics[] = [];
  private prevHp = new Map<string, number>();
  private prevSurvived = new Map<string, boolean>();
  private prevActiveKey: string | null = null;
  private legalMovesField: HexCoord[] = [];
  private legalMoveSet = new Set<string>();
  private legalTargetCells: HexCoord[][] = [];
  private activeHeadField: HexCoord | null = null;

  constructor() {
    super(BATTLEFIELD_SCENE_KEY);
  }

  init(data: BattlefieldSceneData): void {
    const config = data.config ?? VCMI_FIELD_CONFIG;
    const origin = 24;
    this.geometry = createHexGeometry(config, 34, origin, origin);
    this.gridMode = data.gridMode ?? "hidden";
    this.hovered = null;
    this.selected = null;
    this.userMovedCamera = false;
    this.archetypes = data.archetypes ?? [];
    this.assetByUnit = new Map(
      this.archetypes.filter((a) => a.assetId).map((a) => [a.id, a.assetId!]),
    );
    this.spriteUnitByKey.clear();
    this.unitContainers.clear();
    this.unitBadges.clear();
    this.unitSprites.clear();
    this.resetBattleState();
  }

  /** Public per-battle reset (T5.4/B1): corpses and per-battle playback state
   * from the previous battle must not leak into the next one in the same mount.
   * The host calls this at every battle start (scene init alone never re-runs). */
  resetBattleState(): void {
    for (const corpse of this.corpseGhosts) corpse.destroy();
    this.corpseGhosts = [];
    this.pathOwned.clear();
    // Stop any in-flight playback tweens, then destroy every unit container so
    // no sprite/badge/HP bar from the previous battle survives into deployment
    // or the next battle (a reused key would otherwise keep stale art).
    for (const c of this.unitContainers.values()) {
      this.tweens.killTweensOf(c);
      c.destroy();
    }
    this.unitContainers.clear();
    this.unitBadges.clear();
    this.unitSprites.clear();
    this.spriteUnitByKey.clear();
    this.shadowByKey.clear();
    this.hpBars.clear();
    // Legal/threat/marker graphics and their backing fields of the old battle.
    this.legalMovesField = [];
    this.legalMoveSet = new Set();
    this.legalTargetCells = [];
    this.activeHeadField = null;
    this.pendingLegal = null;
    this.pendingSync = null;
    if (this.intentG) {
      this.tweens.killTweensOf(this.intentG);
      this.intentG.clear();
    }
    this.approachG?.clear();
    this.legalG?.clear();
    this.rangeG?.clear();
    this.threatG?.clear();
    this.activeRing?.clear();
    this.selectionRing?.clear();
    this.prevPositions.clear();
    this.prevHp.clear();
    this.prevSurvived.clear();
    this.prevActiveKey = null;
    this.hovered = null;
    this.selected = null;
    this.redrawOverlay();
  }

  preload(): void {
    const size = this.geometry.fieldPixelSize();
    const canvas = makeBackdropCanvas(Math.ceil(size.width), Math.ceil(size.height));
    this.textures.addCanvas("legion-backdrop", canvas);
    for (const a of this.archetypes) {
      this.generateArchetypeTexture(a.id, a.tier, a.role, a.flying);
    }
    if (this.archetypes.length === 0) {
      this.generateArchetypeTexture("unit-default", 1, "melee", false);
    }
    const shadow = this.make.graphics({ x: 0, y: 0 }, false);
    shadow.fillStyle(0x000000, 0.35);
    shadow.fillEllipse(32, 10, 56, 16);
    shadow.generateTexture("unit-shadow", 64, 20);
    shadow.destroy();
  }

  /**
   * Placeholder unit art, drawn once into a texture per archetype: a robed figure
   * whose silhouette encodes role (weapon vs bow) and flying (wings), palette by
   * tier. Streamed .DEF-derived art will replace these textures under the same keys.
   */
  private generateArchetypeTexture(id: string, tier: number, role: string, flying: boolean): void {
    const W = 96;
    const H = 120;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    const clothByTier = [0x8a6d4b, 0x6b7f4e, 0x7a5aa0, 0x9a9aa2, 0xd8c98a, 0xa03a30, 0xf2e3b3];
    const cloth = clothByTier[Math.min(6, Math.max(0, tier - 1))];
    const accent = 0xffd75e;
    if (flying) {
      g.fillStyle(0xe8e2d0, 0.9);
      g.fillTriangle(48, 38, 6, 18, 10, 52);
      g.fillTriangle(48, 38, 90, 18, 86, 52);
    }
    // robe
    g.fillStyle(cloth, 1);
    g.fillTriangle(48, 34, 68, 104, 28, 104);
    // head
    g.fillStyle(0xe8c39a, 1);
    g.fillCircle(48, 26, 10);
    // sash
    g.fillStyle(accent, 1);
    g.fillRect(38, 62, 20, 5);
    // legs hint
    g.fillStyle(0x3a2f28, 1);
    g.fillRect(40, 102, 6, 12);
    g.fillRect(50, 102, 6, 12);
    if (role === "ranged") {
      g.lineStyle(4, 0x8a6d4b, 1);
      g.beginPath();
      g.arc(72, 58, 16, -Math.PI / 2.4, Math.PI / 2.4, false);
      g.strokePath();
      g.lineStyle(2, 0xf0f0f0, 1);
      g.lineBetween(80, 44, 80, 72);
    } else {
      g.lineStyle(4, 0xd8d8e0, 1);
      g.lineBetween(66, 66, 84, 44);
      g.lineStyle(3, 0xffd75e, 1);
      g.lineBetween(70, 60, 78, 52);
    }
    g.generateTexture(`unit:${id}`, W, H);
    g.destroy();
  }

  private userMovedCamera = false;

  /**
   * Free-viewport camera (field size is configuration, never assumed to fit):
   * initial framing always fits the whole field (the player must see both armies
   * before acting — audit W0 D9); afterwards the camera is free (drag pan, wheel
   * zoom-to-pointer) and oversized fields are explored by moving it, never by
   * shrinking the layout system. Resize refits only until the user takes over.
   */
  private frameField(): void {
    const size = this.geometry.fieldPixelSize();
    const cam = this.cameras.main;
    const margin = 240;
    cam.setBounds(-margin, -margin, size.width + margin * 2, size.height + margin * 2);
    const fitZoom = Math.min(this.scale.width / size.width, this.scale.height / size.height);
    cam.setZoom(Math.min(fitZoom, 1.5));
    cam.centerOn(size.width / 2, size.height / 2);
  }

  create(): void {
    // Self-register for the host stage: SceneManager.getScene() can return null
    // before boot in Phaser 4, the registry is the reliable hand-off.
    this.registry.set("legionBattlefieldScene", this);
    const pendingAssets = this.registry.get("legionAssetsByUnit") as Record<string, string> | undefined;
    if (pendingAssets && Object.keys(pendingAssets).length > 0) {
      this.attachStreamedArt(pendingAssets);
    }
    this.frameField();
    this.scale.on("resize", () => {
      if (!this.userMovedCamera) this.frameField();
    });

    // Environment sits below the shared board layers (terrain=0 is the lowest there).
    // Procedural ground first; setBackdropFromUrl swaps in the streamed battlefield
    // artwork (pack-declared) when the asset stream is available.
    this.backdropImage = this.add.image(0, 0, "legion-backdrop").setOrigin(0, 0).setDepth(-1000);
    const registryBackdrop = this.registry.get("legionBackdropUrl") as string | undefined;
    const pendingUrl = this.pendingBackdropUrl ?? registryBackdrop ?? null;
    this.pendingBackdropUrl = null;
    if (pendingUrl) void this.loadStreamedBackdrop(pendingUrl);
    this.layers = createBoardLayers(this.add);
    this.overlay = this.make.graphics({ x: 0, y: 0 }, false);
    this.layers.overlays.add(this.overlay);
    this.activeRing = this.make.graphics({ x: 0, y: 0 }, false);
    this.layers.units.add(this.activeRing);
    this.selectionRing = this.make.graphics({ x: 0, y: 0 }, false);
    this.layers.units.add(this.selectionRing);
    this.legalG = this.make.graphics({ x: 0, y: 0 }, false);
    this.layers.overlays.add(this.legalG);
    this.approachG = this.make.graphics({ x: 0, y: 0 }, false);
    this.layers.overlays.add(this.approachG);
    this.intentG = this.make.graphics({ x: 0, y: 0 }, false);
    this.layers.overlays.add(this.intentG);
    this.rangeG = this.make.graphics({ x: 0, y: 0 }, false);
    this.layers.overlays.add(this.rangeG);
    this.threatG = this.make.graphics({ x: 0, y: 0 }, false);
    this.layers.overlays.add(this.threatG);
    this.redrawLegal();
    if (this.pendingLegal) {
      const pending = this.pendingLegal;
      this.pendingLegal = null;
      this.showLegal(pending.moves, pending.targetCells, pending.activeHead);
    }
    if (this.pendingSync) {
      const pending = this.pendingSync;
      this.pendingSync = null;
      this.syncActors(pending.actors, pending.selectedKey);
    }

    this.input.on("pointermove", (p: Phaser.Input.Pointer) => this.onPointerMove(p));
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      const cam = this.cameras.main;
      this.dragStart = { x: p.x, y: p.y, scrollX: cam.scrollX, scrollY: cam.scrollY };
      this.dragMoved = false;
    });
    this.input.on("pointerup", (p: Phaser.Input.Pointer) => this.onPointerUp(p));
    this.input.on("wheel", (p: Phaser.Input.Pointer, _objs: unknown, _dx: number, dy: number) => {
      const cam = this.cameras.main;
      this.userMovedCamera = true;
      const before = cam.getWorldPoint(p.x, p.y);
      const next = Phaser.Math.Clamp(cam.zoom * (dy < 0 ? 1.1 : 0.9), 0.25, 3);
      cam.setZoom(next);
      // Keep the world point under the cursor stationary (zoom toward pointer).
      cam.scrollX = before.x - p.x / next;
      cam.scrollY = before.y - p.y / next;
    });
    this.redrawOverlay();
  }

  /**
   * Attach streamed art (asset-stream service, source `vcmi`): for every unit whose
   * pack-declared creature resolved to a live animation, play its HOLDING clip
   * (group 2) through the shared ClipStage. Unavailable stream (VCMI not running)
   * leaves the generated placeholder texture in place — art is additive, never a
   * gate on the battle.
   */
  attachStreamedArt(assetsByUnit: Record<string, string>): void {
    for (const [unitId, assetId] of Object.entries(assetsByUnit)) {
      this.assetByUnit.set(unitId, assetId);
    }
    for (const [key, unitId] of this.spriteUnitByKey) {
      const sprite = this.unitSprites.get(key);
      if (sprite) this.tryAttachStreamedArt(sprite, unitId);
    }
  }

  /** Alpha bounding box of a streamed frame, cached per clip: the painted figure's
   * size and ground-line origin inside its (mostly transparent) canvas. */
  private frameBBox(frameKey: string): { w: number; h: number; originX: number; originY: number } | null {
    if (this.frameBBoxCache.has(frameKey)) return this.frameBBoxCache.get(frameKey) ?? null;
    let result: { w: number; h: number; originX: number; originY: number } | null = null;
    try {
      const tex = this.textures.get(frameKey);
      const img = tex?.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
      if (img && "width" in img && "height" in img && img.width > 0 && img.height > 0) {
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          const data = ctx.getImageData(0, 0, c.width, c.height).data;
          let minX = c.width, minY = c.height, maxX = -1, maxY = -1;
          for (let y = 0; y < c.height; y++) {
            for (let x = 0; x < c.width; x++) {
              if (data[(y * c.width + x) * 4 + 3] > 8) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
          if (maxX >= 0) {
            result = {
              w: maxX - minX + 1,
              h: maxY - minY + 1,
              originX: (minX + (maxX - minX) / 2) / c.width,
              originY: (maxY + 1) / c.height,
            };
          }
        }
      }
    } catch {
      result = null;
    }
    this.frameBBoxCache.set(frameKey, result);
    return result;
  }

  private tryAttachStreamedArt(sprite: Phaser.GameObjects.Sprite, unitId: string): void {
    const assetId = this.assetByUnit.get(unitId);
    if (!assetId) return;
    this.clips ??= new ClipStage(this as unknown as ClipScene);
    const request = { source: "vcmi", assetId, group: 2, loop: true };
    void this.clips
      .play(sprite as never, request)
      .then(() => {
        const frameKey = `${clipKey(request)}:0`;
        const bbox = this.frameBBox(frameKey);
        if (bbox && bbox.h > 0 && bbox.h < 390) {
          // Anchor at the painted figure's ground line and scale the figure itself
          // (not the transparent canvas around it) to a readable hex height.
          sprite.setOrigin(bbox.originX, bbox.originY);
          const s = 105 / bbox.h;
          sprite.setScale(s, s);
          const actorKey = [...this.spriteUnitByKey.entries()].find(([, u]) => u === unitId)?.[0];
          if (actorKey) this.shadowByKey.get(actorKey)?.setPosition(0, 4).setAlpha(0.55);
        } else {
          // Exported frames may carry an opaque canvas (bbox = whole frame): fall
          // back to native scale with the origin at the figure's ground band.
          sprite.setOrigin(0.5, 0.55);
          sprite.setScale(1, 1);
          const actorKey = [...this.spriteUnitByKey.entries()].find(([, u]) => u === unitId)?.[0];
          if (actorKey) this.shadowByKey.get(actorKey)?.setPosition(0, 4).setAlpha(0.55);
        }
      })
      .catch((err: unknown) => {
        // Stream unavailable or clip missing: placeholder art stays. No board rule
        // depends on art, so this never throws into the loop — but the reason is
        // logged, because a silent fallback once hid a wiring bug for a full round.
        console.warn(`[legion] streamed art unavailable for ${unitId} (${assetId}):`, err);
      });
  }

  /**
   * Swap the procedural backdrop for streamed battlefield artwork (raw BMP from
   * the asset stream, decoded by the browser). Failure keeps the procedural
   * ground — the battlefield must never be blank because art is unavailable.
   */
  async setBackdropFromUrl(url: string): Promise<void> {
    if (!this.backdropImage) {
      // Scene not created yet: apply at the end of create().
      this.pendingBackdropUrl = url;
      return;
    }
    await this.loadStreamedBackdrop(url);
  }

  private async loadStreamedBackdrop(url: string): Promise<void> {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`backdrop ${res.status}`);
      // BMP backgrounds: neither createImageBitmap nor <img> decoding is reliable
      // for BMP across engines (both observed failing) — decode the uncompressed
      // 24/32-bit BMP directly; streamed battlefield art is exactly that format.
      const bytes = new Uint8Array(await res.arrayBuffer());
      // Streamed backgrounds arrive as PNG (export path) or raw BMP bytes (raw
      // path) depending on pack config — decode by magic, BMP manually (browser
      // BMP decoding is unreliable), PNG via <img>.
      const canvas =
        bytes[0] === 0x89 && bytes[1] === 0x50
          ? await decodeViaImage(bytes)
          : decodeBmp(bytes);
      if (this.textures.exists("legion-backdrop-streamed")) this.textures.remove("legion-backdrop-streamed");
      this.textures.addCanvas("legion-backdrop-streamed", canvas);
      this.backdropImage?.setTexture("legion-backdrop-streamed");
      // Streamed art is authored at field pixel size (800×556); scale it to the
      // configured field so it covers the whole battlefield at any hex size.
      const field = this.geometry.fieldPixelSize();
      this.backdropImage
        ?.setDisplaySize(Math.ceil(field.width), Math.ceil(field.height))
        .setPosition(0, 0);
    } catch (err) {
      console.warn("[legion] streamed backdrop unavailable, keeping procedural ground:", err);
    }
  }

  setGridMode(mode: GridMode): void {
    this.gridMode = mode;
    this.redrawOverlay();
    this.redrawLegal();
  }

  /**
   * Tactical layer (Group B v1): server-provided legal destinations and targets,
   * in server playable coords (the scene maps them into field coords). Movement
   * fill shows in tactical mode; target outlines show in interactive+tactical.
   * Hover path preview runs over the server's reachable set (visual only —
   * destination legality already came from the server).
   */
  showLegal(
    movesServer: { x: number; y: number }[],
    targetCellsServer: { x: number; y: number }[][],
    activeHeadServer: { x: number; y: number } | null,
  ): void {
    if (!this.geometry) {
      this.pendingLegal = { moves: movesServer, targetCells: targetCellsServer, activeHead: activeHeadServer };
      return;
    }
    this.legalMovesField = movesServer.map((c) => this.geometry.fromPlayable(c));
    this.legalMoveSet = new Set(this.legalMovesField.map((c) => `${c.x},${c.y}`));
    this.legalTargetCells = targetCellsServer.map((cells) => cells.map((c) => this.geometry.fromPlayable(c)));
    this.activeHeadField = activeHeadServer ? this.geometry.fromPlayable(activeHeadServer) : null;
    this.redrawLegal();
  }

  private redrawLegal(): void {
    if (!this.legalG) return;
    const g = this.legalG;
    g.clear();
    if (this.gridMode === "hidden") return;
    if (this.gridMode === "tactical") {
      for (const c of this.legalMovesField) {
        const pts = this.geometry.polygon(c).map((pt) => new Phaser.Math.Vector2(pt.x, pt.y));
        g.fillStyle(VISUAL_TOKENS.overlayLegal, 0.32);
        g.fillPoints(pts, true);
      }
    }
    for (const cells of this.legalTargetCells) {
      for (const c of cells) {
        const pts = this.geometry.polygon(c).map((pt) => new Phaser.Math.Vector2(pt.x, pt.y));
        g.lineStyle(2, VISUAL_TOKENS.overlayLegalTarget, 0.95);
        g.strokePoints(pts, true);
      }
    }
    // Path preview: BFS over the server's reachable heads to the hovered hex.
    if (this.hovered && this.activeHeadField && this.legalMoveSet.has(`${this.hovered.x},${this.hovered.y}`)) {
      const path = this.pathThroughLegalHeads(this.activeHeadField, this.hovered);
      if (path.length > 1) {
        g.lineStyle(3, VISUAL_TOKENS.overlayPath, 0.9);
        g.beginPath();
        const first = this.geometry.hexToPixel(path[0]!);
        g.moveTo(first.x, first.y);
        for (const step of path.slice(1)) {
          const p = this.geometry.hexToPixel(step);
          g.lineTo(p.x, p.y);
        }
        g.strokePath();
        const last = this.geometry.hexToPixel(path[path.length - 1]!);
        g.fillStyle(VISUAL_TOKENS.overlayPath, 1);
        g.fillCircle(last.x, last.y, 5);
      }
    }
  }

  private pathThroughLegalHeads(from: HexCoord, to: HexCoord): HexCoord[] {
    const keyOf = (c: HexCoord) => `${c.x},${c.y}`;
    const prev = new Map<string, HexCoord>();
    const seen = new Set<string>([keyOf(from)]);
    const queue: HexCoord[] = [from];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.x === to.x && cur.y === to.y) break;
      for (const n of this.geometry.neighbors(cur)) {
        const k = keyOf(n);
        if (seen.has(k) || !this.legalMoveSet.has(k)) continue;
        seen.add(k);
        prev.set(k, cur);
        queue.push(n);
      }
    }
    if (!seen.has(keyOf(to))) return [];
    const path: HexCoord[] = [];
    for (let cur: HexCoord | undefined = to; cur; cur = prev.get(keyOf(cur))) {
      path.unshift(cur);
      if (cur.x === from.x && cur.y === from.y) break;
    }
    return path;
  }

  setSelected(hex: HexCoord | null): void {
    this.selected = hex;
    this.redrawOverlay();
  }

  /** Keyboard cursor (playable coords from the host; converted to field here). */
  setPlayableSelected(hex: { x: number; y: number } | null): void {
    this.selected = hex ? this.geometry.fromPlayable(hex) : null;
    this.redrawOverlay();
  }

  /** Intent-locked hex (playable coords): closed hexagon pulse outline (states spec §4). */
  setIntentPlayable(hex: { x: number; y: number } | null): void {
    if (!this.intentG) return;
    const g = this.intentG;
    g.clear();
    this.tweens.killTweensOf(g);
    if (!hex) return;
    const field = this.geometry.fromPlayable(hex);
    const c = this.geometry.hexToPixel(field);
    const pts = this.geometry.polygon(field).map((pt) => {
      const dx = pt.x - c.x;
      const dy = pt.y - c.y;
      return new Phaser.Math.Vector2(c.x + dx * 1.12, c.y + dy * 1.12);
    });
    g.lineStyle(3, VISUAL_TOKENS.stateIntent, 1);
    g.strokePoints(pts, true);
    g.setAlpha(1);
    // Reduced motion: hold steady at full alpha instead of a 1ms strobe (gate M3).
    if (motionDuration(520) > 0) {
      this.tweens.add({
        targets: g,
        alpha: 0.55,
        duration: motionDuration(520),
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }

  /** Approach-landing preview (playable coords): dashed hexagon (distinct from intent). */
  setApproachPlayable(hex: { x: number; y: number } | null): void {
    if (!this.approachG) return;
    const g = this.approachG;
    g.clear();
    if (!hex) return;
    const field = this.geometry.fromPlayable(hex);
    const c = this.geometry.hexToPixel(field);
    const pts = this.geometry.polygon(field).map((pt) => {
      const dx = pt.x - c.x;
      const dy = pt.y - c.y;
      return new Phaser.Math.Vector2(c.x + dx * 1.08, c.y + dy * 1.08);
    });
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      g.lineStyle(2, VISUAL_TOKENS.overlayPath, 0.9);
      g.lineBetween(a.x, a.y, a.x + (b.x - a.x) * 0.55, a.y + (b.y - a.y) * 0.55);
    }
  }

  /**
   * DEC-7 range bands around the active shooter while ranged attack is armed:
   * solid ring at normal range, dashed ring at max, centred on the firing hex.
   * Hex-distance rings are drawn as polygon outlines through ring hex centres —
   * a legible band, not a circle the hex grid would contradict.
   */
  setRangeBandsPlayable(
    centre: { x: number; y: number } | null,
    normal: number,
    max: number,
    beyondCells: { x: number; y: number }[] = [],
  ): void {
    if (!this.rangeG) return;
    const g = this.rangeG;
    g.clear();
    if (!centre) return;
    const ring = (radius: number, colour: number, dashed: boolean) => {
      const field = this.geometry.fromPlayable(centre);
      const c = this.geometry.hexToPixel(field);
      const pts: Phaser.Math.Vector2[] = [];
      const steps = Math.max(12, radius * 6);
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        // Hex-shaped ring: radius modulated by angle toward flat-top hex corners.
        const sector = ((a + Math.PI / 6) % (Math.PI / 3)) - Math.PI / 6;
        const rr = (radius * 58) / Math.max(0.45, Math.cos(sector));
        pts.push(new Phaser.Math.Vector2(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr));
      }
      if (dashed) {
        g.lineStyle(3, colour, 0.9);
        for (let i = 0; i < pts.length - 1; i += 2) {
          g.lineBetween(pts[i]!.x, pts[i]!.y, pts[i + 1]!.x, pts[i + 1]!.y);
        }
      } else {
        g.lineStyle(3, colour, 1);
        g.beginPath();
        g.moveTo(pts[0]!.x, pts[0]!.y);
        for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
        g.strokePath();
      }
    };
    ring(normal, VISUAL_TOKENS.rangeNormal, false);
    if (max > normal) ring(max, VISUAL_TOKENS.rangePenalty, true);
    // Penalty band as territory (W8/G3 redesign v2): hexes between normal and
    // max range get an amber wash. Blind rounds 1-2 showed a bare ring line
    // reads as an impassable boundary and a » marker reads as movement/danger;
    // a target sitting INSIDE a washed band reads as "beyond normal, still in
    // the extended zone" without any symbol to misread.
    void beyondCells;
    if (max > normal) {
      const toAxial = (x: number, y: number) => ({ q: x - Math.floor(y / 2), r: y });
      const cAxial = toAxial(centre.x, centre.y);
      for (let y = 0; y <= 10; y++) {
        for (let x = 0; x <= 14; x++) {
          const a = toAxial(x, y);
          const dq = a.q - cAxial.q;
          const dr = a.r - cAxial.r;
          const dist = (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
          if (dist <= normal || dist > max) continue;
          const field = this.geometry.fromPlayable({ x, y });
          const pts = this.geometry
            .polygon(field)
            .map((pt) => new Phaser.Math.Vector2(pt.x, pt.y));
          g.fillStyle(VISUAL_TOKENS.rangePenalty, 0.34);
          g.fillPoints(pts, true);
          g.lineStyle(2, VISUAL_TOKENS.rangePenalty, 0.6);
          g.strokePoints(pts, true);
        }
      }
    }
  }

  /** Threat shade (VCMI hover lesson): tinted footprint of the hovered enemy
   * with claw-tick border marks; cleared with null. Playable coords in. */
  setThreatPlayable(cells: { x: number; y: number }[] | null): void {
    if (!this.threatG) return;
    const g = this.threatG;
    g.clear();
    if (!cells || cells.length === 0) return;
    for (const cell of cells) {
      const field = this.geometry.fromPlayable(cell);
      const pts = this.geometry.polygon(field).map((pt) => new Phaser.Math.Vector2(pt.x, pt.y));
      g.fillStyle(VISUAL_TOKENS.overlayThreat, 0.22);
      g.fillPoints(pts, true);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        g.lineStyle(2, VISUAL_TOKENS.overlayThreat, 0.9);
        g.lineBetween(mx - 3, my - 3, mx + 3, my + 3);
      }
    }
  }

  /** World hex (playable coords) → screen px relative to the canvas parent.
   * Used to anchor the DOM forecast card when intent was locked from the
   * keyboard (no pointer position exists to pin to). */
  hexToScreen(hex: { x: number; y: number }): { x: number; y: number } | null {
    // Called from React render (keyboard-hover anchor): init may not have run.
    if (!this.geometry) return null;
    const field = this.geometry.fromPlayable(hex);
    const world = this.geometry.hexToPixel(field);
    const cam = this.cameras.main;
    const origin = cam.worldView;
    const view = {
      x: (world.x - origin.x) * cam.zoom,
      y: (world.y - origin.y) * cam.zoom,
    };
    if (!Number.isFinite(view.x) || !Number.isFinite(view.y)) return null;
    return view;
  }

  /** Playback along the server's movement path (T4.2): walk the container through
   * each head centre in order instead of one straight tween to the landing hex.
   * Teleport deliveries (distance 0) snap. Reduced motion snaps via the gate. */
  playMovementPath(
    actorKey: string,
    pathHeadsPlayable: { x: number; y: number }[],
    delivery: string,
  ): void {
    const container = this.unitContainers.get(actorKey);
    if (!container || pathHeadsPlayable.length < 2) return;
    this.tweens.killTweensOf(container);
    const points = pathHeadsPlayable.map((h) => {
      const field = this.geometry.fromPlayable(h);
      return this.geometry.hexToPixel(field);
    });
    const teleport = delivery === "teleport";
    const total = motionDuration(
      teleport ? 1 : Math.max(180, pathHeadsPlayable.length * 130),
    );
    const per = Math.max(1, total / Math.max(1, points.length - 1));
    const sprite = this.unitSprites.get(actorKey);
    const unitId = this.spriteUnitByKey.get(actorKey);
    if (teleport || total <= 0) {
      // Snap straight to the landing point; syncActors sees prevPositions already
      // at the destination and does not re-tween.
      const last = points[points.length - 1]!;
      container.setPosition(last.x, last.y);
      this.pathOwned.delete(actorKey);
      return;
    }
    this.pathOwned.add(actorKey);
    if (sprite && unitId) this.playGroup(sprite, unitId, 0, true);
    // Sequential legs via chained onComplete (Phaser 4 has no tweens.timeline
    // in this typings surface): each leg starts only after the previous lands.
    let leg = 1;
    const stepLeg = () => {
      if (leg >= points.length) {
        this.pathOwned.delete(actorKey);
        if (sprite && unitId) this.playGroup(sprite, unitId, 2, true);
        return;
      }
      const target = points[leg]!;
      leg += 1;
      this.tweens.add({
        targets: container,
        x: target.x,
        y: target.y,
        duration: per,
        ease: "Linear",
        onComplete: stepLeg,
      });
    };
    stepLeg();
  }

  /** True when the stack's container centre lies outside the current view. */
  isActorOffScreen(actorKey: string): boolean {
    const c = this.unitContainers.get(actorKey);
    if (!c) return false;
    const view = this.cameras.main.worldView;
    return c.x < view.x || c.y < view.y || c.x > view.x + view.width || c.y > view.y + view.height;
  }

  /** Centre the camera on one stack (double-click chip / `C` key affordances).
   * Pan duration routes through the motion gate (reduced motion snaps). */
  centerOnActor(key: string): void {
    const c = this.unitContainers.get(key);
    if (!c) return;
    this.userMovedCamera = true;
    const dur = motionDuration(420);
    if (dur <= 0) {
      this.cameras.main.centerOn(c.x, c.y);
    } else {
      this.cameras.main.pan(c.x, c.y, dur, "Quad.easeOut");
    }
  }

  /**
   * Sync stack sprites from a session snapshot (placeholder rendering milestone):
   * create/move/fade unit containers in the units layer, count badge per stack,
   * gold ring on the selected stack. Positions snap for now — tweened playback
   * between snapshots lands with the streamed-asset animation work.
   */
  syncActors(actors: BattlefieldActorSync[], selectedKey: string | null, activeKey: string | null = null): void {
    if (!this.layers) {
      // Scene not created yet (host synced right after Game construction): keep the
      // latest snapshot and apply it at the end of create().
      this.pendingSync = { actors, selectedKey };
      return;
    }
    const seen = new Set<string>();
    const hitTargets: { key: string; amount: number }[] = [];
    for (const a of actors) {
      seen.add(a.key);
      const fieldCells = a.footprint.map((c) => this.geometry.fromPlayable(c));
      if (fieldCells.length === 0) continue;
      const centers = fieldCells.map((c) => this.geometry.hexToPixel(c));
      const cx = centers.reduce((s, p) => s + p.x, 0) / centers.length;
      const cy = centers.reduce((s, p) => s + p.y, 0) / centers.length;
      let container = this.unitContainers.get(a.key);
      if (!container) {
        container = this.add.container(cx, cy);
        const shadow = this.add.image(0, 30, "unit-shadow").setAlpha(0.55);
        const texKey = this.textures.exists(`unit:${a.unitId}`) ? `unit:${a.unitId}` : "unit:unit-default";
        const sprite = this.add.sprite(0, 0, texKey).setOrigin(0.5, 0.85);
        sprite.setScale(a.tier >= 6 ? 1.3 : 1.05);
        if (a.side === "wave") sprite.setFlipX(true);
        const badge = this.add
          .text(24, 18, String(a.unitsRemaining), {
            fontFamily: "monospace",
            fontSize: "11px",
            fontStyle: "bold",
            color: "#ffffff",
            backgroundColor: "rgba(0,0,0,0.55)",
            padding: { x: 3, y: 1 },
          })
          .setOrigin(0.5);
        const hpBar = this.make.graphics({ x: 0, y: 0 }, false);
        container.add([shadow, sprite, hpBar, badge]);
        this.hpBars.set(a.key, hpBar);
        this.shadowByKey.set(a.key, shadow);
        this.layers.units.add(container);
        this.unitContainers.set(a.key, container);
        this.unitBadges.set(a.key, badge);
        this.unitSprites.set(a.key, sprite);
        this.spriteUnitByKey.set(a.key, a.unitId);
        this.tryAttachStreamedArt(sprite, a.unitId);
      }
      const prevPos = this.prevPositions.get(a.key);
      const movedDist = prevPos ? Math.hypot(cx - prevPos.x, cy - prevPos.y) : 0;
      if (this.pathOwned.has(a.key)) {
        // B1: the server-path playback owns this container right now. Do not kill
        // its leg tweens, snap it, or straight-tween it — data (badges/HP/death)
        // still syncs below; the legs land it on (cx, cy) by construction.
      } else if (prevPos && movedDist > 4 && motionDuration(1) > 0) {
        // Fallback playback (no server path, e.g. auto-policy steps): walk straight.
        this.tweens.killTweensOf(container);
        const sprite0 = this.unitSprites.get(a.key);
        if (sprite0) this.playGroup(sprite0, a.unitId, 0, true);
        this.tweens.add({
          targets: container,
          x: cx,
          y: cy,
          duration: motionDuration(Math.max(180, (movedDist / 340) * 1000)),
          ease: "Linear",
          onComplete: () => {
            const sprite1 = this.unitSprites.get(a.key);
            if (sprite1) this.playGroup(sprite1, a.unitId, 2, true);
          },
        });
      } else {
        container.setPosition(cx, cy);
      }
      // Why not setDepth(cy): Phaser sorts by absolute depth across the display
      // list, so a world-y depth here (hundreds) can fall *below* objects added
      // later at depth 0 — the streamed backdrop (depth -1000, added first, reset
      // by setTexture is fine) — and, once layers exist, relative order inside the
      // units layer is what matters. Keep children near 0; the layer decides.
      container.setDepth(0);
      const prevHp = this.prevHp.get(a.key);
      if (prevHp !== undefined && a.hpRemaining < prevHp) hitTargets.push({ key: a.key, amount: prevHp - a.hpRemaining });
      const prevSurvived = this.prevSurvived.get(a.key);
      if (prevSurvived && !a.survived) {
        const sprite2 = this.unitSprites.get(a.key);
        if (sprite2) this.playGroup(sprite2, a.unitId, 5, false);
        // Persistent corpse marker on the units layer at the death hex (T4.2):
        // a dark fallen glyph that stays after the sprite fades.
        const corpse = this.add.graphics();
        corpse.setDepth(0);
        corpse.lineStyle(3, 0x2a2320, 0.85);
        corpse.lineBetween(cx - 16, cy + 10, cx + 16, cy + 10);
        corpse.lineBetween(cx - 8, cy + 10, cx - 2, cy - 4);
        corpse.lineBetween(cx + 10, cy + 10, cx + 16, cy);
        corpse.fillStyle(0x1c1815, 0.55);
        corpse.fillEllipse(cx, cy + 12, 44, 12);
        this.layers.units.add(corpse);
        this.corpseGhosts.push(corpse);
      }
      const sprite = this.unitSprites.get(a.key);
      if (sprite) {
        sprite.setTint(a.survived ? 0xffffff : 0x777777);
        sprite.setAlpha(a.survived ? 1 : 0.45);
      }
      this.unitBadges.get(a.key)?.setText(String(a.unitsRemaining));
      this.prevPositions.set(a.key, { x: cx, y: cy });
      this.prevHp.set(a.key, a.hpRemaining);
      this.prevSurvived.set(a.key, a.survived);
      const hpBar = this.hpBars.get(a.key);
      if (hpBar) {
        const frac = a.maxHp > 0 ? Math.max(0, Math.min(1, a.hpRemaining / a.maxHp)) : 0;
        hpBar.clear();
        hpBar.fillStyle(0x1a1a1a, 0.8);
        hpBar.fillRect(-18, -112, 36, 5);
        hpBar.fillStyle(
          a.side === "squad" ? VISUAL_TOKENS.hpAlly : VISUAL_TOKENS.hpEnemy,
          1,
        );
        hpBar.fillRect(-17, -111, 34 * frac, 3);
      }
    }
    for (const [key, container] of this.unitContainers) {
      if (!seen.has(key)) {
        container.destroy();
        this.unitContainers.delete(key);
        this.unitBadges.delete(key);
        this.unitSprites.delete(key);
        this.spriteUnitByKey.delete(key);
        this.shadowByKey.delete(key);
        this.hpBars.delete(key);
      }
    }
    // Shape-coded markers (states spec §1/§4.5): active = dashed gold ring,
    // inspected = parchment corner brackets. Never colour alone, never concentric.
    if (this.selectionRing) {
      const g = this.selectionRing;
      g.clear();
      const inspected = selectedKey ? this.unitContainers.get(selectedKey) : undefined;
      if (inspected) {
        const cx = inspected.x;
        const cy = inspected.y;
        const half = 36;
        const arm = 13;
        g.lineStyle(3, VISUAL_TOKENS.stateInspect, 0.95);
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          g.lineBetween(cx + sx * half, cy + sy * half, cx + sx * (half - arm), cy + sy * half);
          g.lineBetween(cx + sx * half, cy + sy * half, cx + sx * half, cy + sy * (half - arm));
        }
      }
    }
    if (this.activeRing) {
      const g = this.activeRing;
      g.clear();
      const active = activeKey ? this.unitContainers.get(activeKey) : undefined;
      if (active) {
        g.lineStyle(3, VISUAL_TOKENS.stateActive, 1);
        for (let i = 0; i < 8; i++) {
          const start = (i * Math.PI) / 4 + 0.12;
          g.beginPath();
          g.arc(active.x, active.y, 36, start, start + Math.PI / 4 - 0.24, false);
          g.strokePath();
        }
      }
    }

    // Hit playback: the previous active stack lunges at the first wounded stack;
    // every wounded stack flashes HITTED with a floating amount.
    if (hitTargets.length > 0) {
      const first = hitTargets[0]!;
      const targetContainer = this.unitContainers.get(first.key);
      const attackerContainer = this.prevActiveKey ? this.unitContainers.get(this.prevActiveKey) : undefined;
      const attackerActor = this.prevActiveKey ? actors.find((x) => x.key === this.prevActiveKey) : undefined;
      if (attackerContainer && targetContainer && attackerActor) {
        const dx = targetContainer.x - attackerContainer.x;
        const dy = targetContainer.y - attackerContainer.y;
        const len = Math.hypot(dx, dy) || 1;
        const atkSprite = this.unitSprites.get(attackerActor.key);
        if (atkSprite) {
          this.playGroup(atkSprite, attackerActor.unitId, attackerActor.role === "ranged" ? 15 : 12, false);
        }
        // Proportional juice (T4.2): hit-stop + shake scale with the HP share lost.
        const share = Math.min(1, first.amount / Math.max(1, attackerActor.maxHp ?? first.amount));
        const shake = motionShake(share);
        const stopMs = motionDuration(Math.round(40 + share * 110));
        if (stopMs > 0) {
          this.tweens.pauseAll();
          this.time.delayedCall(stopMs, () => this.tweens.resumeAll());
        }
        if (shake > 0) {
          this.cameras.main.shake(motionDuration(180), 0.004 * shake);
        }
        if (attackerActor.role === "ranged") {
          // Projectile arc from shooter to target (ranged never bundles movement).
          const proj = this.add.graphics().setDepth(5000);
          const sx = attackerContainer.x;
          const sy = attackerContainer.y - 40;
          const tx = targetContainer.x;
          const ty = targetContainer.y - 40;
          const midX = (sx + tx) / 2;
          const midY = Math.min(sy, ty) - 60;
          proj.fillStyle(VISUAL_TOKENS.stateActive, 1);
          proj.fillCircle(sx, sy, 4);
          const flight = { t: 0 };
          this.tweens.add({
            targets: flight,
            t: 1,
            duration: motionDuration(420),
            ease: "Quad.easeIn",
            onUpdate: () => {
              proj.clear();
              const t = flight.t;
              const px = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * midX + t * t * tx;
              const py = (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * midY + t * t * ty;
              proj.fillStyle(VISUAL_TOKENS.stateActive, 1);
              proj.fillCircle(px, py, 4);
            },
            onComplete: () => proj.destroy(),
          });
        } else if (motionDuration(160) > 0) {
          this.tweens.add({
            targets: attackerContainer,
            x: attackerContainer.x + (dx / len) * 26,
            y: attackerContainer.y + (dy / len) * 14,
            duration: motionDuration(160),
            yoyo: true,
            ease: "Quad.easeOut",
          });
        }
      }
      for (const hit of hitTargets) {
        const c = this.unitContainers.get(hit.key);
        const sprite = this.unitSprites.get(hit.key);
        const actor = actors.find((x) => x.key === hit.key);
        if (!c || !sprite || !actor) continue;
        this.playGroup(sprite, actor.unitId, 3, false);
        sprite.setTint(0xff6b6b);
        this.time.delayedCall(motionDuration(200), () => {
          if (sprite.active) sprite.setTint(actor.survived ? 0xffffff : 0x777777);
        });
        const floater = this.add
          .text(c.x, c.y - 90, `-${hit.amount}`, {
            fontFamily: "monospace",
            fontSize: "20px",
            fontStyle: "bold",
            color: "#ffd75e",
            stroke: "#000000",
            strokeThickness: 4,
          })
          .setOrigin(0.5)
          .setDepth(c.y + 500);
        this.tweens.add({
          targets: floater,
          y: floater.y - 42,
          alpha: 0,
          duration: motionDuration(900),
          ease: "Quad.easeOut",
          onComplete: () => floater.destroy(),
        });
      }
    }
    this.prevActiveKey = activeKey;
  }

  /** Play one streamed group on a stack sprite; one-shots return to HOLDING (2). */
  private playGroup(sprite: Phaser.GameObjects.Sprite, unitId: string, group: number, loop: boolean): void {
    const assetId = this.assetByUnit.get(unitId);
    if (!assetId) return;
    this.clips ??= new ClipStage(this as unknown as ClipScene);
    const request = { source: "vcmi", assetId, group, loop };
    void this.clips
      .play(sprite as never, request)
      .then(() => {
        if (!loop) {
          sprite.once("animationcomplete", () => {
            if (this.assetByUnit.get(unitId) === assetId) {
              void this.clips?.play(sprite as never, { source: "vcmi", assetId, group: 2, loop: true }).catch(() => {});
            }
          });
        }
      })
      .catch(() => {});
  }

  private worldPoint(p: Phaser.Input.Pointer): { x: number; y: number } {
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    return { x: w.x, y: w.y };
  }

  private onPointerMove(p: Phaser.Input.Pointer): void {
    const cam = this.cameras.main;
    if (this.dragStart && p.isDown) {
      const dx = p.x - this.dragStart.x;
      const dy = p.y - this.dragStart.y;
      if (Math.hypot(dx, dy) > 6) {
        this.dragMoved = true;
        this.userMovedCamera = true;
        cam.scrollX = this.dragStart.scrollX - dx / cam.zoom;
        cam.scrollY = this.dragStart.scrollY - dy / cam.zoom;
      }
      return;
    }
    const w = this.worldPoint(p);
    const hex = this.geometry.getHexAtPointer(w.x, w.y);
    const changed =
      (hex === null) !== (this.hovered === null) ||
      (hex !== null && this.hovered !== null && (hex.x !== this.hovered.x || hex.y !== this.hovered.y));
    this.hovered = hex;
    if (changed) {
      this.redrawOverlay();
      this.redrawLegal();
      this.events.emit("hex-hover", hex);
      const onHovered = this.registry.get("onHexHovered") as
        | ((h: { x: number; y: number } | null) => void)
        | undefined;
      onHovered?.(hex ? this.geometry.toPlayable(hex) : null);
    }
  }

  private onPointerUp(p: Phaser.Input.Pointer): void {
    const wasDrag = this.dragMoved;
    this.dragStart = null;
    this.dragMoved = false;
    if (wasDrag) return;
    const w = this.worldPoint(p);
    const hex = this.geometry.getHexAtPointer(w.x, w.y);
    this.selected = hex;
    this.redrawOverlay();
    this.events.emit("hex-selected", hex);
    // Registry callback is the host-facing seam (scene events alone proved
    // unreliable to subscribe to before boot in this Phaser version's lifecycle).
    // Hosts receive playable (server) coords, matching legal/snapshot payloads.
    const onSelected = this.registry.get("onHexSelected") as
      | ((h: { x: number; y: number } | null) => void)
      | undefined;
    onSelected?.(hex ? this.geometry.toPlayable(hex) : null);
  }

  private redrawOverlay(): void {
    if (!this.overlay) return;
    const g = this.overlay;
    g.clear();
    const geo = this.geometry;
    if (this.gridMode === "tactical") {
      for (const h of geo.allHexes()) {
        const pts = geo.polygon(h).map((pt) => new Phaser.Math.Vector2(pt.x, pt.y));
        if (h.isAccessible) {
          g.lineStyle(1, 0xffffff, 0.22);
          g.strokePoints(pts, true);
        } else {
          g.lineStyle(1, 0xffb84d, 0.35);
          g.strokePoints(pts, true);
        }
      }
    }
    if (this.hovered && geo.isValid(this.hovered)) {
      const pts = geo.polygon(this.hovered).map((pt) => new Phaser.Math.Vector2(pt.x, pt.y));
      g.lineStyle(2, 0xffffff, 0.9);
      g.strokePoints(pts, true);
    }
    if (this.selected && geo.isValid(this.selected)) {
      const pts = geo.polygon(this.selected).map((pt) => new Phaser.Math.Vector2(pt.x, pt.y));
      g.lineStyle(3, 0xffd75e, 1);
      g.fillStyle(0xffd75e, 0.18);
      g.fillPoints(pts, true);
      g.strokePoints(pts, true);
    }
  }
}
