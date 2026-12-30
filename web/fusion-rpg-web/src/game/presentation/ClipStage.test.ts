import { describe, expect, it, vi } from "vitest";
import { ClipStage } from "./ClipStage";

function fakeScene() {
  const anims = new Map<string, unknown>();
  const textures = new Set<string>();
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
    _anims: anims,
  };
}

describe("ClipStage", () => {
  it("registers a streamed clip once and plays it on any sprite", async () => {
    const scene = fakeScene();
    const stage = new ClipStage(scene as never, {
      fetchJson: async () => ({
        frameDurationMs: 100,
        frames: [{ index: 0 }, { index: 1 }],
      }),
      loadImage: async (_scene, key) => {
        scene.textures.exists(key);
        scene.load.image(key, "x");
      },
    });
    const sprite = { play: vi.fn() };
    const request = { source: "vcmi", assetId: "CPKMAN", group: 2 };

    await stage.play(sprite, request);
    await stage.play(sprite, request);

    expect(scene.anims.create).toHaveBeenCalledTimes(1);
    expect(sprite.play).toHaveBeenCalledTimes(2);
    expect(sprite.play).toHaveBeenCalledWith({ key: "vcmi:CPKMAN:2", repeat: -1 });
  });

  it("plays a one-shot VFX clip without a board-specific loader", async () => {
    const scene = fakeScene();
    const sprite = { play: vi.fn(), once: vi.fn(), destroy: vi.fn() };
    (scene as { add?: unknown }).add = { sprite: vi.fn(() => sprite) };
    const stage = new ClipStage(scene as never, {
      fetchJson: async () => ({ frameDurationMs: 80, frames: [{ index: 0 }] }),
      loadImage: async (_scene, key) => {
        scene.load.image(key, "x");
      },
    });

    await stage.playVfx(12, 24, { source: "keepverse", assetId: "vfx.hit" });

    expect(sprite.play).toHaveBeenCalledWith({ key: "keepverse:vfx.hit:0", repeat: 0 });
  });
});
