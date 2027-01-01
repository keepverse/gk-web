import Phaser from "phaser";
import type { Cell, LocationSpot, LocationView, SessionSnapshot } from "../../src/index.ts"; // type-only, erased at runtime
import {
  fallbackColor,
  resolveActorFrame,
  resolveTileFrame,
  type FrameRect,
  type PackProfile,
} from "../assets/profile.ts";

export interface SceneOptions {
  profile: PackProfile | null;
  atlasUrl: string | null;
  onPickCell: (cell: Cell) => void;
  onReady?: () => void;
}

const ROLE_ORDER: Record<string, number> = { ground: 0, decor: 1, overlay: 2 };

function cssToNumber(color: string): number {
  const hex = color.startsWith("#") ? color.slice(1) : color;
  const value = Number.parseInt(hex, 16);
  return Number.isFinite(value) ? value : 0x808080;
}

export function createLocationScene(options: SceneOptions) {
  return class LocationScene extends Phaser.Scene {
    private snapshot: SessionSnapshot | null = null;
    private ready = false;
    private root: Phaser.GameObjects.Container | null = null;
    private addedFrames = new Set<string>();
    private tilePx = 48;
    private dragStart: { x: number; y: number; scrollX: number; scrollY: number } | null = null;
    private dragged = false;
    private fitZoom = 1;
    private resizeHandler: (() => void) | null = null;
    private lastPointerDebug: Record<string, unknown> | null = null;

    constructor() {
      super("location");
    }

    preload(): void {
      if (options.profile && options.atlasUrl) {
        this.load.image("pack-atlas", options.atlasUrl);
      }
    }

    create(): void {
      this.cameras.main.setBackgroundColor("#14181d");
      this.ready = true;

      this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
        const cam = this.cameras.main;
        this.dragStart = { x: pointer.x, y: pointer.y, scrollX: cam.scrollX, scrollY: cam.scrollY };
        this.dragged = false;
      });
      this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
        if (!this.dragStart || !pointer.isDown) return;
        const dx = pointer.x - this.dragStart.x;
        const dy = pointer.y - this.dragStart.y;
        if (Math.hypot(dx, dy) > 6) this.dragged = true;
        if (!this.dragged) return;
        const cam = this.cameras.main;
        cam.scrollX = this.dragStart.scrollX - dx / cam.zoom;
        cam.scrollY = this.dragStart.scrollY - dy / cam.zoom;
      });
      this.input.on("pointerup", (pointer: Phaser.Input.Pointer) => {
        const wasDragged = this.dragged;
        this.dragStart = null;
        this.dragged = false;
        if (wasDragged) return;
        this.handlePointer(pointer);
      });
      this.input.on("wheel", (_pointer: Phaser.Input.Pointer, _objects: unknown, _dx: number, deltaY: number) => {
        const cam = this.cameras.main;
        cam.setZoom(Phaser.Math.Clamp(cam.zoom * (deltaY < 0 ? 1.1 : 0.9), this.fitZoom * 0.7, 2.5));
      });

      this.resizeHandler = () => this.fitCamera();
      this.scale.on("resize", this.resizeHandler);
      this.events.once("shutdown", () => {
        if (this.resizeHandler) this.scale.off("resize", this.resizeHandler);
      });

      if (this.snapshot) this.render();
      options.onReady?.();
    }

    setSnapshot(snapshot: SessionSnapshot): void {
      this.snapshot = snapshot;
      if (this.ready) this.render();
    }

    private handlePointer(pointer: Phaser.Input.Pointer): void {
      const view = this.snapshot?.view;
      if (!view) return;
      this.lastPointerDebug = {
        x: pointer.x,
        y: pointer.y,
        worldX: pointer.worldX,
        worldY: pointer.worldY,
        tilePx: this.tilePx,
      };
      const cell = { x: Math.floor(pointer.worldX / this.tilePx), y: Math.floor(pointer.worldY / this.tilePx) };
      if (cell.x < 0 || cell.y < 0 || cell.x >= view.grid.width || cell.y >= view.grid.height) return;
      options.onPickCell(cell);
    }

    private ensureFrame(key: string, frame: FrameRect): string | null {
      if (!this.textures.exists("pack-atlas")) return null;
      const texture = this.textures.get("pack-atlas");
      const name = `frame:${key}:${frame.x}:${frame.y}:${frame.w}:${frame.h}`;
      if (this.addedFrames.has(name)) return name;
      try {
        if (!texture.has(name)) texture.add(name, 0, frame.x, frame.y, frame.w, frame.h);
        this.addedFrames.add(name);
        return name;
      } catch {
        return null;
      }
    }

    private render(): void {
      const snapshot = this.snapshot;
      const view = snapshot?.view ?? null;
      if (this.root) {
        this.root.destroy(true);
        this.root = null;
      }
      const root = this.add.container(0, 0);
      this.root = root;
      if (!view) {
        this.fitCamera();
        return;
      }

      const profile = options.profile;
      const tilePx = profile ? (profile.tile.width === 16 ? 48 : 64) : 48;
      const scale = profile ? tilePx / profile.tile.width : 3;
      this.tilePx = tilePx;
      const width = view.grid.width;
      const height = view.grid.height;
      const mapW = width * tilePx;
      const mapH = height * tilePx;

      const layers = [...view.layers].sort((a, b) => (ROLE_ORDER[a.role] ?? 0) - (ROLE_ORDER[b.role] ?? 0));
      for (const layer of layers) {
        const fallback = this.add.graphics();
        root.add(fallback);
        for (let i = 0; i < layer.tiles.length; i++) {
          const key = layer.tiles[i];
          if (!key) continue;
          const x = i % width;
          const y = Math.floor(i / width);
          const resolved = resolveTileFrame(profile, key);
          let drawn = false;
          if (resolved) {
            const frameName = this.ensureFrame(`tile:${key}`, resolved.frame);
            if (frameName) {
              const image = this.add.image(x * tilePx + tilePx / 2, y * tilePx + tilePx / 2, "pack-atlas", frameName);
              image.setDisplaySize(resolved.frame.w * scale, resolved.frame.h * scale);
              image.setDepth(0);
              root.add(image);
              drawn = true;
            }
          }
          if (!drawn) {
            const color = cssToNumber(fallbackColor(key));
            fallback.fillStyle(color, 1);
            fallback.fillRect(x * tilePx, y * tilePx, tilePx, tilePx);
            fallback.lineStyle(1, 0x000000, 0.12);
            fallback.strokeRect(x * tilePx, y * tilePx, tilePx, tilePx);
          }
        }
      }

      const highlight = this.add.graphics();
      root.add(highlight);
      // Highlight selectable spots and exits.
      for (const spot of view.spots) {
        if (!spot.selectable) continue;
        if (spot.area) {
          highlight.lineStyle(2, 0xffd36a, 0.85);
          highlight.strokeRect(
            spot.area.x * tilePx + 2,
            spot.area.y * tilePx + 2,
            spot.area.w * tilePx - 4,
            spot.area.h * tilePx - 4,
          );
        }
        highlight.lineStyle(2, 0xffd36a, 0.85);
        highlight.strokeRect(spot.cell.x * tilePx + 3, spot.cell.y * tilePx + 3, tilePx - 6, tilePx - 6);
      }
      for (const exit of view.exits) {
        highlight.lineStyle(2, 0x7bd8ff, 0.9);
        highlight.strokeRect(exit.cell.x * tilePx + 3, exit.cell.y * tilePx + 3, tilePx - 6, tilePx - 6);
      }

      const actors = [...view.actors].sort((a, b) => a.cell.y - b.cell.y);
      for (const actor of actors) {
        const cx = actor.cell.x * tilePx + tilePx / 2;
        const bottom = actor.cell.y * tilePx + tilePx;
        const resolved = resolveActorFrame(profile, actor.visual, actor.facing);
        let drawn = false;
        if (resolved) {
          const frameName = this.ensureFrame(`actor:${actor.visual}:${actor.facing ?? "*"}`, resolved.frame);
          if (frameName) {
            const image = this.add.image(cx, bottom, "pack-atlas", frameName);
            image.setOrigin(0.5, 1);
            image.setDisplaySize(resolved.frame.w * scale, resolved.frame.h * scale);
            root.add(image);
            drawn = true;
          }
        }
        if (!drawn) {
          const color = cssToNumber(fallbackColor(actor.visual));
          const radius = actor.isParty ? tilePx * 0.3 : tilePx * 0.24;
          highlight.fillStyle(color, 1);
          highlight.fillCircle(cx, actor.cell.y * tilePx + tilePx / 2, radius);
          highlight.lineStyle(2, actor.isParty ? 0xffffff : 0x1b1f24, 1);
          highlight.strokeCircle(cx, actor.cell.y * tilePx + tilePx / 2, radius);
          const label = this.add.text(cx, actor.cell.y * tilePx + tilePx / 2, actor.isParty ? "P" : "N", {
            fontFamily: "monospace",
            fontSize: `${Math.max(10, Math.round(tilePx * 0.24))}px`,
            color: "#ffffff",
          });
          label.setOrigin(0.5, 0.5);
          root.add(label);
        }
        if (actor.isParty) {
          highlight.lineStyle(3, 0xffffff, 0.95);
          highlight.strokeRect(actor.cell.x * tilePx + 2, actor.cell.y * tilePx + 2, tilePx - 4, tilePx - 4);
        }
      }

      const transition = snapshot?.lastOutcome?.receipt.accepted ? snapshot.lastOutcome.transition : undefined;
      if (transition?.path?.length) {
        highlight.lineStyle(Math.max(2, tilePx * 0.08), 0x7bd8ff, 0.9);
        const start = transition.from ?? transition.path[0];
        if (start) {
          highlight.beginPath();
          highlight.moveTo(start.x * tilePx + tilePx / 2, start.y * tilePx + tilePx / 2);
          for (const step of transition.path) {
            highlight.lineTo(step.x * tilePx + tilePx / 2, step.y * tilePx + tilePx / 2);
          }
          highlight.strokePath();
        }
      }

      this.cameras.main.setBounds(0, 0, mapW, mapH);
      this.fitCamera();
    }

    private fitCamera(): void {
      const view = this.snapshot?.view;
      if (!view) return;
      const mapW = view.grid.width * this.tilePx;
      const mapH = view.grid.height * this.tilePx;
      const viewportW = this.scale.width;
      const viewportH = this.scale.height;
      const fit = Math.min(1.25, Math.max(0.25, Math.min((viewportW - 24) / mapW, (viewportH - 88) / mapH)));
      this.fitZoom = fit;
      const cam = this.cameras.main;
      // Pad bounds when the whole map is smaller than the viewport so it is centered rather than
      // pinned to the top-left under the host's HUD.
      const padX = Math.max(0, (viewportW / fit - mapW) / 2);
      const padY = Math.max(0, (viewportH / fit - mapH) / 2);
      cam.setBounds(-padX, -padY, mapW + padX * 2, mapH + padY * 2);
      cam.setZoom(fit);
      cam.centerOn(mapW / 2, mapH / 2);
    }

    /** Returns client/page coordinates for a cell, used by the real-pointer Playwright test hook. */
    cellToClient(cell: Cell): { x: number; y: number } | null {
      const view = this.snapshot?.view;
      if (!view) return null;
      const cam = this.cameras.main;
      const rect = this.game.canvas.getBoundingClientRect();
      const worldX = cell.x * this.tilePx + this.tilePx / 2;
      const worldY = cell.y * this.tilePx + this.tilePx / 2;
      const worldView = cam.worldView;
      const scaleX = rect.width / worldView.width;
      const scaleY = rect.height / worldView.height;
      return {
        x: rect.left + (worldX - worldView.x) * scaleX,
        y: rect.top + (worldY - worldView.y) * scaleY,
      };
    }

    debugState(): Record<string, unknown> {
      const cam = this.cameras.main;
      return {
        tilePx: this.tilePx,
        snapshotState: this.snapshot?.state ?? null,
        zoom: cam.zoom,
        scrollX: cam.scrollX,
        scrollY: cam.scrollY,
        worldView: {
          x: cam.worldView.x,
          y: cam.worldView.y,
          width: cam.worldView.width,
          height: cam.worldView.height,
        },
        scale: { width: this.scale.width, height: this.scale.height },
        lastPointer: this.lastPointerDebug,
      };
    }

    /** Finds a visible spot covering a cell, using the same rules as owner projection. */
    static spotAt(view: LocationView, cell: Cell): LocationSpot | undefined {
      return view.spots.find((spot) => {
        if (spot.cell.x === cell.x && spot.cell.y === cell.y) return true;
        if (!spot.area) return false;
        return (
          cell.x >= spot.area.x &&
          cell.x < spot.area.x + spot.area.w &&
          cell.y >= spot.area.y &&
          cell.y < spot.area.y + spot.area.h
        );
      });
    }
  };
}
