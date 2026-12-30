import { useEffect, useState } from "react";

/**
 * Fantasy legion slice (Wave 6) — dev surface over `POST /api/legion/battle`.
 * The page owns NO rules: it lists the pack's units from the server, posts two fixed
 * armies, and renders the server's own result — final footprints on the 15x11 hex
 * board plus the deterministic battle log. Interactive move-by-move play waits for
 * live battle sessions (battle-engine-ssot roadmap); this page proves the view path.
 */

type LegionUnit = {
  id: string;
  name: string;
  tier: number;
  role: string;
  size: string;
  flying: boolean;
  speed: number;
};

type LegionActor = {
  key: string;
  side: string;
  unitId: string;
  unitsRemaining: number;
  hpRemaining: number;
  survived: boolean;
  footprint: { col: number; row: number }[];
};

type LegionBattle = {
  victorSide: string | null;
  rounds: number;
  log: string[];
  actors: LegionActor[];
};

const PRESET = {
  squad: [
    { unitId: "fantasy.spearman", count: 10 },
    { unitId: "fantasy.bowman", count: 5 },
  ],
  wave: [{ unitId: "fantasy.gryphon", count: 5 }],
  seed: 42,
  pack: "fantasy",
};

function hexPoints(cx: number, cy: number, size: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${cx + size * Math.cos(angle)},${cy + size * Math.sin(angle)}`);
  }
  return pts.join(" ");
}

export function LegionBattlePage() {
  const [units, setUnits] = useState<LegionUnit[]>([]);
  const [battle, setBattle] = useState<LegionBattle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/legion/units?pack=fantasy")
      .then(async (r) => {
        if (!r.ok) throw new Error(`units ${r.status}`);
        setUnits((await r.json()) as LegionUnit[]);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  async function runBattle() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/legion/battle", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(PRESET),
      });
      if (!r.ok) {
        const body = (await r.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `battle ${r.status}`);
      }
      setBattle((await r.json()) as LegionBattle);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const ownerByCell = new Map<string, LegionActor>();
  for (const a of battle?.actors ?? [])
    for (const h of a.footprint) ownerByCell.set(`${h.col},${h.row}`, a);

  const size = 22;
  const width = size * Math.sqrt(3) * 15 + size;
  const height = size * 1.5 * 10 + size * 2;

  return (
    <div>
      <h1>Legion Battle (fantasy pack)</h1>
      <p>
        Units:{" "}
        {units.map((u) => `${u.id} t${u.tier} ${u.role} spd${u.speed}`).join(" | ")}
      </p>
      <button type="button" onClick={runBattle} disabled={busy || units.length === 0}>
        Run preset battle
      </button>
      {error !== null && <p role="alert">{error}</p>}
      {battle !== null && (
        <div>
          <p>
            Victor: {battle.victorSide ?? "stalemate"} · Rounds: {battle.rounds}
          </p>
          <svg width={width} height={height} role="img" aria-label="Legion hex battlefield">
            {Array.from({ length: 11 }, (_, row) =>
              Array.from({ length: 15 }, (_, col) => {
                const cx = size * Math.sqrt(3) * (col + 0.5 * (row & 1)) + size;
                const cy = size * 1.5 * row + size;
                const owner = ownerByCell.get(`${col},${row}`);
                const fill = owner === undefined
                  ? "#1d2733"
                  : owner.side === "squad"
                    ? "#3a6ea5"
                    : "#a53a3a";
                return (
                  <polygon
                    key={`${col},${row}`}
                    points={hexPoints(cx, cy, size - 1.5)}
                    fill={owner !== undefined && !owner.survived ? "#555" : fill}
                    stroke="#0b0f14"
                  />
                );
              }),
            )}
            {(battle.actors ?? []).map((a) => {
              const h = a.footprint[0];
              if (!h) return null;
              const cx = size * Math.sqrt(3) * (h.col + 0.5 * (h.row & 1)) + size;
              const cy = size * 1.5 * h.row + size;
              return (
                <text key={a.key} x={cx} y={cy + 4} textAnchor="middle" fontSize="11" fill="#fff">
                  {a.unitsRemaining}
                </text>
              );
            })}
          </svg>
          <ul>
            {battle.log.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
