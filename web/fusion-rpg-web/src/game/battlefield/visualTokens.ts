/**
 * Single source for legion visual tokens (spec-legion-visual-language.md §3, audit N1).
 * Phaser consumes the hex numbers; React consumes the matching CSS custom properties.
 * Side colours fail contrast as thin strokes on terrain (measured 1.69:1 / 1.11:1) —
 * they are used on dark backing plates only, always with triangle pips.
 */
export const VISUAL_TOKENS = {
  sideAlly: 0x2fa8c9,
  sideEnemy: 0xd84a3a,
  hpAlly: 0x7bd88a,
  hpEnemy: 0xe05c5c,
  stateActive: 0xf2b63d,
  stateInspect: 0xf5f0e1,
  stateIntent: 0xffb347,
  overlayLegal: 0x7bd8ff,
  overlayLegalTarget: 0xff5c5c,
  overlayThreat: 0xb04a8a,
  overlayPath: 0xf5f0e1,
  stateDangerRetaliation: 0xe0483e,
  stateDangerLethal: 0xff3b30,
  rangeNormal: 0x7bd88a,
  rangePenalty: 0xffb347,
  surfacePanel: 0x0b0f14,
  textPrimary: 0xfef3c7,
} as const;

export type VisualTokenName = keyof typeof VISUAL_TOKENS;

/** CSS custom property per token (consumed by the legion stage styles). */
/** CSS declarations for every token, generated from the numbers above (one source). */
export function visualTokenCssDeclarations(): string {
  return (Object.entries(VISUAL_TOKENS) as [VisualTokenName, number][])
    .map(
      ([name, value]) =>
        `${VISUAL_TOKEN_CSS_VARS[name]}: #${value.toString(16).padStart(6, "0")};`,
    )
    .join(" ");
}

/** CSS custom property per token (consumed by the legion stage styles). */
export const VISUAL_TOKEN_CSS_VARS: Record<VisualTokenName, string> = {
  sideAlly: "--side-ally",
  sideEnemy: "--side-enemy",
  hpAlly: "--hp-ally",
  hpEnemy: "--hp-enemy",
  stateActive: "--state-active",
  stateInspect: "--state-inspect",
  stateIntent: "--state-intent",
  overlayLegal: "--overlay-legal",
  overlayLegalTarget: "--overlay-legal-target",
  overlayThreat: "--overlay-threat",
  overlayPath: "--overlay-path",
  stateDangerRetaliation: "--state-danger-retaliation",
  stateDangerLethal: "--state-danger-lethal",
  rangeNormal: "--range-normal",
  rangePenalty: "--range-penalty",
  surfacePanel: "--surface-panel",
  textPrimary: "--text-primary",
};
