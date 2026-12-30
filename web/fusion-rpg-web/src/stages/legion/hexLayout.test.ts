import { describe, expect, it } from "vitest";
import { hexCenter, hexCorners, legionBoardPixelSize } from "./hexLayout";

describe("legion hex layout", () => {
  it("centers offset rows half a hex right on odd rows", () => {
    const even = hexCenter(0, 0, 22);
    const odd = hexCenter(0, 1, 22);
    expect(odd.x - even.x).toBeCloseTo(22 * Math.sqrt(3) * 0.5);
    expect(odd.y - even.y).toBeCloseTo(22 * 1.5);
  });

  it("corners form a regular pointy-top hexagon", () => {
    const pts = hexCorners(100, 100, 22);
    expect(pts).toHaveLength(6);
    for (const p of pts) {
      expect(Math.hypot(p.x - 100, p.y - 100)).toBeCloseTo(22);
    }
  });

  it("board pixel size covers the far corner cell", () => {
    const { width, height } = legionBoardPixelSize();
    const far = hexCenter(14, 10, 22);
    expect(far.x).toBeLessThan(width);
    expect(far.y).toBeLessThan(height);
  });
});
