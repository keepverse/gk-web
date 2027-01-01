import { describe, expect, it } from "vitest";
import { fallbackColor, fallbackLabel, resolveActorFrame, resolveActorFrames, resolveTileFrame, validatePackProfile } from "./packProfile";

const frame = (x: number) => ({ x, y: 0, w: 16, h: 16 });
function profile(id: string, grassX: number) {
  const result = validatePackProfile({
    schemaVersion: 1, id, projection: "top-down-3/4", tile: { width: 16, height: 16 }, atlas: { image: "atlas.png" },
    tiles: { "terrain.grass": { frame: frame(grassX) } },
    actors: { "actor.party": { anchor: "bottom-center", footprintCells: 1, frames: { "*": [frame(0)] } } },
  });
  expect(result.ok).toBe(true);
  return result.ok ? result.profile : null;
}

describe("location-map generic PackProfile resolver (W13 T13.2)", () => {
  it("same semantic key resolves through two profiles and deterministic flat fallback", () => {
    const a = profile("a", 0); const b = profile("b", 16);
    expect(resolveTileFrame(a, "terrain.grass")?.frame.x).toBe(0);
    expect(resolveTileFrame(b, "terrain.grass")?.frame.x).toBe(16);
    expect(resolveTileFrame(a, "terrain.water")).toBeNull();
    expect(resolveTileFrame(null, "terrain.grass")).toBeNull();
    expect(fallbackColor("terrain.grass")).toBe(fallbackColor("terrain.grass"));
    expect(fallbackColor("terrain.grass")).not.toBe(fallbackColor("terrain.water"));
    expect(fallbackColor("actor.party")).not.toBe(fallbackColor("actor.villager"));
    expect(fallbackColor("terrain.grass")).not.toBe(fallbackColor("building.wall"));
    expect(fallbackColor("building.roof")).not.toBe(fallbackColor("building.wall"));
    expect(fallbackLabel("terrain.grass")).toBe("GR");
  });
  it("unknown actor resolves null and known actor keeps anchor/frames", () => {
    expect(resolveActorFrame(profile("a", 0), "actor.unknown", "s")).toBeNull();
    expect(resolveActorFrame(profile("a", 0), "actor.party", "s")?.anchor).toBe("bottom-center");
    expect(resolveActorFrames(profile("a", 0), "actor.party", "s")?.length).toBe(1);
  });
  it("validator rejects non top-down/malformed frames", () => {
    expect(validatePackProfile({}).ok).toBe(false);
    expect(validatePackProfile({ schemaVersion: 1, id: "x", projection: "isometric", tile: { width: 16, height: 16 }, atlas: { image: "a.png" }, tiles: {} }).ok).toBe(false);
    expect(validatePackProfile({ schemaVersion: 1, id: "x", projection: "top-down-3/4", tile: { width: 16, height: 16 }, atlas: { image: "a.png" }, tiles: { bad: { frame: { x: 0, y: 0, w: 0, h: 1 } } } }).ok).toBe(false);
  });
});
