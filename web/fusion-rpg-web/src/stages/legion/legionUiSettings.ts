/**
 * Legion UI settings (W6/T6.3): the persisted display preferences that are not
 * motion — default grid mode for new battles, UI text size, and turn-queue
 * strip visibility (toggled by `Z`, never auto-hidden by battle state).
 * Mirrors motionSettings: single module, localStorage persistence, listeners.
 */
export type GridMode = "hidden" | "interactive" | "tactical";
export type TextSize = "standard" | "large" | "xlarge";

export type LegionUiSettings = {
  /** Grid mode a fresh battle/scene starts in; the bottom-right grid buttons set it. */
  defaultGridMode: GridMode;
  /** HUD text scale (`zoom` on the HUD overlay only; the canvas never scales). */
  textSize: TextSize;
  /** Turn-order strip visibility; player-owned via `Z`, battle state never touches it. */
  queueVisible: boolean;
};

const KEY = "legion-ui-settings-v1";
const DEFAULTS: LegionUiSettings = {
  defaultGridMode: "tactical",
  textSize: "standard",
  queueVisible: true,
};

let current: LegionUiSettings = load();

function load(): LegionUiSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<LegionUiSettings>;
    return {
      defaultGridMode:
        parsed.defaultGridMode === "hidden" ||
        parsed.defaultGridMode === "interactive" ||
        parsed.defaultGridMode === "tactical"
          ? parsed.defaultGridMode
          : DEFAULTS.defaultGridMode,
      textSize:
        parsed.textSize === "large" || parsed.textSize === "xlarge"
          ? parsed.textSize
          : "standard",
      queueVisible: parsed.queueVisible !== false,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

const listeners = new Set<(s: LegionUiSettings) => void>();

export function getUiSettings(): LegionUiSettings {
  return current;
}

export function setUiSettings(patch: Partial<LegionUiSettings>): LegionUiSettings {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage unavailable (private mode): settings live for the session only.
  }
  for (const fn of listeners) fn(current);
  return current;
}

export function onUiSettingsChange(fn: (s: LegionUiSettings) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** HUD overlay zoom for a text-size choice (1 = untouched). */
export function uiTextZoom(textSize: TextSize): number {
  return textSize === "large" ? 1.15 : textSize === "xlarge" ? 1.3 : 1;
}
