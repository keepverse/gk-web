/**
 * Motion gate (W4/T4.1): the ONE place animation speed and reduced-motion live.
 * Every tween duration and playback delay in the battlefield routes through here,
 * so the settings toggle collapses all juice to instant state change at once —
 * no per-effect flags (audit: "settings that don't work" anti-pattern).
 * Persisted in localStorage; defaults are full motion at 1x.
 */
export type MotionSettings = {
  /** Playback speed multiplier for tweens and outcome settle beats. */
  speed: 0.5 | 1 | 2;
  /** When true, all motion collapses: steps apply instantly, no shake/hit-stop. */
  reducedMotion: boolean;
  /** T4.3: gently centre the camera when the newly active stack is off-screen. */
  centreOnActive: boolean;
};

const KEY = "legion-motion-settings-v1";
const DEFAULTS: MotionSettings = { speed: 1, reducedMotion: false, centreOnActive: true };

let current: MotionSettings = load();

function load(): MotionSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<MotionSettings>;
    return {
      speed: parsed.speed === 0.5 || parsed.speed === 2 ? parsed.speed : 1,
      reducedMotion: parsed.reducedMotion === true,
      centreOnActive: parsed.centreOnActive !== false,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

const listeners = new Set<(s: MotionSettings) => void>();

export function getMotionSettings(): MotionSettings {
  return current;
}

export function setMotionSettings(patch: Partial<MotionSettings>): MotionSettings {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage unavailable (private mode): settings live for the session only.
  }
  for (const fn of listeners) fn(current);
  return current;
}

export function onMotionSettingsChange(fn: (s: MotionSettings) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Duration scaled for a base tween (ms). Reduced motion => instant (0). */
export function motionDuration(baseMs: number): number {
  if (current.reducedMotion) return 0;
  return Math.round(baseMs / current.speed);
}

/** Settle beat between playback outcomes (ms). */
export function motionSettle(baseMs: number): number {
  return motionDuration(baseMs);
}

/** Shake magnitude scaled to impact share (0..1); 0 under reduced motion. */
export function motionShake(share: number): number {
  if (current.reducedMotion) return 0;
  return Math.min(1, Math.max(0, share)) * (current.speed === 0.5 ? 0.6 : 1);
}
