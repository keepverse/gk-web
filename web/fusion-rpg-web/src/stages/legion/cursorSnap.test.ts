import { describe, expect, it } from "vitest";
import { snapCursor } from "./cursorSnap";

const BOUNDS = { maxX: 14, maxY: 10 };

describe("snapCursor (W6/T6.2)", () => {
  it("snaps to the nearest candidate ahead, not a raw step", () => {
    // Spearman head (0,1); legal moves (1,1),(2,1) and Gryphon tail (13,1).
    const next = snapCursor({ x: 0, y: 1 }, "right", [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 13, y: 1 },
      { x: 0, y: 2 },
    ], BOUNDS);
    expect(next).toEqual({ x: 1, y: 1 });
  });

  it("reaches the Gryphon tail one left from its head (existing keyboard flow)", () => {
    const next = snapCursor({ x: 14, y: 1 }, "left", [
      { x: 13, y: 1 },
      { x: 0, y: 1 },
      { x: 0, y: 2 },
    ], BOUNDS);
    expect(next).toEqual({ x: 13, y: 1 });
  });

  it("jumps over empty cells to the next stack when nothing nearer qualifies", () => {
    const next = snapCursor({ x: 4, y: 5 }, "right", [{ x: 13, y: 4 }], BOUNDS);
    expect(next).toEqual({ x: 13, y: 4 });
  });

  it("falls back to a clamped raw step when nothing lies ahead", () => {
    expect(snapCursor({ x: 0, y: 0 }, "left", [{ x: 5, y: 5 }], BOUNDS)).toEqual({ x: 0, y: 0 });
    expect(snapCursor({ x: 3, y: 3 }, "up", [{ x: 3, y: 9 }], BOUNDS)).toEqual({ x: 3, y: 2 });
  });

  it("breaks distance ties toward the pressed axis", () => {
    // Both at hex distance 2 from (5,5) to the right; (7,6) is off-axis further.
    const next = snapCursor({ x: 5, y: 5 }, "right", [
      { x: 7, y: 6 },
      { x: 7, y: 5 },
    ], BOUNDS);
    expect(next).toEqual({ x: 7, y: 5 });
  });

  it("never returns the base cell itself or out-of-bounds candidates", () => {
    expect(snapCursor({ x: 5, y: 5 }, "right", [{ x: 5, y: 5 }, { x: 99, y: 5 }], BOUNDS)).toEqual({
      x: 6,
      y: 5,
    });
  });
});
