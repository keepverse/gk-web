import Phaser from "phaser";
import { createBoardLayers, type BoardLayers } from "@/game/board/BoardLayers";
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
}

export const BATTLEFIELD_SCENE_KEY = "legion-battlefield";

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
  }

  preload(): void {
    const size = this.geometry.fieldPixelSize();
    const canvas = makeBackdropCanvas(Math.ceil(size.width), Math.ceil(size.height));
    this.textures.addCanvas("legion-backdrop", canvas);
  }

  private userMovedCamera = false;

  /**
   * Free-viewport camera (field size is configuration, never assumed to fit):
   * initial framing zooms to fit only when the whole field is smaller than the
   * viewport; a larger field starts at native 1:1 pixels centered — the player
   * pans/zooms from there. Resize refits only until the user takes the camera over.
   */
  private frameField(): void {
    const size = this.geometry.fieldPixelSize();
    const cam = this.cameras.main;
    const margin = 240;
    cam.setBounds(-margin, -margin, size.width + margin * 2, size.height + margin * 2);
    const fitZoom = Math.min(this.scale.width / size.width, this.scale.height / size.height);
    cam.setZoom(fitZoom >= 1 ? Math.min(fitZoom, 1.5) : 1);
    cam.centerOn(size.width / 2, size.height / 2);
  }

  create(): void {
    this.frameField();
    this.scale.on("resize", () => {
      if (!this.userMovedCamera) this.frameField();
    });

    // Environment sits below the shared board layers (terrain=0 is the lowest there).
    this.add.image(0, 0, "legion-backdrop").setOrigin(0, 0).setDepth(-1000);
    this.layers = createBoardLayers(this.add);
    this.overlay = this.make.graphics({ x: 0, y: 0 }, false);
    this.layers.overlays.add(this.overlay);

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

  setGridMode(mode: GridMode): void {
    this.gridMode = mode;
    this.redrawOverlay();
  }

  setSelected(hex: HexCoord | null): void {
    this.selected = hex;
    this.redrawOverlay();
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
      this.events.emit("hex-hover", hex);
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
    const onSelected = this.registry.get("onHexSelected") as
      | ((h: HexCoord | null) => void)
      | undefined;
    onSelected?.(hex);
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
