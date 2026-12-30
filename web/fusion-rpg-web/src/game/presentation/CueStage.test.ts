import { describe, expect, it, vi } from "vitest";
import { ClipStage } from "./ClipStage";
import { CueStage } from "./CueStage";

function fakeScene() {
  const anims = new Map<string, unknown>();
  const textures = new Set<string>();
  const sprite = { play: vi.fn(), once: vi.fn(), destroy: vi.fn() };
  return {
    anims: {
      exists: (key: string) => anims.has(key),
      create: vi.fn((config: { key: string }) => {
        anims.set(config.key, config);
        return config;
      }),
    },
    textures: { exists: (key: string) => textures.has(key) },
    load: { image: vi.fn((key: string) => textures.add(key)) },
    add: { sprite: vi.fn(() => sprite) },
    sprite,
  };
}

describe("CueStage", () => {
  it("plays a catalog clip for a semantic cue and skips unknown cues", async () => {
    const scene = fakeScene();
    const clips = new ClipStage(scene as never, {
      fetchJson: async () => ({ frameDurationMs: 80, frames: [{ index: 0 }] }),
      loadImage: async (_scene, key) => {
        scene.load.image(key, "x");
      },
    });
    const cues = new CueStage(clips, {
      "combat.hit": { source: "keepverse", assetId: "vfx.hit" },
    });

    await cues.play({ cueId: "combat.hit", x: 4, y: 8 });
    const skipped = await cues.play({ cueId: "missing.cue", x: 0, y: 0 });

    expect(scene.sprite.play).toHaveBeenCalledWith({ key: "keepverse:vfx.hit:0", repeat: 0 });
    expect(skipped).toBeNull();
  });
});
