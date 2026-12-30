/** Wire shapes of `GET /api/legion/units` and `POST /api/legion/battle` (server-owned). */

export type LegionUnitView = {
  id: string;
  name: string;
  tier: number;
  role: string;
  size: string;
  flying: boolean;
  speed: number;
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
