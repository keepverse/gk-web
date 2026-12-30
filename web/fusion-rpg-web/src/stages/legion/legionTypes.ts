/** Wire shapes of `GET /api/legion/units` and `POST /api/legion/battle` (server-owned). */

export type LegionActionView = {
  id: string;
  name: string;
  command: string;
};

export type LegionUnitView = {
  id: string;
  name: string;
  tier: number;
  role: string;
  size: string;
  flying: boolean;
  speed: number;
  retaliationCount?: number;
  hp?: number;
  attack?: number;
  defense?: number;
  damageMin?: number;
  damageMax?: number;
  shots?: number;
  abilities?: string[];
  actions?: LegionActionView[];
  /** VCMI creature key this unit is dressed as (streamed art), from pack data. */
  artCreature?: string;
};

export type LegionActorView = {
  key: string;
  side: string;
  unitId: string;
  unitsRemaining: number;
  hpRemaining: number;
  survived: boolean;
  footprint: { col: number; row: number }[];
};

export type LegionBattleView = {
  victorSide: string | null;
  rounds: number;
  log: string[];
  actors: LegionActorView[];
};

/** Live session snapshot (`POST /api/legion/sessions`, `/step`) — HUD Group A feed. */
export type LegionSessionView = {
  sessionId: string;
  round: number;
  activeKey: string | null;
  queueKeys: string[];
  victorSide: string | null;
  isFinished: boolean;
  actors: LegionActorView[];
  log: string[];
};

/** Wire action reference is the pack-declared action id (data-driven) — the stage
 * renders whatever the active unit declares, never a hardcoded vocabulary. */

/** One forecast-bearing legal target (`GET /api/legion/sessions/{id}/legal`, T1.2). */
export type LegionLegalTargetView = {
  targetKey: string;
  delivery: string;
  retaliation: boolean;
  targetUnits: number;
  targetHp: number;
  damageMin?: number;
  damageMax?: number;
  killsMin?: number;
  killsMax?: number;
  retaliationDamageMin?: number;
  retaliationDamageMax?: number;
  hitChanceMilli?: number;
  rangeBand?: string;
  shotsLeft?: number;
};

/** Server legal surface for the active stack (`GET /api/legion/sessions/{id}/legal`). */
export type LegionLegalView = {
  activeKey: string | null;
  moves: { col: number; row: number; cost: number }[];
  targets: LegionLegalTargetView[];
};
