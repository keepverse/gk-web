/**
 * One playback stage for every Phaser board.
 * Phaser already owns AnimationManager (`scene.anims`) and Sprite.play.
 * This module is the only place that loads streamed frames and registers clips.
 * Lawn icon loads stay on `requestSceneTexture`; streamed clips stay here.
 */
import { clipFramePath, clipKey, clipPlayPath, type ClipRequest } from "./clip";

export type ClipPlayDescriptor = {
  frameDurationMs?: number;
  frames?: Array<{ index: number; durationMs?: number; href?: string }>;
};

export type ClipSprite = {
  play(key: string | { key: string; repeat?: number }): unknown;
  setTexture?(key: string): unknown;
  once?(event: string, cb: () => void): unknown;
  destroy?(): unknown;
  setPosition?(x: number, y: number): unknown;
};

export type ClipScene = {
  anims: {
    exists(key: string): boolean;
    create(config: { key: string; frames: Array<{ key: string }>; frameRate: number; repeat: number }): unknown;
  };
  textures: { exists(key: string): boolean };
  load: {
    image(key: string, url: string): unknown;
    once?(event: string, cb: (...args: unknown[]) => void): unknown;
    start?(): unknown;
    isLoading?(): boolean;
  };
  add?: {
    sprite(x: number, y: number, texture: string): ClipSprite;
  };
};

export type ClipStageOptions = {
  baseUrl?: string;
  token?: string;
  fetchJson?: (url: string) => Promise<ClipPlayDescriptor>;
  loadImage?: (scene: ClipScene, key: string, url: string) => Promise<void>;
};

function withToken(url: string, token?: string): string {
  if (!token) return url;
  return `${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`;
}

async function defaultFetchJson(url: string): Promise<ClipPlayDescriptor> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`clip_unavailable:${response.status}`);
  return response.json() as Promise<ClipPlayDescriptor>;
}

async function defaultLoadImage(scene: ClipScene, key: string, url: string): Promise<void> {
  if (scene.textures.exists(key)) return;
  await new Promise<void>((resolve, reject) => {
    if (!scene.load.once) {
      scene.load.image(key, url);
      scene.load.start?.();
      resolve();
      return;
    }
    const onReady = () => resolve();
    const onError = (file?: unknown) => {
      const failedKey = file && typeof file === "object" && "key" in file ? String((file as { key: unknown }).key) : key;
      if (failedKey === key) reject(new Error(`clip_frame_failed:${key}`));
    };
    scene.load.once(`filecomplete-image-${key}`, onReady);
    scene.load.once("loaderror", onError);
    scene.load.image(key, url);
    if (!scene.load.isLoading?.()) scene.load.start?.();
  });
}

export class ClipStage {
  private readonly ready = new Map<string, Promise<string>>();
  private readonly failed = new Set<string>();

  constructor(
    private readonly scene: ClipScene,
    private readonly options: ClipStageOptions = {},
  ) {}

  ensure(request: ClipRequest): Promise<string> {
    const key = clipKey(request);
    if (this.failed.has(key)) return Promise.reject(new Error(`clip_failed:${key}`));
    const pending = this.ready.get(key);
    if (pending) return pending;
    const job = this.register(request, key).catch((err) => {
      this.ready.delete(key);
      this.failed.add(key);
      throw err;
    });
    this.ready.set(key, job);
    return job;
  }

  async play(sprite: ClipSprite, request: ClipRequest): Promise<string> {
    const key = await this.ensure(request);
    sprite.play({ key, repeat: request.loop === false ? 0 : -1 });
    return key;
  }

  async playVfx(x: number, y: number, request: ClipRequest): Promise<ClipSprite> {
    if (!this.scene.add?.sprite) throw new Error("clip_vfx_requires_sprite_factory");
    const oneShot = { ...request, loop: false };
    const key = await this.ensure(oneShot);
    const sprite = this.scene.add.sprite(x, y, `${key}:0`);
    sprite.play({ key, repeat: 0 });
    sprite.once?.("animationcomplete", () => sprite.destroy?.());
    return sprite;
  }

  private async register(request: ClipRequest, key: string): Promise<string> {
    if (this.scene.anims.exists(key)) return key;
    const base = (this.options.baseUrl || "").replace(/\/$/, "");
    const fetchJson = this.options.fetchJson || defaultFetchJson;
    const loadImage = this.options.loadImage || defaultLoadImage;
    const descriptor = await fetchJson(withToken(`${base}${clipPlayPath(request)}`, this.options.token));
    const frames = descriptor.frames || [];
    // Frames are independent images — load them concurrently (the stream service
    // serves them in parallel); sequential loading made first attach take seconds.
    const frameKeys: Array<{ key: string }> = await Promise.all(
      frames.map(async (frame) => {
        const frameKey = `${key}:${frame.index}`;
        await loadImage(this.scene, frameKey, withToken(`${base}${clipFramePath(request, frame.index)}`, this.options.token));
        return { key: frameKey };
      }),
    );
    if (frameKeys.length === 0) throw new Error(`clip_empty:${key}`);
    const duration = descriptor.frameDurationMs || frames[0]?.durationMs || 100;
    this.scene.anims.create({
      key,
      frames: frameKeys,
      frameRate: Math.max(1, Math.round(1000 / duration)),
      repeat: -1,
    });
    return key;
  }
}
