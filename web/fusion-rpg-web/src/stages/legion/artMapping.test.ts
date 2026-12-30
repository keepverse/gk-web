import { describe, expect, it } from "vitest";
import { resolveUnitAssets } from "./artMapping";
import type { LegionUnitView } from "./legionTypes";

const unit = (id: string, artCreature?: string): LegionUnitView => ({
  id, name: id, tier: 1, role: "melee", size: "single", flying: false, speed: 4, artCreature,
});

describe("resolveUnitAssets", () => {
  it("maps pack artCreature keys through the stream catalog to animation ids", () => {
    const out = resolveUnitAssets(
      [unit("fantasy.spearman", "pikeman"), unit("fantasy.bowman", "archer")],
      [
        { id: "pikeman", animation: "CPKMAN.DEF" },
        { id: "archer", animation: "CARCH.DEF" },
      ],
    );
    expect(out).toEqual({
      "fantasy.spearman": "CPKMAN.DEF",
      "fantasy.bowman": "CARCH.DEF",
    });
  });

  it("matches namespaced catalog ids (core:pikeman) against bare pack keys", () => {
    const out = resolveUnitAssets(
      [unit("fantasy.spearman", "pikeman"), unit("fantasy.gryphon", "griffin")],
      [
        { id: "core:pikeman", animation: "CPKMAN" },
        { id: "core:griffin", animation: "CGRIFF" },
      ],
    );
    expect(out).toEqual({
      "fantasy.spearman": "CPKMAN",
      "fantasy.gryphon": "CGRIFF",
    });
  });

  it("omits units without artCreature or missing from the catalog (placeholder stays)", () => {
    const out = resolveUnitAssets(
      [unit("fantasy.spearman", "pikeman"), unit("fantasy.cleric", "monk"), unit("fantasy.seraph")],
      [{ id: "pikeman", animation: "CPKMAN.DEF" }],
    );
    expect(out).toEqual({ "fantasy.spearman": "CPKMAN.DEF" });
  });
});
