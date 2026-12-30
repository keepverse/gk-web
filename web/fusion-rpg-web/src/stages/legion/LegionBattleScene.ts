import Phaser from "phaser";
import { hexCenter, hexCorners, LEGION_BOARD_COLS, LEGION_BOARD_ROWS, LEGION_HEX_SIZE } from "./hexLayout";
import type { LegionActorView } from "./legionTypes";

/**
 * Phaser scene for the legion battlefield: draws the 15x11 hex board and the final
 * stack footprints the server reported. Rendering only — every rule (movement,
 * damage, counts) was already decided behind `POST /api/legion/battle`; this scene
 * consumes the result's footprint list and draws it.
 */
export class LegionBattleScene extends Phaser.Scene {
  private actors: LegionActorView[] = [];
  private selectedKey: string | null = null;

  constructor() {
    super("legion-battle");
  }

  init(data: { actors?: LegionActorView[]; selectedKey?: string | null }): void {
    this.actors = data.actors ?? [];
    this.selectedKey = data.selectedKey ?? null;
  }

  create(): void {
    const size = LEGION_HEX_SIZE;
    const ownerByCell = new Map<string, LegionActorView>();
    for (const a of this.actors)
      for (const h of a.footprint) ownerByCell.set(`${h.col},${h.row}`, a);

    const g = this.add.graphics();
    for (let row = 0; row < LEGION_BOARD_ROWS; row++) {
      for (let col = 0; col < LEGION_BOARD_COLS; col++) {
        const owner = ownerByCell.get(`${col},${row}`);
        const fill = owner === undefined ? 0x1d2733 : !owner.survived ? 0x555555 : owner.side === "squad" ? 0x3a6ea5 : 0xa53a3a;
        const { x, y } = hexCenter(col, row, size);
        const pts = hexCorners(x, y, size - 1.5).map((p) => new Phaser.Math.Vector2(p.x, p.y));
        g.fillStyle(fill, 1);
        g.fillPoints(pts, true);
      }
    }
    g.lineStyle(1, 0x0b0f14, 1);

    // Selection ring (HUD Group A): thick white outline on the selected stack's hexes.
    const selected = this.actors.find((a) => a.key === this.selectedKey);
    if (selected) {
      g.lineStyle(3, 0xffffff, 1);
      for (const h of selected.footprint) {
        const { x, y } = hexCenter(h.col, h.row, size);
        const pts = hexCorners(x, y, size - 1.5).map((p) => new Phaser.Math.Vector2(p.x, p.y));
        g.strokePoints(pts, true);
      }
    }

    for (const a of this.actors) {
      const head = a.footprint[0];
      if (!head) continue;
      const { x, y } = hexCenter(head.col, head.row, size);
      this.add
        .text(x, y, String(a.unitsRemaining), {
          fontFamily: "monospace",
          fontSize: "12px",
          color: "#ffffff",
        })
        .setOrigin(0.5);
    }
  }
}
