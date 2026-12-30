import { describe, expect, it } from "vitest";
import aptitudeCatalogJson from "@gk-core/data/tuning/aptitude-catalog.v1.json";
import derivedCatalogJson from "@gk-core/data/tuning/derived-stat-catalog.v3.json";
import elementCatalogJson from "@gk-core/data/tuning/element-catalog.v2.json";
import resourceCatalogJson from "@gk-core/data/tuning/resource-catalog.v1.json";
import statusCatalogJson from "@gk-core/data/tuning/status-catalog.v1.json";
import actorSheetJson from "@gk-core/data/tuning/actor-sheet.v1.json";
import { actorSurfaceFixture, derivedSurfaceFromFixture } from "./actorSurfaceCatalog";

/** Q5 / AE-2.6: the offline fixture reads the SAME booted derived v3 file as the server and
 * computes the same versionStamp format as ActorSurfaceCatalogHub.BuildDto. */
describe("actor surface catalog v3 parity", () => {
  it("families exactly mirror derived-stat-catalog.v3 entries (ids, order, labels)", () => {
    const fixture = actorSurfaceFixture();
    const entries = derivedCatalogJson.entries as Array<{
      family: string;
      expand: string;
      compose: string;
      unitClass: string;
      displayName: string | Record<string, string>;
      reading: string | Record<string, string>;
      icon: string;
      gauge: string;
      sheetGroup: string;
      capRef?: string | null;
    }>;
    expect(fixture.families.map((f) => f.family)).toEqual(entries.map((e) => e.family));
    expect(fixture.families.length).toBe(entries.length);
    for (let i = 0; i < entries.length; i++) {
      const expected = entries[i]!;
      const actual = fixture.families[i]!;
      const localeEn = (v: string | Record<string, string>) =>
        typeof v === "string" ? v : v.en ?? Object.values(v)[0] ?? "";
      expect(actual.family).toBe(expected.family);
      expect(actual.expand).toBe(expected.expand);
      expect(actual.compose).toBe(expected.compose);
      expect(actual.unitClass).toBe(expected.unitClass);
      expect(actual.displayName).toBe(localeEn(expected.displayName));
      expect(actual.reading).toBe(localeEn(expected.reading));
      expect(actual.icon).toBe(expected.icon);
      expect(actual.gauge).toBe(expected.gauge);
      expect(actual.sheetGroup).toBe(expected.sheetGroup);
      expect(actual.capRef).toBe(expected.capRef ?? null);
    }
  });

  it("retired progression.bonus.atk family is absent from the offline fixture", () => {
    const fixture = actorSurfaceFixture();
    expect(fixture.families.some((f) => f.family === "progression.bonus.atk")).toBe(false);
    expect((derivedCatalogJson.entries as Array<{ family: string }>)
      .some((e) => e.family === "progression.bonus.atk")).toBe(false);
    expect(derivedSurfaceFromFixture(fixture, "plant").tabs.flatMap((t) =>
      t.categories.flatMap((c) => c.families.map((f) => f.family))
    )).not.toContain("progression.bonus.atk");
  });

  it("versionStamp matches the server ActorSurfaceCatalogHub.BuildDto format and all booted versions", () => {
    const fixture = actorSurfaceFixture();
    const expected =
      `aptitude:${aptitudeCatalogJson.version}` +
      `|derived:${derivedCatalogJson.version}` +
      `|status:${statusCatalogJson.version}` +
      `|resource:${resourceCatalogJson.version}` +
      `|element:${elementCatalogJson.version}` +
      `|sheet:${actorSheetJson.version}`;
    expect(fixture.versionStamp).toBe(expected);
    expect(fixture.versionStamp).toContain("derived:3");
    // The server's stamp is the exact same delimited `key:version` shape (no dots join).
    expect(fixture.versionStamp.split("|").map((p) => p.split(":")[0])).toEqual([
      "aptitude", "derived", "status", "resource", "element", "sheet"
    ]);
  });
});
