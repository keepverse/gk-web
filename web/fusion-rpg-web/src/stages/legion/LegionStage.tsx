import { useCallback, useEffect, useRef, useState } from "react";
import { msg } from "@lingui/macro";
import { useLingui } from "@lingui/react";
import { StageHost, useStageMountGuard } from "@/shell/stageHost";
import { createGame } from "@/game/createGame";
import { destroyGame } from "@/game/destroyGame";
import { legionBoardPixelSize } from "./hexLayout";
import type { LegionBattleView, LegionUnitView } from "./legionTypes";

/**
 * The legion stage — `#/legion-battle`. Keepverse's own army-battle surface:
 * the server owns every rule (catalog, hex board, stack combat); this stage lists
 * the pack's units, posts a preset battle and renders the result's footprints on a
 * Phaser hex board. No Studio/Marinara/VCMI surface is involved anywhere on this path.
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
  const [battle, setBattle] = useState<LegionBattleView | null>(null);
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

  const mountScene = useCallback(async (result: LegionBattleView) => {
    const parent = parentRef.current;
    if (!parent) return;
    const previous = gameRef.current;
    if (previous) {
      gameRef.current = null;
      await destroyGame({ game: previous, sceneKey: "legion-battle", emitDestroyed: () => {}, generation: generationRef.current });
    }
    parent.replaceChildren();
    // Lazy: Phaser (and the scene class extending it) only loads when a battle is
    // actually run — the same discipline the lawn stage uses for its game chunk.
    const { LegionBattleScene } = await import("./LegionBattleScene");
    const { width, height } = legionBoardPixelSize();
    const game = createGame({
      parent,
      scenes: [LegionBattleScene],
      generation: generationRef.current++,
      width,
      height,
      backgroundColor: "#0b0f14",
    });
    gameRef.current = game;
    game.scene.start("legion-battle", { actors: result.actors });
  }, []);

  useEffect(() => {
    return () => {
      const game = gameRef.current;
      gameRef.current = null;
      if (game) {
        void destroyGame({ game, sceneKey: "legion-battle", emitDestroyed: () => {}, generation: generationRef.current });
      }
    };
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
      const result = (await r.json()) as LegionBattleView;
      setBattle(result);
      await mountScene(result);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <StageHost>
      <div className="flex h-full w-full flex-col gap-2 overflow-auto p-3">
        <h1 className="text-lg text-text">{_(msg`Legion Battle (fantasy pack)`)}</h1>
        <p className="text-sm text-muted">
          {units.map((u) => `${u.id} t${u.tier} ${u.role} spd${u.speed}`).join(" | ")}
        </p>
        <button
          type="button"
          onClick={() => void runBattle()}
          disabled={busy || units.length === 0}
          className="w-fit rounded-sm border border-border px-3 py-1 text-sm text-text hover:bg-panel disabled:opacity-40"
        >
          {_(msg`Run preset battle`)}
        </button>
        {error !== null && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        {battle !== null && (
          <p className="text-sm text-text">
            {_(msg`Victor`)}: {battle.victorSide ?? "stalemate"} · {_(msg`Rounds`)}: {battle.rounds}
          </p>
        )}
        <div
          ref={parentRef}
          data-testid="legion-battle-canvas"
          className="min-h-[320px] w-full overflow-hidden rounded-sm border border-border bg-soil"
        />
        {battle !== null && (
          <ul className="font-mono text-xs text-muted">
            {battle.log.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        )}
      </div>
    </StageHost>
  );
}
