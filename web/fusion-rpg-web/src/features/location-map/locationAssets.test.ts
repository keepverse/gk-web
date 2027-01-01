import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { FixtureLocationAdapter, fixtureRef } from "./adapters/fixture/fixture-adapter";
import { validatePackProfile } from "./packProfile";

const root = path.resolve(process.cwd(), "../../../gk-data/packs/keepverse/content/location-map");

describe("gk-data location-map art packs and viewer fixture (W13 T13.6)", () => {
  it("verifies provenance hashes/bytes, pack registry, licenses and generated profiles from canonical content", () => {
    const provenance = JSON.parse(fs.readFileSync(path.join(root, "provenance.json"), "utf8")) as {
      files: Record<string, { bytes: number; sha256: string }>;
      rebuild_command: string;
    };
    expect(Object.keys(provenance.files).length).toBeGreaterThanOrEqual(19);
    for (const [rel, meta] of Object.entries(provenance.files)) {
      const file = path.join(root, rel);
      const bytes = fs.readFileSync(file);
      expect(bytes.length, rel).toBe(meta.bytes);
      expect(crypto.createHash("sha256").update(bytes).digest("hex"), rel).toBe(meta.sha256);
    }
    const registry = JSON.parse(fs.readFileSync(path.join(root, "assets/packs.json"), "utf8")) as {
      packs: Array<{ id: string; archive: string; bytes: number; sha256: string; license_file: string; license: string; attribution_required: boolean }>;
    };
    expect(registry.packs.length).toBeGreaterThanOrEqual(6);
    for (const pack of registry.packs) {
      const archive = fs.readFileSync(path.join(root, "assets", pack.archive));
      expect(archive.length).toBe(pack.bytes);
      expect(crypto.createHash("sha256").update(archive).digest("hex")).toBe(pack.sha256);
      expect(fs.existsSync(path.join(root, "assets", pack.license_file)), pack.license_file).toBe(true);
    }
    const lpc = registry.packs.find((p) => p.id === "lpc-base-assets");
    expect(lpc?.license).toContain("GPL-3.0-or-later");
    expect(lpc?.license).toContain("CC-BY-SA-3.0");
    expect(lpc?.attribution_required).toBe(true);
    expect(fs.readFileSync(path.join(root, "assets/licenses/lpc_base_assets-CREDITS.TXT"), "utf8").length).toBeGreaterThan(10);
    for (const id of ["kenney-tiny", "lpc-base"]) {
      const profile = JSON.parse(fs.readFileSync(path.join(root, `generated/packs/${id}/profile.json`), "utf8"));
      const checked = validatePackProfile(profile);
      expect(checked.ok, id).toBe(true);
      expect(fs.existsSync(path.join(root, "generated/packs", id, profile.atlas.image))).toBe(true);
    }
    expect(fs.existsSync(path.join(root, "tools/import-pack.mjs"))).toBe(true);
    expect(provenance.rebuild_command).toContain("import-pack.mjs");
    expect(fs.readFileSync(path.join(root, "NOTICE.md"), "utf8")).toContain("CC-BY-SA-3.0");
  });

  it("viewer fixture adapter opens town and walks a selectable spot", async () => {
    const adapter = new FixtureLocationAdapter();
    const session = new (await import("./src/session")).LocationSession({
      read: adapter, command: adapter, newRequestId: () => "req-1",
    });
    expect(await session.open(fixtureRef("town"))).toBe(true);
    const view = session.getSnapshot().view!;
    const cmd = { requestId: "req-town-walk", baseRevision: view.revision, type: "walk", target: { kind: "spot", spotId: "home-1" } } as const;
    const outcome = await session.submit(cmd as never);
    expect(outcome.receipt.accepted).toBe(true);
    expect(session.getSnapshot().view?.actors.find((a) => a.isParty)?.cell).toEqual({ x: 3, y: 4 });
    expect(adapter.getCallCount()).toBeGreaterThan(1);
  });
});
