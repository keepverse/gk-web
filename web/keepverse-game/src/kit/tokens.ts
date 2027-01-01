/** Every colour, depth, duration, size and loudness of the game, in one place. */

export const colour = {
  paper: '#f2e4c8', paperLight: '#fdf5e3', paperShade: '#cfb78c', paperDark: '#8d7350',
  ink: '#1b1830', inkSoft: '#564d63', night: '#100e20', desk: '#2b1a1c',
  gold: '#e3a72c', goldLight: '#ffe08a', goldDeep: '#8f5b0e',
  warband: '#1b8577', warbandDeep: '#0c4a48', enemy: '#a52a48', enemyDeep: '#5c1230',
  good: '#2c7d4f', bad: '#a52a48',
} as const;
export type Theme = { [K in keyof typeof colour]: string };

/** One flat ink per element. Unknown tags fall back to iron. */
export const element: Readonly<Record<string, { ink: string; glow: string; deep: string }>> = {
  Iron: { ink: '#53647a', glow: '#dfe8f2', deep: '#27313f' },
  Fire: { ink: '#ea4f24', glow: '#ffc04d', deep: '#7d1a14' },
  Frost: { ink: '#359fce', glow: '#d3f4ff', deep: '#134a74' },
  Storm: { ink: '#7c55dc', glow: '#e5d4ff', deep: '#33206e' },
  Guard: { ink: '#c98d17', glow: '#ffe9a8', deep: '#6b430a' },
  Order: { ink: '#1b8577', glow: '#bff3e2', deep: '#0c4a48' },
};
export const elementOf = (tags: readonly string[]) => {
  for (const tag of ['Fire', 'Frost', 'Storm', 'Guard', 'Order']) if (tags.includes(tag)) return element[tag]!;
  return element.Iron!;
};

/** Stacking of the page layers, back to front. The 3D layers sit inside `scene`. */
export const depth = { scene: 0, hud: 10, overlay: 20, tooltip: 30, leaf: 40 } as const;

/** Milliseconds. */
export const motion = {
  tick: 90, quick: 160, step: 210, turn: 420, unfold: 900, pageTurn: 950, pageFlick: 430, hitStop: 95, heavyStop: 150, linger: 420,
} as const;

export const type = {
  display: '"Grenze Gotisch", "Palatino Linotype", serif',
  text: '"Alegreya Sans", "Segoe UI", sans-serif',
  small: 'calc(var(--rem) * .92)', body: 'calc(var(--rem) * 1.05)', lead: 'calc(var(--rem) * 1.35)',
  title: 'calc(var(--rem) * 2.3)', poster: 'calc(var(--rem) * 5)',
} as const;

export const sound = { master: 0.8, effects: 0.9, ambience: 0.35 } as const;

export function cssVars(theme: Theme): string {
  const kebab = (s: string) => s.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);
  return [
    ...Object.entries(theme).map(([k, v]) => `--${kebab(k)}:${v}`),
    ...Object.entries(element).map(([k, v]) => `--el-${k.toLowerCase()}:${v.ink}`),
    ...Object.entries(depth).map(([k, v]) => `--z-${k}:${v}`),
    ...Object.entries(motion).map(([k, v]) => `--t-${kebab(k)}:${v}ms`),
    ...Object.entries(type).map(([k, v]) => `--type-${k}:${v}`),
  ].join(';');
}
