/**
 * Pure hex-layout math for the legion battlefield (15x11, odd-r offset storage —
 * the same (col,row) shape the server's `HexCoord` serializes). Kept Phaser-free so
 * it is unit-testable under jsdom, matching this codebase's discipline of testing
 * pure logic only, never a real Phaser.Game.
 */

export const LEGION_BOARD_COLS = 15;
export const LEGION_BOARD_ROWS = 11;
export const LEGION_HEX_SIZE = 22;

/** Center of cell (col,row) in pointy-top layout. */
export function hexCenter(col: number, row: number, size: number): { x: number; y: number } {
  return {
    x: size * Math.sqrt(3) * (col + 0.5 * (row & 1)) + size,
    y: size * 1.5 * row + size,
  };
}

/** The six corners of a pointy-top hexagon around (cx,cy). */
export function hexCorners(cx: number, cy: number, size: number): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    points.push({ x: cx + size * Math.cos(angle), y: cy + size * Math.sin(angle) });
  }
  return points;
}

export function legionBoardPixelSize(size: number = LEGION_HEX_SIZE): { width: number; height: number } {
  return {
    width: size * Math.sqrt(3) * LEGION_BOARD_COLS + size,
    height: size * 1.5 * (LEGION_BOARD_ROWS - 1) + size * 2,
  };
}
