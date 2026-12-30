import { describe, expect, it } from "vitest";
import { VCMI_FIELD_CONFIG, createHexGeometry } from "./HexGeometry";

describe("HexGeometry (M1 gate, configurable size)", () => {
  it("VCMI config is 17x11=187 with reserved edge columns", () => {
    const g = createHexGeometry(VCMI_FIELD_CONFIG, 32, 40, 30);
    expect(g.positions).toBe(187);
    expect(g.allHexes()).toHaveLength(187);
    expect(new Set(g.allHexes().map((h) => h.index)).size).toBe(187);
    expect(g.isValid({ x: 0, y: 5 })).toBe(true);
    expect(g.isAccessible({ x: 0, y: 5 })).toBe(false);
    expect(g.isAccessible({ x: 16, y: 5 })).toBe(false);
    expect(g.isAccessible({ x: 1, y: 0 })).toBe(true);
    expect(g.isAccessible({ x: 15, y: 10 })).toBe(true);
    expect(g.allHexes().filter((h) => h.isAccessible)).toHaveLength(15 * 11);
    expect(g.fromPlayable({ x: 0, y: 0 })).toEqual({ x: 1, y: 0 });
    expect(g.toPlayable({ x: 15, y: 10 })).toEqual({ x: 14, y: 10 });
  });

  it("size is configuration: a small 10x8 field with no reserves works unchanged", () => {
    const g = createHexGeometry({ cols: 10, rows: 8 }, 48, 0, 0);
    expect(g.positions).toBe(80);
    expect(g.isAccessible({ x: 0, y: 0 })).toBe(true);
    expect(g.isAccessible({ x: 9, y: 7 })).toBe(true);
    expect(g.fromPlayable({ x: 3, y: 2 })).toEqual({ x: 3, y: 2 });
    for (const h of g.allHexes()) {
      const p = g.hexToPixel(h);
      expect(g.pixelToHex(p.x, p.y)).toEqual({ x: h.x, y: h.y });
    }
  });

  it("asymmetric reserves move the playable window", () => {
    const g = createHexGeometry({ cols: 21, rows: 15, leftReserve: 2, rightReserve: 3 }, 24);
    expect(g.positions).toBe(315);
    expect(g.isAccessible({ x: 1, y: 7 })).toBe(false);
    expect(g.isAccessible({ x: 2, y: 7 })).toBe(true);
    expect(g.isAccessible({ x: 17, y: 7 })).toBe(true);
    expect(g.isAccessible({ x: 18, y: 7 })).toBe(false);
    expect(g.fromPlayable({ x: 0, y: 0 })).toEqual({ x: 2, y: 0 });
  });

  it("rejects configs with no playable column", () => {
    expect(() => createHexGeometry({ cols: 2, rows: 3, leftReserve: 1, rightReserve: 1 })).toThrow();
    expect(() => createHexGeometry({ cols: 0, rows: 3 })).toThrow();
  });

  it("pixel round-trip holds for every position of the VCMI field", () => {
    const g = createHexGeometry(VCMI_FIELD_CONFIG, 32, 40, 30);
    for (const h of g.allHexes()) {
      const p = g.hexToPixel(h);
      expect(g.pixelToHex(p.x, p.y)).toEqual({ x: h.x, y: h.y });
      expect(g.getHexAtPointer(p.x, p.y)).toEqual({ x: h.x, y: h.y });
    }
  });

  it("odd rows shift right by half a hex width", () => {
    const g = createHexGeometry(VCMI_FIELD_CONFIG, 32, 0, 0);
    const even = g.hexToPixel({ x: 3, y: 4 });
    const odd = g.hexToPixel({ x: 3, y: 5 });
    expect(odd.x - even.x).toBeCloseTo(g.layout.hexWidth / 2);
    expect(odd.y - even.y).toBeCloseTo(g.layout.hexHeight * 0.75);
  });

  it("neighbors are symmetric and distance matches neighbor steps", () => {
    const g = createHexGeometry(VCMI_FIELD_CONFIG, 32);
    for (const h of g.allHexes()) {
      for (const n of g.neighbors(h)) {
        expect(g.neighbors(n)).toContainEqual({ x: h.x, y: h.y });
        expect(g.distance(h, n)).toBe(1);
      }
    }
    expect(g.distance({ x: 1, y: 0 }, { x: 15, y: 0 })).toBe(14);
    expect(g.distance({ x: 8, y: 5 }, { x: 8, y: 5 })).toBe(0);
    expect(g.neighbors({ x: 8, y: 5 })).toHaveLength(6);
    expect(g.neighbors({ x: 0, y: 0 }).length).toBeLessThan(6);
  });

  it("polygons are regular and hit testing rejects outside points", () => {
    const g = createHexGeometry(VCMI_FIELD_CONFIG, 32, 40, 30);
    const c = { x: 8, y: 5 };
    const center = g.hexToPixel(c);
    for (const p of g.polygon(c)) {
      expect(Math.hypot(p.x - center.x, p.y - center.y)).toBeCloseTo(32);
    }
    expect(g.getHexAtPointer(-500, -500)).toBeNull();
    expect(g.getHexAtPointer(100000, 100000)).toBeNull();
    const size = g.fieldPixelSize();
    expect(size.width).toBeGreaterThan(0);
    expect(size.height).toBeGreaterThan(0);
  });
});
