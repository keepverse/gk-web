import { useCallback, useEffect, useRef, useState } from "react";
import { msg } from "@lingui/macro";
import { useLingui } from "@lingui/react";
import { StageHost, useStageMountGuard } from "@/shell/stageHost";
import { createGame } from "@/game/createGame";
import { destroyGame } from "@/game/destroyGame";
import { resolveUnitAssets, type StreamCatalogCreature } from "./artMapping";
import type { LegionLegalView, LegionSessionView, LegionUnitView } from "./legionTypes";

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
  const [logOpen, setLogOpen] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    fetch("/api/legion/units?pack=fantasy")
      .then(async (r) => {
        if (!r.ok) throw new Error(`units ${r.status}`);
        setUnits((await r.json()) as LegionUnitView[]);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  // Streamed art catalog (asset-stream service via the server proxy): when the VCMI
  // client is running its catalog maps each pack-declared artCreature to a live
  // animation; when it is not, the fetch fails silently and placeholders remain.
  const [catalogCreatures, setCatalogCreatures] = useState<StreamCatalogCreature[]>([]);
  useEffect(() => {
    fetch("/assets/vcmi/catalog")
      .then(async (r) => {
        if (!r.ok) return;
        const body = (await r.json()) as { creatures?: StreamCatalogCreature[] };
        setCatalogCreatures(body.creatures ?? []);
      })
      .catch(() => {});
  }, []);

  const [sceneReady, setSceneReady] = useState(false);
  useEffect(() => {
    if (catalogCreatures.length === 0 || units.length === 0 || !sceneReady) return;
    const assets = resolveUnitAssets(units, catalogCreatures);
    if (Object.keys(assets).length === 0) return;
    const game = gameRef.current;
    if (!game) return;
    const scene =
      (game.registry.get("legionBattlefieldScene") as
        | { attachStreamedArt?: (a: Record<string, string>) => void }
        | undefined) ?? getBattlefieldScene();
    if (scene?.attachStreamedArt) {
      scene.attachStreamedArt(assets);
    } else {
      // Scene not created yet: the scene picks this up in create().
      game.registry.set("legionAssetsByUnit", assets);
    }
  }, [catalogCreatures, units, sceneReady]);

  // Streamed battlefield background (pack-declared raw path via the asset proxy):
  // swapped in when the stream answers, procedural ground remains otherwise.
  useEffect(() => {
    if (!sceneReady) return;
    fetch("/api/legion/battlefield?pack=fantasy")
      .then(async (r) => {
        if (!r.ok) return;
        const body = (await r.json()) as { background?: string | null };
        if (body.background) {
          const url = `/assets/vcmi/raw/${body.background}`;
          const scene = getBattlefieldScene();
          if (scene?.setBackdropFromUrl) await scene.setBackdropFromUrl(url);
          else gameRef.current?.registry.set("legionBackdropUrl", url);
        }
      })
      .catch(() => {});
  }, [sceneReady]);

  const [gridMode, setGridModeState] = useState<"hidden" | "interactive" | "tactical">("hidden");
  const [selectedHex, setSelectedHex] = useState<{ x: number; y: number } | null>(null);

  // Battlefield foundation (Layer 1, M2/M3): one Phaser game for the stage's life —
  // mounted on entry, destroyed on unmount. Session steps never recreate it.
  const getBattlefieldScene = () =>
    gameRef.current
      ? (gameRef.current.scene.getScene("legion-battlefield") as unknown as {
          syncActors: (actors: unknown[], selectedKey: string | null, activeKey?: string | null) => void;
          setGridMode: (m: "hidden" | "interactive" | "tactical") => void;
          showLegal: (
            moves: { x: number; y: number }[],
            targetCells: { x: number; y: number }[][],
            activeHead: { x: number; y: number } | null,
          ) => void;
          attachStreamedArt?: (assetsByUnit: Record<string, string>) => void;
          setBackdropFromUrl?: (url: string) => Promise<void>;
        })
      : null;

  const mountBattlefield = useCallback(async (archetypes: LegionUnitView[]) => {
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
    setSceneReady(true);
    game.registry.set("onHexSelected", (h: { x: number; y: number } | null) => setSelectedHex(h));
    game.scene.start("legion-battlefield", {
      archetypes: archetypes.map((u) => ({ id: u.id, tier: u.tier, role: u.role, flying: u.flying })),
    });
  }, []);

  // Mount once the pack's unit data is in (archetype textures generate from it).
  useEffect(() => {
    if (units.length > 0) void mountBattlefield(units);
  }, [units, mountBattlefield]);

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

  const sessionRef = useRef<LegionSessionView | null>(null);

  const syncSceneActors = useCallback((state: LegionSessionView, selected: string | null) => {
    const scene = getBattlefieldScene();
    if (!scene) return;
    const presetCount = (key: string) => {
      const [side, idx] = key.split(":");
      const army = side === "squad" ? PRESET.squad : PRESET.wave;
      return army[Number(idx)]?.count ?? 1;
    };
    scene.syncActors?.(
      state.actors.map((a) => {
        const def = units.find((u) => u.id === a.unitId);
        return {
          ...a,
          footprint: a.footprint.map((h) => ({ x: h.col, y: h.row })),
          tier: def?.tier ?? 1,
          role: def?.role ?? "melee",
          maxHp: Math.max(1, presetCount(a.key) * (def?.hp ?? 1)),
        };
      }),
      selected,
      state.activeKey,
    );
  }, [units]);

  const applyState = useCallback(async (next: LegionSessionView) => {
    sessionRef.current = next;
    setSession(next);
    setSelectedKey(next.activeKey);
    syncSceneActors(next, next.activeKey);
    // Group B v1: legal destinations/targets come from the server every activation;
    // the scene only draws them (path preview runs over the server's reachable set).
    if (!next.isFinished) {
      try {
        const r = await fetch(`/api/legion/sessions/${next.sessionId}/legal`);
        if (r.ok) {
          const legal = (await r.json()) as LegionLegalView;
          const scene = getBattlefieldScene();
          const byKeyNow = new Map(next.actors.map((a) => [a.key, a]));
          const active = next.activeKey ? byKeyNow.get(next.activeKey) : undefined;
          scene?.showLegal(
            legal.moves.map((m) => ({ x: m.col, y: m.row })),
            legal.targets.map((t) => (byKeyNow.get(t.targetKey)?.footprint ?? []).map((h) => ({ x: h.col, y: h.row }))),
            active?.footprint[0] ? { x: active.footprint[0].col, y: active.footprint[0].row } : null,
          );
        }
      } catch {
        // Legal surface is additive: a failed fetch leaves the last drawn layer;
        // the next snapshot retries. The battle itself never depends on this call.
      }
    }
  }, [syncSceneActors]);

  // If the battlefield mounts after the first snapshot (units load gating), replay it.
  useEffect(() => {
    if (units.length > 0 && sessionRef.current) {
      syncSceneActors(sessionRef.current, sessionRef.current.activeKey);
    }
  }, [units, syncSceneActors]);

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

  // Selection ring follows roster/chip clicks, not only activations.
  useEffect(() => {
    if (session && selectedKey) syncSceneActors(session, selectedKey);
  }, [selectedKey, session, syncSceneActors]);

  const inspected = session ? byKey.get(selectedKey ?? session.activeKey ?? "") : undefined;
  const inspectedDef = inspected ? units.find((u) => u.id === inspected.unitId) : undefined;

  return (
    <StageHost>
      {/* Full-viewport composition: the battlefield canvas fills the stage; every HUD
          element is an overlay layer above it (show/hide independent), never a block
          in page flow. The camera moves inside the canvas — layout never reflows. */}
      <div className="relative h-dvh w-dvw overflow-hidden">
        <div
          ref={parentRef}
          data-testid="legion-battle-canvas"
          className="absolute inset-0 overflow-hidden bg-soil"
        />

        <div className="pointer-events-none absolute inset-0">
          {/* Top-left: title + round/active */}
          <div className="pointer-events-auto absolute left-3 top-3 max-w-sm rounded-md border border-amber-200/30 bg-black/55 p-3 shadow-xl backdrop-blur-sm">
            <h1 className="text-lg text-amber-100">{_(msg`Legion Battle (fantasy pack)`)}</h1>
            <p className="mt-1 text-xs text-amber-100/70">
              {units.map((u) => `${u.name} t${u.tier} ${u.role} spd${u.speed}`).join(" | ")}
            </p>
            {session !== null && (
              <p className="mt-2 text-sm text-amber-50">
                {_(msg`Round`)} {session.round}
                {" · "}
                {session.isFinished
                  ? `${_(msg`Victor`)}: ${session.victorSide ?? "stalemate"}`
                  : `${_(msg`Active`)}: ${session.activeKey ? actorName(session.activeKey) : ""}`}
              </p>
            )}
            {session === null && (
              <button
                type="button"
                onClick={() => void startBattle()}
                disabled={busy || units.length === 0}
                className="mt-2 rounded-sm border border-amber-200/40 bg-amber-900/60 px-3 py-1 text-sm text-amber-50 hover:bg-amber-800/70 disabled:opacity-40"
              >
                {_(msg`Start battle`)}
              </button>
            )}
            {error !== null && (
              <p role="alert" className="mt-2 text-sm text-red-300">
                {error}
              </p>
            )}
          </div>

          {/* Top-center: turn-order strip */}
          {session !== null && (
            <div
              className="pointer-events-auto absolute left-1/2 top-3 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-md border border-amber-200/30 bg-black/55 px-2 py-1.5 shadow-xl backdrop-blur-sm"
              data-testid="legion-turn-strip"
            >
              {session.queueKeys.map((key) => {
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
                        ? "border-amber-300 bg-amber-500/70 text-black"
                        : "border-amber-200/30 text-amber-100/80"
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
                    className="rounded-sm border border-amber-200/20 px-2 py-1 text-xs text-amber-100/40"
                  >
                    {a ? `${unitName(a.unitId)} x${a.unitsRemaining}` : key}
                  </span>
                );
              })}
            </div>
          )}

          {/* Left/right: army rosters */}
          {session !== null &&
            (["squad", "wave"] as const).map((side) => (
              <div
                key={side}
                data-testid={`legion-roster-${side}`}
                className={`pointer-events-auto absolute top-1/3 w-52 -translate-y-1/2 rounded-md border border-amber-200/30 bg-black/55 p-2 shadow-xl backdrop-blur-sm ${
                  side === "squad" ? "left-3" : "right-3"
                }`}
              >
                <h2 className="mb-1 text-sm capitalize text-amber-100">{side}</h2>
                <ul className="flex flex-col gap-1">
                  {roster(side).map((a) => (
                    <li key={a.key}>
                      <button
                        type="button"
                        onClick={() => setSelectedKey(a.key)}
                        className={`w-full rounded-sm border px-2 py-1 text-left text-xs ${
                          a.key === selectedKey
                            ? "border-amber-300 bg-amber-500/70 text-black"
                            : "border-amber-200/25 text-amber-100/85"
                        } ${a.survived ? "" : "line-through opacity-50"}`}
                      >
                        {unitName(a.unitId)} — x{a.unitsRemaining} · {a.hpRemaining} HP
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

          {/* Bottom-center: inspector for the selected stack (band stats from pack data) */}
          {session !== null && inspected && inspectedDef && (
            <div
              data-testid="legion-inspector"
              className="pointer-events-auto absolute bottom-3 left-1/2 w-96 max-w-[90vw] -translate-x-1/2 rounded-md border border-amber-200/30 bg-black/55 p-2 text-xs text-amber-100/90 shadow-xl backdrop-blur-sm"
            >
              <div className="text-sm text-amber-50">
                {inspectedDef.name} · tier {inspectedDef.tier} · {inspectedDef.role}
                {inspectedDef.flying ? " · flying" : ""} · {inspectedDef.size}
              </div>
              <div className="mt-1 font-mono">
                HP/unit {inspectedDef.hp ?? "?"} · ATK {inspectedDef.attack ?? "?"} · DEF{" "}
                {inspectedDef.defense ?? "?"} · DMG {inspectedDef.damageMin ?? "?"}–
                {inspectedDef.damageMax ?? "?"} · SPD {inspectedDef.speed}
                {inspectedDef.role === "ranged" ? ` · shots ${inspectedDef.shots ?? "?"}` : ""}
                {" · "}retaliation x{inspectedDef.retaliationCount ?? 1}
              </div>
              <div className="mt-1">
                {_(msg`Alive`)}: {inspected.unitsRemaining} · {inspected.hpRemaining} HP
                {(inspectedDef.abilities ?? []).length > 0 && (
                  <> · abilities: {(inspectedDef.abilities ?? []).map((a) => a.split(".").pop()).join(", ")}</>
                )}
              </div>
            </div>
          )}

          {/* Center: victory report when finished */}
          {session !== null && session.isFinished && (
            <div
              data-testid="legion-victory"
              className="pointer-events-auto absolute left-1/2 top-1/2 w-96 max-w-[90vw] -translate-x-1/2 -translate-y-1/2 rounded-md border border-amber-300/50 bg-black/70 p-4 text-center shadow-2xl backdrop-blur-sm"
            >
              <div className="text-xl text-amber-100">
                {_(msg`Victor`)}: {session.victorSide ?? "stalemate"}
              </div>
              <div className="mt-1 text-sm text-amber-100/80">
                {_(msg`Rounds`)} {session.round}
              </div>
              <ul className="mt-2 text-left font-mono text-xs text-amber-100/80">
                {session.actors.map((a) => (
                  <li key={a.key}>
                    {unitName(a.unitId)} — {a.survived ? `x${a.unitsRemaining} alive` : "destroyed"}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => void startBattle()}
                className="mt-3 rounded-sm border border-amber-200/40 bg-amber-900/60 px-3 py-1 text-sm text-amber-50 hover:bg-amber-800/70"
              >
                {_(msg`New battle`)}
              </button>
            </div>
          )}

          {/* Bottom-left: actions of the active stack, from pack data */}
          {session !== null && !session.isFinished && (
            <div className="pointer-events-auto absolute bottom-3 left-3 flex gap-2 rounded-md border border-amber-200/30 bg-black/55 p-2 shadow-xl backdrop-blur-sm">
              {(units.find((u) => u.id === byKey.get(session.activeKey ?? "")?.unitId)?.actions ?? []).map((def) => (
                <button
                  key={def.id}
                  type="button"
                  data-testid={`legion-action-${def.id}`}
                  disabled={busy}
                  onClick={() => void step(def.id)}
                  className="rounded-sm border border-amber-200/40 bg-amber-900/60 px-3 py-1.5 text-sm text-amber-50 hover:bg-amber-800/70 disabled:opacity-40"
                >
                  {def.name}
                </button>
              ))}
            </div>
          )}

          {/* Bottom-right: grid modes + inspected hex + collapsible log */}
          <div className="pointer-events-auto absolute bottom-3 right-3 flex w-80 flex-col items-end gap-2">
            {helpOpen && (
              <div
                data-testid="legion-help"
                className="w-full rounded-md border border-amber-200/30 bg-black/70 p-3 text-left text-xs text-amber-100/90 shadow-xl backdrop-blur-sm"
              >
                <div>{_(msg`Drag`)}: {_(msg`pan camera`)}</div>
                <div>{_(msg`Wheel`)}: {_(msg`zoom`)}</div>
                <div>{_(msg`Click hex`)}: {_(msg`inspect`)}</div>
                <div>{_(msg`Turn chips / rosters`)}: {_(msg`select stack`)}</div>
                <div>{_(msg`Action buttons`)}: {_(msg`act for the active stack, declared by its pack data`)}</div>
              </div>
            )}
            <div className="flex items-center gap-2 rounded-md border border-amber-200/30 bg-black/55 px-2 py-1.5 shadow-xl backdrop-blur-sm">
              <button
                type="button"
                data-testid="legion-help-toggle"
                onClick={() => setHelpOpen((v) => !v)}
                className="rounded-sm border border-amber-200/30 px-2 py-1 text-xs text-amber-100/80"
              >
                ?
              </button>
              {(["hidden", "interactive", "tactical"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  data-testid={`legion-gridmode-${mode}`}
                  onClick={() => setGridMode(mode)}
                  className={`rounded-sm border px-2 py-1 text-xs ${
                    gridMode === mode
                      ? "border-amber-300 bg-amber-500/70 text-black"
                      : "border-amber-200/30 text-amber-100/80"
                  }`}
                >
                  {mode}
                </button>
              ))}
              <span className="font-mono text-xs text-amber-100/80" data-testid="legion-selected-hex">
                Hex: {selectedHex ? `(${selectedHex.x}, ${selectedHex.y})` : "—"}
              </span>
            </div>
            {session !== null && (
              <div className="w-full rounded-md border border-amber-200/30 bg-black/55 shadow-xl backdrop-blur-sm">
                <button
                  type="button"
                  data-testid="legion-log-toggle"
                  onClick={() => setLogOpen((v) => !v)}
                  className="w-full px-2 py-1 text-left text-xs text-amber-100/80"
                >
                  {logOpen ? "▾" : "▸"} Log
                </button>
                {logOpen && (
                  <ul className="max-h-36 overflow-auto px-2 pb-2 font-mono text-xs text-amber-100/80">
                    {session.log.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </StageHost>
  );
}
