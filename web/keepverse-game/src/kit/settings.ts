export interface Settings {
  /** Calm motion: no shake, no hit stop, short fades. Defaults to the system preference. */
  reducedMotion: boolean;
  /** Text size multiplier, 1 to 1.5. */
  textScale: number;
  /** 0 to 1. */
  volume: number;
  /** Loudness of the music against everything else, 0 to 1; 0 is off. */
  music: number;
  /** Scene detail. `low` drops depth of field and halves the shadow map. */
  quality: 'low' | 'high';
  locale: string;
  /** For pictures and tests: time runs as fast as it can, and a scene is only drawn when a tool asks for it. */
  still: boolean;
  /** Layers to leave out, by name. */
  off: readonly string[];
}

export const defaultSettings = (): Settings => ({
  reducedMotion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  textScale: 1, volume: 0.8, music: 0.7, quality: 'high', locale: 'en', still: false, off: [],
});
