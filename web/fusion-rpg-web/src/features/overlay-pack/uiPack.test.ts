import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  UI_SCHEMA_VERSION, evalActionArgs, evalCondition, evalExpr, isCondition, isValueExpr, isValidPath,
  resolvePath, uiPackVersion, validateManifest, validateScreen, validateTheme,
} from "./uiPack.mjs";

describe("generic overlay UI pack (W12 T12.5)", () => {
  const dataDir = path.resolve(process.cwd(), "../../../gk-data/packs/keepverse/content/ui/core-rpg/v1");

  it("validates the shipped core-rpg pack manifest, theme and all screens", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(dataDir, "manifest.json"), "utf8"));
    const manifestCheck = validateManifest(manifest, { file: "core-rpg/v1/manifest.json" });
    expect(manifestCheck.errors).toEqual([]);
    expect(manifestCheck.ok).toBe(true);
    const theme = JSON.parse(fs.readFileSync(path.join(dataDir, manifest.theme), "utf8"));
    expect(validateTheme(theme, { file: manifest.theme }).ok).toBe(true);
    for (const entry of manifest.screens) {
      const screen = JSON.parse(fs.readFileSync(path.join(dataDir, entry.file), "utf8"));
      const check = validateScreen(screen, { file: entry.file });
      expect(check.errors, entry.file).toEqual([]);
      expect(screen.id).toBe(entry.id);
    }
    expect(uiPackVersion(manifest)).toBe(`${manifest.packId}@${manifest.version}`);
  });

  it("reports file+field errors for malformed screens/manifests/themes", () => {
    const badScreen = validateScreen({
      schemaVersion: 2, id: "BAD", layer: "modal", pause: false, data: ["nope", "nope"],
      frame: { size: "left", width: "bad" }, root: { type: "text", props: { text: { bind: "bad path!" } }, extra: true },
    }, { file: "bad.json" });
    expect(badScreen.ok).toBe(false);
    expect(badScreen.errors.some((e) => e.field === "schemaVersion" && e.file === "bad.json")).toBe(true);
    expect(badScreen.errors.some((e) => e.field === "pause")).toBe(true);
    expect(badScreen.errors.some((e) => e.field === "frame.size")).toBe(true);
    expect(badScreen.errors.some((e) => e.field === "props.text.bind")).toBe(true);
    expect(badScreen.errors.some((e) => e.field === "extra")).toBe(true);
    expect(validateManifest({ schemaVersion: 1, packId: "x", version: "1", screens: [{ id: "bad", file: "../x.json" }, { id: "bad", file: "screens/a.json" }] }).ok).toBe(false);
    expect(validateTheme({ "bad key": "1", "--ok": "red;url(x)" }).ok).toBe(false);
  });

  it("evaluates bindings, formatters and closed condition AST without eval", () => {
    const scope = { character: { hp: 7, max: 10, name: "An", items: ["a", "b"], meta: { a: 1, b: 2 } }, event: { ok: true } };
    expect(resolvePath("character.hp", scope)).toBe(7);
    expect(evalExpr({ bind: "character.name" }, scope)).toBe("An");
    expect(evalExpr({ format: "number", args: [1234.5] }, scope)).toBe("1,234.5");
    expect(evalExpr({ format: "percent", args: [7, 10] }, scope)).toBe("70%");
    expect(evalExpr({ format: "template", args: ["{0}/{1}", 7, 10] }, scope)).toBe("7/10");
    expect(evalExpr({ format: "upper", args: [{ bind: "character.name" }] }, scope)).toBe("AN");
    expect(evalExpr({ format: "length", args: [{ bind: "character.items" }] }, scope)).toBe(2);
    expect(evalExpr({ format: "count", args: [{ bind: "character.meta" }] }, scope)).toBe(2);
    expect(isValueExpr({ bind: "character.hp" })).toBe(true);
    expect(isValueExpr({ nope: 1 })).toBe(false);
    expect(isValidPath("character.items.0.name")).toBe(true);
    expect(isValidPath("../bad")).toBe(false);
    expect(isCondition({ all: [] })).toBe(true);
    expect(evalCondition({ eq: [{ bind: "character.hp" }, 7] }, scope)).toBe(true);
    expect(evalCondition({ gte: [{ bind: "character.hp" }, 8] }, scope)).toBe(false);
    expect(evalCondition({ in: [{ bind: "character.name" }, ["An", "Bình"]] }, scope)).toBe(true);
    expect(evalCondition({ contains: [{ bind: "character.name" }, "A"] }, scope)).toBe(true);
    expect(evalCondition({ exists: { bind: "character.meta.a" } }, scope)).toBe(true);
    expect(evalCondition({ not: { eq: [1, 2] } }, scope)).toBe(true);
    expect(evalActionArgs({ name: "ui.open", args: { screen: "character.sheet", params: { id: { bind: "character.name" } } } }, scope)).toEqual({ screen: "character.sheet", params: { id: { bind: "character.name" } } });
  });
});
