import { useCallback, useEffect, useRef, useState } from "react";
import { msg } from "@lingui/macro";
import { useLingui } from "@lingui/react";
import { StageHost, useStageMountGuard } from "@/shell/stageHost";
import { createGame } from "@/game/createGame";
import { destroyGame } from "@/game/destroyGame";
import type { LegionSessionView, LegionUnitView } from "./legionTypes";

/**
 * The legion stage — `#/legion-battle`. Keepverse's own army-battle surface.
 *
 * HUD Group A (battle frame): turn-order strip, round indicator, both army rosters,
 * and Attack/Wait/Defend for the active stack — driven live by the server session
 * (`POST /api/legion/sessions` + `/step`). The Phaser scene renders board state only;
 * every rule is decided server-side. `?autostart=1` creates the preset session on
 * load (screenshot/review convenience, no rule difference).
 */
const PRESET = {
  squad: [
    { unitId: "fantasy.spearman", count: 10 },
    { unitId: "fantasy.bowman", count: 5 },
  ],
  wave: [{ unitId: "fantasy.gryphon", count: 5 }],
  seed: 42,
  pack: "fantasy",
};

export function LegionStage() {
  useStageMountGuard("legion-battle");
  const { _ } = useLingui();
  const parentRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<ReturnType<typeof createGame> | null>(null);
  const generationRef = useRef(1);
  const [units, setUnits] = useState<LegionUnitView[]>([]);
  const [session, setSession] = useState<LegionSessionView | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/legion/units?pack=fantasy")
      .then(async (r) => {
        if (!r.ok) throw new Error(`units ${r.status}`);
        setUnits((await r.json()) as LegionUnitView[]);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const [gridMode, setGridModeState] = useState<"hidden" | "interactive" | "tactical">("hidden");
  const [selectedHex, setSelectedHex] = useState<{ x: number; y: number } | null>(null);

  // Battlefield foundation (Layer 1, M2/M3): one Phaser game for the stage's life —
  // mounted on entry, destroyed on unmount. Session steps never recreate it.
  const mountBattlefield = useCallback(async () => {
    const parent = parentRef.current;
    if (!parent || gameRef.current) return;
    // Lazy: Phaser (and the scene class extending it) only loads for this stage —
    // the same discipline the lawn stage uses for its game chunk.
    const { BattlefieldScene } = await import("@/game/battlefield/rendering/BattlefieldScene");
    const previous = gameRef.current;
    if (previous) {
      gameRef.current = null;
      await destroyGame({ game: previous, sceneKey: "legion-battlefield", emitDestroyed: () => {}, generation: generationRef.current });
    }
    parent.replaceChildren();
    const game = createGame({
      parent,
      scenes: [BattlefieldScene],
      generation: generationRef.current++,
      width: parent.clientWidth || 900,
      height: parent.clientHeight || 480,
      backgroundColor: "#0b0f14",
    });
    gameRef.current = game;
    game.registry.set("onHexSelected", (h: { x: number; y: number } | null) => setSelectedHex(h));
  }, []);

  useEffect(() => {
    void mountBattlefield();
  }, [mountBattlefield]);

  const setGridMode = (mode: "hidden" | "interactive" | "tactical") => {
    setGridModeState(mode);
    const game = gameRef.current;
    if (game) {
      (game.scene.getScene("legion-battlefield") as unknown as { setGridMode: (m: typeof mode) => void })
        .setGridMode(mode);
    }
  };

  useEffect(() => {
    return () => {
      const game = gameRef.current;
      gameRef.current = null;
      if (game) {
        void destroyGame({ game, sceneKey: "legion-battlefield", emitDestroyed: () => {}, generation: generationRef.current });
      }
    };
  }, []);

  const applyState = useCallback(async (next: LegionSessionView) => {
    setSession(next);
    setSelectedKey(next.activeKey);
  }, []);

  const startBattle = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/legion/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(PRESET),
      });
      if (!r.ok) {
        const body = (await r.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `session ${r.status}`);
      }
      await applyState((await r.json()) as LegionSessionView);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [applyState]);

  // Screenshot/review convenience: ?autostart=1 opens the preset battle immediately.
  // Hash routing puts the query inside `location.hash` (`#/legion-battle?autostart=1`),
  // so both query strings are checked.
  const autostartRef = useRef(false);
  useEffect(() => {
    if (autostartRef.current) return;
    autostartRef.current = true;
    const hashQuery = window.location.hash.split("?")[1] ?? "";
    if (
      new URLSearchParams(window.location.search).has("autostart") ||
      new URLSearchParams(hashQuery).has("autostart")
    ) {
      void startBattle();
    }
  }, [startBattle]);

  async function step(actionId: string) {
    if (!session || session.isFinished) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/legion/sessions/${session.sessionId}/step`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ actionId }),
      });
      if (!r.ok) {
        const body = (await r.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `step ${r.status}`);
      }
      await applyState((await r.json()) as LegionSessionView);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const byKey = new Map((session?.actors ?? []).map((a) => [a.key, a]));
  // Player-facing names only: internal ids (`fantasy.spearman`, `wave:0`) are engine
  // identifiers and never reach this surface; the pack's display name is the label.
  const unitName = (unitId: string) =>
    units.find((u) => u.id === unitId)?.name ?? unitId.split(".").pop() ?? unitId;
  const actorName = (key: string) => {
    const a = byKey.get(key);
    return a ? unitName(a.unitId) : key;
  };
  const actedKeys = (session?.actors ?? [])
    .filter((a) => a.survived && !(session?.queueKeys ?? []).includes(a.key))
    .map((a) => a.key);
  const roster = (side: string) =>
    (session?.actors ?? []).filter((a) => a.side === side);

  return (
    <StageHost>
      <div className="flex h-full w-full flex-col gap-2 overflow-auto p-3">
        <h1 className="text-lg text-text">{_(msg`Legion Battle (fantasy pack)`)}</h1>
        <p className="text-sm text-muted">
          {units.map((u) => `${u.name} t${u.tier} ${u.role} spd${u.speed}`).join(" | ")}
        </p>

        {session !== null && (
          <>
            {/* Group A: round indicator + turn-order strip */}
            <div className="flex flex-wrap items-center gap-2" data-testid="legion-turn-strip">
              <span className="rounded-sm border border-border px-2 py-1 text-sm text-text">
                {_(msg`Round`)} {session.round}
              </span>
              {session.isFinished ? (
                <span className="text-sm text-text">
                  {_(msg`Victor`)}: {session.victorSide ?? "stalemate"}
                </span>
              ) : (
                <span className="text-sm text-muted">
                  {_(msg`Active`)}: {session.activeKey ? actorName(session.activeKey) : ""}
                </span>
              )}
              <span className="flex flex-wrap items-center gap-1">
                {(session.queueKeys).map((key) => {
                  const a = byKey.get(key);
                  const isActive = key === session.activeKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      data-testid={`legion-turn-chip-${key}`}
                      onClick={() => setSelectedKey(key)}
                      className={`rounded-sm border px-2 py-1 text-xs ${
                        isActive
                          ? "border-lawn-hot bg-lawn text-text"
                          : "border-border text-muted"
                      }`}
                    >
                      {a ? `${unitName(a.unitId)} x${a.unitsRemaining}` : key}
                    </button>
                  );
                })}
                {actedKeys.map((key) => {
                  const a = byKey.get(key);
                  return (
                    <span
                      key={key}
                      data-testid={`legion-turn-done-${key}`}
                      className="rounded-sm border border-border px-2 py-1 text-xs text-muted opacity-50"
                    >
                      {a ? `${unitName(a.unitId)} x${a.unitsRemaining}` : key}
                    </span>
                  );
                })}
              </span>
            </div>

            {/* Group A: army rosters */}
            <div className="flex gap-4">
              {(["squad", "wave"] as const).map((side) => (
                <div key={side} data-testid={`legion-roster-${side}`} className="min-w-44">
                  <h2 className="text-sm text-text">{side}</h2>
                  <ul className="flex flex-col gap-1">
                    {roster(side).map((a) => (
                      <li key={a.key}>
                        <button
                          type="button"
                          onClick={() => setSelectedKey(a.key)}
                          className={`w-full rounded-sm border px-2 py-1 text-left text-xs ${
                            a.key === selectedKey
                              ? "border-lawn-hot bg-lawn text-text"
                              : "border-border text-muted"
                          } ${a.survived ? "" : "opacity-50 line-through"}`}
                        >
                          {unitName(a.unitId)} — x{a.unitsRemaining} · {a.hpRemaining} HP
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Group A: actions for the active stack — rendered from the pack data
                the server returned for that unit, never a hardcoded vocabulary. */}
            {!session.isFinished && (
              <div className="flex gap-2">
                {(units.find((u) => u.id === byKey.get(session.activeKey ?? "")?.unitId)?.actions ?? []).map((def) => (
                  <button
                    key={def.id}
                    type="button"
                    data-testid={`legion-action-${def.id}`}
                    disabled={busy}
                    onClick={() => void step(def.id)}
                    className="rounded-sm border border-border px-3 py-1 text-sm text-text hover:bg-panel disabled:opacity-40"
                  >
                    {def.name}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {session === null && (
          <button
            type="button"
            onClick={() => void startBattle()}
            disabled={busy || units.length === 0}
            className="w-fit rounded-sm border border-border px-3 py-1 text-sm text-text hover:bg-panel disabled:opacity-40"
          >
            {_(msg`Start battle`)}
          </button>
        )}
        {error !== null && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        {/* Battlefield foundation (M3): grid visibility modes + inspected hex — inspection readout only, no rule lives here */}
        <div className="flex flex-wrap items-center gap-2">
          {(["hidden", "interactive", "tactical"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              data-testid={`legion-gridmode-${mode}`}
              onClick={() => setGridMode(mode)}
              className={`rounded-sm border px-2 py-1 text-xs ${
                gridMode === mode ? "border-lawn-hot bg-lawn text-text" : "border-border text-muted"
              }`}
            >
              {mode}
            </button>
          ))}
          <span className="font-mono text-xs text-muted" data-testid="legion-selected-hex">
            Hex: {selectedHex ? `(${selectedHex.x}, ${selectedHex.y})` : "—"}
          </span>
        </div>
        <div
          ref={parentRef}
          data-testid="legion-battle-canvas"
          className="min-h-[320px] w-full overflow-hidden rounded-sm border border-border bg-soil"
        />
        {session !== null && (
          <ul className="font-mono text-xs text-muted">
            {session.log.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        )}
      </div>
    </StageHost>
  );
}
