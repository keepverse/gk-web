// Resolves `@gk-data/<path>` against every content pack the build reads (gkRoots.packRoots).
//
// One pack ships the file: that file is imported. Several do: they are merged by the same rule the
// server applies (FusionRpg.Data/Seed/ContentPackComposer.cs) - objects by key, rows by `id`, and two
// packs stating different things fail the build. The files a save is created from come from the first
// pack only.

import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { packRoots } from "./gkRoots.mjs";

const PREFIX = "@gk-data/";
const MERGED = "\0gk-data:";
const PRIMARY = ["data/seed/narrative/_registry/", "data/seed/saves/", "data/seed/commanders/"];

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const hasId = (v) => isObject(v) && typeof v.id === "string";

export function mergePackJson(first, second, at = "$") {
  if (isDeepStrictEqual(first, second)) return first;
  if (isObject(first) && isObject(second)) {
    const merged = { ...first };
    for (const [key, value] of Object.entries(second)) {
      if (!Object.hasOwn(merged, key)) merged[key] = value;
      else if (!key.startsWith("_") && key !== "comment") merged[key] = mergePackJson(merged[key], value, `${at}.${key}`);
    }
    return merged;
  }
  if (Array.isArray(first) && Array.isArray(second) && [...first, ...second].every(hasId)) {
    const byId = new Map(first.map((row) => [row.id, row]));
    for (const row of second) {
      if (byId.has(row.id) && !isDeepStrictEqual(byId.get(row.id), row)) throw new Error(`packs disagree at ${at}[${row.id}]`);
      byId.set(row.id, row);
    }
    return [...byId.values()];
  }
  throw new Error(`packs disagree at ${at}`);
}

function sources(rel) {
  const packs = packRoots();
  const readable = PRIMARY.some((p) => rel.startsWith(p)) ? packs.slice(0, 1) : packs;
  const found = readable.map((p) => path.join(p.dir, rel)).filter((f) => fs.existsSync(f));
  if (found.length === 0) throw new Error(`No content pack ships '${rel}' (looked in ${readable.map((p) => p.id).join(", ")}).`);
  return found;
}

export function gkDataPacks() {
  return {
    name: "gk-data-packs",
    enforce: "pre",
    resolveId(source) {
      if (!source.startsWith(PREFIX)) return null;
      const rel = source.slice(PREFIX.length);
      const found = sources(rel);
      return found.length === 1 ? found[0] : MERGED + rel;
    },
    load(id) {
      if (!id.startsWith(MERGED)) return null;
      const rel = id.slice(MERGED.length);
      const found = sources(rel);
      for (const file of found) this.addWatchFile(file);
      try {
        return JSON.stringify(found.map((f) => JSON.parse(fs.readFileSync(f, "utf8"))).reduce((a, b) => mergePackJson(a, b)));
      } catch (error) {
        throw new Error(`${rel}: ${error.message}`);
      }
    }
  };
}
