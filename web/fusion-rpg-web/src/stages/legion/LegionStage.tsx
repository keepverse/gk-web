import { useCallback, useEffect, useRef, useState } from "react";
import { msg } from "@lingui/macro";
import { useLingui } from "@lingui/react";
import { StageHost, useStageMountGuard } from "@/shell/stageHost";
import { createGame } from "@/game/createGame";
import { destroyGame } from "@/game/destroyGame";
import { resolveUnitAssets, type StreamCatalogCreature } from "./artMapping";
import type {
  LegionActionView,
  LegionActorView,
  LegionLegalView,
  LegionSessionView,
  LegionStepEnvelopeView,
  LegionUnitView,
} from "./legionTypes";
import { VISUAL_TOKENS, visualTokenCssDeclarations } from "@/game/battlefield/visualTokens";
import {
  getMotionSettings,
  motionDuration,
  motionSettle,
  onMotionSettingsChange,
  setMotionSettings,
  type MotionSettings,
} from "@/game/battlefield/motionSettings";
import {
  getUiSettings,
  onUiSettingsChange,
  setUiSettings,
  uiTextZoom,
  type GridMode,
  type LegionUiSettings,
} from "./legionUiSettings";
import { snapCursor, type ArrowDirection } from "./cursorSnap";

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

/**
 * SC3 pack-generic control: the stage serves any pack with a legion corpus.
 * `?pack=` in the page URL (search or hash, same places as autostart) selects
 * it; absent means fantasy — the shipped default behaviour is unchanged (the
 * units URL now carries explicit `pack=fantasy`, which the server defaults to).
 * The fantasy PRESET/default-army shortcut only exists for the fantasy pack;
 * other packs field armies through the deployment tray like any player would.
 */
export function resolveLegionPackId(): string {
  try {
    const hashQuery = window.location.hash.split("?")[1] ?? "";
    return (
      new URLSearchParams(window.location.search).get("pack") ||
      new URLSearchParams(hashQuery).get("pack") ||
      "fantasy"
    );
  } catch {
    return "fantasy";
  }
}

/** T5.2 deployment defaults: the preset armies as the enemy preview and the
 * starting selection for the player's own tray (unitId → count, >0 = fielded). */
const DEPLOY_DEFAULTS: Record<string, number> = {
  "fantasy.spearman": 10,
  "fantasy.bowman": 5,
};

export function LegionStage() {
  useStageMountGuard("legion-battle");
  const { _ } = useLingui();
  const packId = useRef(resolveLegionPackId()).current;
  const isFantasyPack = packId === "fantasy";
  const parentRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<ReturnType<typeof createGame> | null>(null);
  const generationRef = useRef(1);
  const [units, setUnits] = useState<LegionUnitView[]>([]);
  const [session, setSession] = useState<LegionSessionView | null>(null);
  // T5.2 deployment tray: chosen counts per unit (0 = not fielded), max 7 stacks.
  const [deployCounts, setDeployCounts] = useState<Record<string, number>>(() =>
    packId === "fantasy" ? { ...DEPLOY_DEFAULTS } : {},
  );
  // T9.5 click-place deployment: the tray stack currently being placed by hand
  // and the chosen heads per squad stack index (absent = default row head).
  const [placingUnitId, setPlacingUnitId] = useState<string | null>(null);
  const [deployHeads, setDeployHeads] = useState<Record<number, { x: number; y: number }>>({});
  const changeDeployCount = (unitId: string, next: number) => {
    setDeployCounts((c) => ({ ...c, [unitId]: next }));
    // Stack indices shift when the fielded set changes: chosen heads reset.
    setDeployHeads({});
    if (next <= 0 && placingUnitId === unitId) setPlacingUnitId(null);
  };
  // Real starting counts of the live session (M2): HP bars and casualty bars must
  // divide by what was actually fielded, never by PRESET lengths.
  const startCountsRef = useRef<Map<string, number>>(new Map());
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [motion, setMotion] = useState<MotionSettings>(() => getMotionSettings());
  useEffect(() => onMotionSettingsChange(setMotion), []);
  const [uiSettings, setUiSettingsState] = useState<LegionUiSettings>(() => getUiSettings());
  useEffect(() => onUiSettingsChange(setUiSettingsState), []);
  // Real container size for the forecast-card flip (T6.3): thresholds derive
  // from this instead of assuming a 1400x1000 viewport.
  const [containerSize, setContainerSize] = useState({ w: 1400, h: 1000 });
  useEffect(() => {
    const el = parentRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      setContainerSize({ w: el.clientWidth || 1400, h: el.clientHeight || 1000 });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    fetch(`/api/legion/units?pack=${packId}`)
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
    fetch(`/api/legion/battlefield?pack=${packId}`)
      .then(async (r) => {
        if (!r.ok) return;
        const body = (await r.json()) as { background?: string | null };
        if (body.background) {
          const url = `/assets/vcmi/${body.background}`;
          const scene = getBattlefieldScene();
          if (scene?.setBackdropFromUrl) await scene.setBackdropFromUrl(url);
          else gameRef.current?.registry.set("legionBackdropUrl", url);
        }
      })
      .catch(() => {});
  }, [sceneReady]);

  const [gridMode, setGridModeState] = useState<GridMode>(() => getUiSettings().defaultGridMode);
  // Targeting chain state (BG3-PC, states spec S2–S6): armed action, locked intent,
  // hover hex, keyboard cursor. Inspect (inspectedKey) is independent of activation focus.
  const [armedActionId, setArmedActionId] = useState<string | null>(null);
  const [intentDest, setIntentDest] = useState<{ x: number; y: number } | null>(null);
  const [intentTargetKey, setIntentTargetKey] = useState<string | null>(null);
  const [hoverHex, setHoverHex] = useState<{ x: number; y: number } | null>(null);
  const [legal, setLegal] = useState<LegionLegalView | null>(null);
  const [kbCursor, setKbCursor] = useState<{ x: number; y: number } | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  // S6 PIN position: forecast card anchor frozen at the moment intent locks (gate M1).
  const [pinnedCardPos, setPinnedCardPos] = useState<{ x: number; y: number } | null>(null);
  const mousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const kbCursorRef = useRef<{ x: number; y: number } | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const lastInspectClick = useRef<{ key: string; at: number } | null>(null);
  const hexClickRef = useRef<(h: { x: number; y: number } | null) => void>(() => {});
  const hexHoverRef = useRef<(h: { x: number; y: number } | null) => void>(() => {});

  // Battlefield foundation (Layer 1, M2/M3): one Phaser game for the stage's life —
  // mounted on entry, destroyed on unmount. Session steps never recreate it.
  const getBattlefieldScene = () =>
    gameRef.current
      ? (gameRef.current.scene.getScene("legion-battlefield") as unknown as {
          syncActors: (actors: unknown[], inspectedKey: string | null, activeKey?: string | null) => void;
          setGridMode: (m: "hidden" | "interactive" | "tactical") => void;
          showLegal: (
            moves: { x: number; y: number }[],
            targetCells: { x: number; y: number }[][],
            activeHead: { x: number; y: number } | null,
          ) => void;
          attachStreamedArt?: (assetsByUnit: Record<string, string>) => void;
          setBackdropFromUrl?: (url: string) => Promise<void>;
          setIntentPlayable?: (hex: { x: number; y: number } | null) => void;
          setApproachPlayable?: (hex: { x: number; y: number } | null) => void;
          setPlayableSelected?: (hex: { x: number; y: number } | null) => void;
          setThreatPlayable?: (cells: { x: number; y: number }[] | null) => void;
          setDeployGhostPlayable?: (hex: { x: number; y: number } | null, valid: boolean) => void;
          playMovementPath?: (
            actorKey: string,
            pathHeads: { x: number; y: number }[],
            delivery: string,
          ) => void;
          isActorOffScreen?: (key: string) => boolean;
          resetBattleState?: () => void;
          centerOnActor?: (key: string) => void;
          hexToScreen?: (hex: { x: number; y: number }) => { x: number; y: number } | null;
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
    game.registry.set("onHexSelected", (h: { x: number; y: number } | null) => hexClickRef.current(h));
    game.registry.set("onHexHovered", (h: { x: number; y: number } | null) => hexHoverRef.current(h));
    game.scene.start("legion-battlefield", {
      archetypes: archetypes.map((u) => ({ id: u.id, tier: u.tier, role: u.role, flying: u.flying })),
      // T6.3: a fresh scene starts in the player's persisted default grid mode.
      gridMode: getUiSettings().defaultGridMode,
    });
  }, []);

  // Mount once the pack's unit data is in (archetype textures generate from it).
  useEffect(() => {
    if (units.length > 0) void mountBattlefield(units);
  }, [units, mountBattlefield]);

  // User picks persist as the default for new battles (T6.3); internal
  // arm-forcing passes persist:false so it never overwrites the player's default.
  const setGridMode = (mode: GridMode, persist = true) => {
    if (persist) setUiSettings({ defaultGridMode: mode });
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
    const presetCount = (key: string) => startCountsRef.current.get(key) ?? 1;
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

  const applyState = useCallback(
    async (next: LegionSessionView, opts?: { deferSceneSync?: boolean }) => {
    sessionRef.current = next;
    setSession(next);
    setInspectedKey(next.activeKey);
    setArmedActionId(null);
    setIntentDest(null);
    setIntentTargetKey(null);
    setPinnedCardPos(null);
    setLegal(null);
    setHint(null);
    setKbCursor(null);
    kbCursorRef.current = null;
    setLogOpen(false);
    if (!opts?.deferSceneSync) syncSceneActors(next, next.activeKey);
    const scene = getBattlefieldScene();
    scene?.setIntentPlayable?.(null);
    scene?.setApproachPlayable?.(null);
    scene?.setPlayableSelected?.(null);
    // Group B v1: legal destinations/targets come from the server every activation;
    // the scene only draws them (path preview runs over the server's reachable set).
    if (!next.isFinished) {
      try {
        const r = await fetch(`/api/legion/sessions/${next.sessionId}/legal`);
        if (r.ok) {
          const legal = (await r.json()) as LegionLegalView;
          setLegal(legal);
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

  // Sequential playback of the server outcome queue (T1.5): each outcome syncs the
  // scene to its own post-step snapshot with a short settle beat, so wave AI
  // activations are watched one by one instead of merged into a final diff.
  const playOutcomes = useCallback(
    async (outcomes: LegionStepEnvelopeView["outcomes"]) => {
      for (const o of outcomes ?? []) {
        if (o.movement) {
          getBattlefieldScene()?.playMovementPath?.(
            o.movement.actorKey,
            o.movement.path.map((h) => ({ x: h.col, y: h.row })),
            o.movement.delivery,
          );
        }
        syncSceneActors(o.state, o.state.activeKey);
        await new Promise((r) => setTimeout(r, motionSettle(420)));
        // T4.3: centre on the new active stack only when it is off-screen and the
        // player is not mid-targeting (armed state was reset by applyState).
        const scene = getBattlefieldScene();
        if (
          getMotionSettings().centreOnActive &&
          o.state.activeKey &&
          scene?.isActorOffScreen?.(o.state.activeKey)
        ) {
          scene.centerOnActor?.(o.state.activeKey);
        }
      }
      if (sessionRef.current) syncSceneActors(sessionRef.current, sessionRef.current.activeKey);
    },
    [syncSceneActors],
  );

  // If the battlefield mounts after the first snapshot (units load gating), replay it.
  useEffect(() => {
    if (units.length > 0 && sessionRef.current) {
      syncSceneActors(sessionRef.current, sessionRef.current.activeKey);
    }
  }, [units, syncSceneActors]);

  // Enemy army: the fantasy scenario preset, or for any other pack the last
  // catalog unit x5 (SC3 control packs field through the same tray contract).
  const waveArmy = isFantasyPack
    ? PRESET.wave
    : units.length > 0
      ? [{ unitId: units[units.length - 1]!.id, count: 5 }]
      : [];

  const startCustomBattle = useCallback(async () => {
    const squad = Object.entries(deployCounts)
      .filter(([, n]) => n > 0)
      .map(([unitId, count]) => ({ unitId, count }));
    if (squad.length === 0 || squad.length > 7) {
      setError("Field 1–7 stacks to start the battle.");
      return;
    }
    // Placement heads: squad stacks down rows 1.. in column 0, wave preview mirrored.
    const placements = [
      ...squad.map((_, i) => ({
        side: "squad",
        stackIndex: i,
        // T9.5: player-chosen head when click-placed, else the default row head.
        head: deployHeads[i] ? { col: deployHeads[i].x, row: deployHeads[i].y } : { col: 0, row: 1 + i },
      })),
      ...waveArmy.map((_, i) => ({ side: "wave", stackIndex: i, head: { col: 14, row: 1 + i } })),
    ];
    setBusy(true);
    setError(null);
    setPlacingUnitId(null);
    try {
      const r = await fetch("/api/legion/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ squad, wave: waveArmy, seed: PRESET.seed, pack: packId, placements }),
      });
      if (!r.ok) {
        const body = (await r.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `session ${r.status}`);
      }
      const env = (await r.json()) as LegionStepEnvelopeView;
      // Start counts come from the REQUEST (exact), not the first snapshot: the
      // endpoint may already have run wave-AI activations before replying.
      startCountsRef.current = new Map<string, number>([
        ...squad.map((s, i) => [`squad:${i}`, s.count] as const),
        ...waveArmy.map((w, i) => [`wave:${i}`, w.count] as const),
      ]);
      getBattlefieldScene()?.resetBattleState?.();
      await applyState(env.state, { deferSceneSync: (env.outcomes?.length ?? 0) > 0 });
      if ((env.state.aiStepsThisCall ?? 0) > 0) setLogOpen(true);
      await playOutcomes(env.outcomes);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [applyState, deployCounts, deployHeads, playOutcomes, waveArmy, packId]);

  const startBattle = useCallback(async () => {
    // The PRESET shortcut is fantasy-pack content; other packs start via the tray.
    if (!isFantasyPack) return;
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
      const env = (await r.json()) as LegionStepEnvelopeView;
      startCountsRef.current = new Map<string, number>([
        ...PRESET.squad.map((s, i) => [`squad:${i}`, s.count] as const),
        ...PRESET.wave.map((w, i) => [`wave:${i}`, w.count] as const),
      ]);
      getBattlefieldScene()?.resetBattleState?.();
      await applyState(env.state, { deferSceneSync: (env.outcomes?.length ?? 0) > 0 });
      if ((env.state.aiStepsThisCall ?? 0) > 0) setLogOpen(true);
      await playOutcomes(env.outcomes);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [applyState, isFantasyPack]);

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

  async function step(
    actionId: string,
    destination?: { x: number; y: number } | null,
    targetKey?: string | null,
  ) {
    if (!session || session.isFinished) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/legion/sessions/${session.sessionId}/step`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          actionId,
          destination: destination ? { col: destination.x, row: destination.y } : null,
          targetKey: targetKey ?? null,
        }),
      });
      if (!r.ok) {
        const body = (await r.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `step ${r.status}`);
      }
      const env = (await r.json()) as LegionStepEnvelopeView;
      await applyState(env.state, { deferSceneSync: (env.outcomes?.length ?? 0) > 0 });
      if ((env.state.aiStepsThisCall ?? 0) > 0) setLogOpen(true);
      await playOutcomes(env.outcomes);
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
    if (session && inspectedKey) syncSceneActors(session, inspectedKey);
  }, [inspectedKey, session, syncSceneActors]);

  const inspected = session ? byKey.get(inspectedKey ?? session.activeKey ?? "") : undefined;
  const inspectedDef = inspected ? units.find((u) => u.id === inspected.unitId) : undefined;

  // --- Targeting chain (T1.3): pick unit (focus/inspect split) → pick action → pick
  // target → intent lock → confirm. All legality comes from the server legal surface;
  // this layer only previews and forwards the player's chosen intent. ---
  const activeActor = session?.activeKey ? byKey.get(session.activeKey) : undefined;
  const activeDef = activeActor ? units.find((u) => u.id === activeActor.unitId) : undefined;
  const activeActions = activeDef?.actions ?? [];
  const armedDef = activeActions.find((d) => d.id === armedActionId);

  const toAxial = (c: { x: number; y: number }) => ({ q: c.x - ((c.y - (c.y & 1)) / 2), r: c.y });
  const toOffset = (q: number, r: number) => ({ x: q + ((r - (r & 1)) / 2), y: r });
  const hexDist = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const A = toAxial(a);
    const B = toAxial(b);
    const dq = A.q - B.q;
    const dr = A.r - B.r;
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
  };
  const stackAt = (hex: { x: number; y: number } | null) =>
    hex && session
      ? (session.actors.find((a) =>
          a.footprint.some((f) => f.col === hex.x && f.row === hex.y))?.key ?? null)
      : null;
  const footprintCellsOf = (
    head: { x: number; y: number },
    unitDef: LegionUnitView | undefined,
    side: string,
  ) => {
    const cells = [head];
    if (unitDef?.size === "double") {
      const a = toAxial(head);
      const dirQ = side === "squad" ? 1 : -1;
      cells.push(toOffset(a.q + dirQ, a.r));
    }
    return cells;
  };
  // T9.5 deployment validity (mirrors the server T5.1 contract for preview only):
  // whole footprint inside the squad two columns (cols 0..1), on-board, and free
  // of every other stack's chosen/default head footprint.
  const deploySquadIdsNow = () =>
    Object.entries(deployCounts)
      .filter(([, n]) => n > 0)
      .map(([unitId]) => unitId);
  const isDeployHexValid = (hex: { x: number; y: number }, unitId: string) => {
    const def = units.find((u) => u.id === unitId);
    const cells = footprintCellsOf(hex, def, "squad");
    if (cells.some((c) => c.x < 0 || c.x > 1 || c.y < 0 || c.y > 10)) return false;
    const ids = deploySquadIdsNow();
    const selfIdx = ids.indexOf(unitId);
    const occupied = new Set<string>();
    ids.forEach((id, j) => {
      if (j === selfIdx) return;
      const h = deployHeads[j] ?? { x: 0, y: 1 + j };
      for (const c of footprintCellsOf(h, units.find((u) => u.id === id), "squad")) {
        occupied.add(`${c.x},${c.y}`);
      }
    });
    return !cells.some((c) => occupied.has(`${c.x},${c.y}`));
  };
  const approachFor = (targetKey: string) => {
    const target = byKey.get(targetKey);
    if (!target || !legal || !activeActor) return null;
    const targetCells = target.footprint.map((f) => ({ x: f.col, y: f.row }));
    for (const m of legal.moves) {
      const head = { x: m.col, y: m.row };
      const cells = footprintCellsOf(head, activeDef, activeActor.side);
      if (cells.some((c) => targetCells.some((t) => t.x === c.x && t.y === c.y))) continue;
      if (cells.some((c) => targetCells.some((t) => hexDist(c, t) <= 1))) return head;
    }
    return null;
  };
  const hoveredTarget =
    hoverHex && legal
      ? (legal.targets.find((t) => t.targetKey === stackAt(hoverHex)) ?? null)
      : null;
  // S6 forecast PIN: once intent is locked on a target, its forecast stays pinned
  // even if the pointer leaves (states spec §2 forecast row).
  const pinnedTarget =
    intentTargetKey && legal
      ? (legal.targets.find((t) => t.targetKey === intentTargetKey) ?? null)
      : null;
  const forecastTarget = pinnedTarget ?? hoveredTarget;
  // T2.1 movement drain: cost of the hovered (or intent-locked) destination from the
  // server legal surface; melee approach cost when hovering a strikeable enemy.
  const hoveredMoveCost = (() => {
    if (!legal) return null;
    const locked = intentDest ?? null;
    if (locked) {
      const m = legal.moves.find((x) => x.col === locked.x && x.row === locked.y);
      if (m) return m.cost;
    }
    if (hoverHex) {
      const m = legal.moves.find((x) => x.col === hoverHex.x && x.row === hoverHex.y);
      if (m) return m.cost;
    }
    if (armedDef?.command === "attack" && hoveredTarget && hoveredTarget.delivery !== "ranged") {
      const ap = approachFor(hoveredTarget.targetKey);
      if (ap) {
        const m = legal.moves.find((x) => x.col === ap.x && x.row === ap.y);
        if (m) return m.cost;
      }
    }
    return null;
  })();
  // Waited/defended this round, matched on the RAW actor key in this round's log
  // lines (display names collide when two stacks share a unit kind — gate M2).
  const stanceOf = (key: string) => {
    if (!session) return null;
    const lines = session.log.filter((l) => l.startsWith(`r${session.round} `));
    if (lines.some((l) => l.includes(`${key} defends`))) return "⛨";
    if (lines.some((l) => l.includes(`${key} waits`))) return "⌛";
    return null;
  };

  const applyIntent = (
    dest: { x: number; y: number } | null,
    target: string | null,
    source: "mouse" | "keyboard" = "mouse",
  ) => {
    setIntentDest(dest);
    setIntentTargetKey(target);
    if (!target) {
      setPinnedCardPos(null);
    } else if (source === "keyboard") {
      // Keyboard lock has no pointer position: anchor to the locked hex on screen.
      const kbHex = kbCursorRef.current;
      const sceneForAnchor = getBattlefieldScene();
      const screenPos =
        kbHex && sceneForAnchor?.hexToScreen ? sceneForAnchor.hexToScreen(kbHex) : null;
      setPinnedCardPos(screenPos ?? { ...mousePosRef.current });
    } else {
      setPinnedCardPos({ ...mousePosRef.current });
    }
    const scene = getBattlefieldScene();
    scene?.setIntentPlayable?.(dest);
    if (!target) scene?.setApproachPlayable?.(null);
  };
  const commitIntent = () => {
    if (!armedActionId || busy) return;
    void step(armedActionId, intentDest, intentTargetKey);
  };
  const armAction = (def: LegionActionView) => {
    if (!session || session.isFinished || busy) return;
    if (def.command === "wait" || def.command === "defend") {
      // One-click activation commands (task T1.4): no target exists to preview.
      if (armedActionId === def.id) return;
      void step(def.id);
      return;
    }
    if (armedActionId === def.id) return;
    setArmedActionId(def.id);
    applyIntent(null, null);
    setHint(
      def.command === "move"
        ? "Move armed — click a highlighted hex to lock, click again or Enter to move"
        : def.command === "attack"
          ? "Attack armed — hover a target to preview, click to lock, click again or Enter to strike"
          : `${def.name} armed — click ${def.name} again or press Enter to confirm`,
    );
  };
  const cancelOneStep = () => {
    if (!session && placingUnitId) {
      setPlacingUnitId(null);
      setHint(null);
    } else if (intentDest || intentTargetKey) {
      applyIntent(null, null);
      setHint("Intent cancelled — pick a target or press Esc to disarm");
    } else if (armedActionId) {
      setArmedActionId(null);
      setHint(null);
    } else {
      setKbCursor(null);
      kbCursorRef.current = null;
      getBattlefieldScene()?.setPlayableSelected?.(null);
    }
  };

  const handleHexClick = (
    hex: { x: number; y: number } | null,
    source: "mouse" | "keyboard" = "mouse",
  ) => {
    if (!hex) return;
    // T9.5 deployment click-place: before any session exists, a click sets the
    // placing stack's head when the ghost says valid; invalid clicks refuse by
    // hint and change nothing (server re-validates at Start regardless).
    if (!session && placingUnitId) {
      if (busy) return;
      if (isDeployHexValid(hex, placingUnitId)) {
        const idx = deploySquadIdsNow().indexOf(placingUnitId);
        if (idx >= 0) setDeployHeads((h) => ({ ...h, [idx]: hex }));
        setPlacingUnitId(null);
        setHint(null);
        // Clear the keyboard cursor too: a stale cursor would swallow the next
        // Enter (meant for Start/the pick button) as a no-op lock (W9 MINOR-1).
        setKbCursor(null);
        kbCursorRef.current = null;
        getBattlefieldScene()?.setPlayableSelected?.(null);
      } else {
        nope("Can't deploy there — pick a free hex in the two left columns");
      }
      return;
    }
    if (!session || session.isFinished || busy) return;
    const key = stackAt(hex);
    if (armedDef) {
      if (armedDef.command === "move") {
        const mv = legal?.moves.find((m) => m.col === hex.x && m.row === hex.y);
        if (!mv) {
          nope("Out of reach — pick a highlighted hex");
          return;
        }
        if (intentDest && intentDest.x === hex.x && intentDest.y === hex.y) commitIntent();
        else applyIntent(hex, null);
        return;
      }
      if (armedDef.command === "attack" && key) {
        const t = legal?.targets.find((x) => x.targetKey === key);
        if (!t) {
          nope("Not a legal target from here");
          return;
        }
        if (t.delivery === "ranged") {
          if (intentTargetKey === key) commitIntent();
          else applyIntent(null, key, source);
          return;
        }
        const approach = approachFor(key);
        if (!approach) {
          nope("Out of reach — use Move to get into striking range first");
          return;
        }
        if (
          intentTargetKey === key &&
          intentDest &&
          intentDest.x === approach.x &&
          intentDest.y === approach.y
        ) {
          commitIntent();
        } else {
          applyIntent(approach, key, source);
          getBattlefieldScene()?.setApproachPlayable?.(approach);
        }
      }
      return;
    }
    if (key) {
      setInspectedKey(key);
      const now = Date.now();
      const last = lastInspectClick.current;
      if (last?.key === key && now - last.at < 350) {
        getBattlefieldScene()?.centerOnActor?.(key);
        lastInspectClick.current = null;
      } else {
        lastInspectClick.current = { key, at: now };
      }
    }
  };
  hexClickRef.current = handleHexClick;
  hexHoverRef.current = (h) => setHoverHex(h);

  // Approach preview follows hover while a melee attack is armed.
  useEffect(() => {
    const scene = getBattlefieldScene();
    if (!scene?.setApproachPlayable) return;
    if (armedDef?.command === "attack" && hoveredTarget && hoveredTarget.delivery !== "ranged") {
      scene.setApproachPlayable(approachFor(hoveredTarget.targetKey));
    } else if (!intentTargetKey) {
      scene.setApproachPlayable(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoverHex, armedActionId, legal, session]);

  // Threat shade on the hovered enemy. (DEC-7 range rings retired in W8/G3 —
  // see BattlefieldScene note; penalty semantics ride the forecast card.)
  useEffect(() => {
    const scene = getBattlefieldScene();
    if (!scene) return;
    if (armedDef?.command === "attack" && hoveredTarget) {
      const t = byKey.get(hoveredTarget.targetKey);
      const threatHeads =
        legal?.threats?.find((th) => th.enemyKey === hoveredTarget.targetKey)?.heads ?? [];
      scene.setThreatPlayable?.([
        ...(t ? t.footprint.map((f) => ({ x: f.col, y: f.row })) : []),
        ...threatHeads.map((h) => ({ x: h.col, y: h.row })),
      ]);
    } else if (!pinnedTarget) {
      scene.setThreatPlayable?.(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [armedActionId, hoverHex, legal, session]);

  // T9.5 deployment ghost follows the hovered hex while a stack is being placed.
  useEffect(() => {
    const scene = getBattlefieldScene();
    if (!scene?.setDeployGhostPlayable) return;
    if (!session && placingUnitId && hoverHex) {
      scene.setDeployGhostPlayable(hoverHex, isDeployHexValid(hoverHex, placingUnitId));
    } else {
      scene.setDeployGhostPlayable(null, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, placingUnitId, hoverHex, deployCounts, deployHeads, units]);

  // States spec F3 rule: while an action is armed the legal overlay must be visible —
  // arming forces grid mode up to at least interactive; disarming restores the setting.
  // Restore reads the persisted default at disarm time — never a mount-time ref:
  // a stale saved value would silently undo a default the player just picked
  // (W6 gate MAJOR-1: hidden → pick interactive → arm → disarm must stay interactive).
  useEffect(() => {
    if (armedActionId && gridMode === "hidden") {
      setGridMode("interactive", false);
    } else if (
      !armedActionId &&
      gridMode === "interactive" &&
      getUiSettings().defaultGridMode === "hidden"
    ) {
      setGridMode("hidden", false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [armedActionId]);

  const cycleInspect = () => {
    if (!session) return;
    const alive = session.actors.filter((a) => a.survived).map((a) => a.key);
    if (alive.length === 0) return;
    const cur = inspectedKey ?? session.activeKey ?? alive[0]!;
    const idx = alive.indexOf(cur);
    setInspectedKey(alive[(idx + 1) % alive.length]!);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      // Never steal keys from form fields or browser/OS shortcuts (Ctrl+Z undo,
      // Cmd+Tab, ...) — the shell keymap only owns plain keystrokes (T6.1).
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const k = e.key;
      if (k === "z" || k === "Z") {
        // T6.1: player-owned queue-strip toggle (persisted; battle state never
        // auto-hides the strip — only this key or the Queue button flips it).
        setUiSettings({ queueVisible: !getUiSettings().queueVisible });
        return;
      }
      if (k === "Tab" || k === "q" || k === "Q") {
        // Pre-battle (deployment) there is no queue to cycle: Tab keeps its
        // native focus traversal so Start/settings buttons stay keyboard-
        // reachable from a clean boot (W6 MINOR-4, closed for W7 acceptance).
        if (!session) return;
        e.preventDefault();
        // Spec T7: cycling while an intent is locked cancels it (inspect is not activation).
        if (intentDest || intentTargetKey) applyIntent(null, null);
        cycleInspect();
      } else if (/^[1-9]$/.test(k)) {
        const def = activeActions[Number(k) - 1];
        if (def) armAction(def);
      } else if (k === "Enter") {
        // Consumed Enter must not also activate a focused BUTTON (hybrid
        // mouse+keyboard double-fire, W6 MINOR-3): stop the default click.
        if (intentDest || intentTargetKey) {
          e.preventDefault();
          commitIntent();
        }
        else if (armedDef && (armedDef.command === "wait" || armedDef.command === "defend"))
          void step(armedDef.id);
        else if (kbCursor) {
          e.preventDefault();
          handleHexClick(kbCursor, "keyboard");
        }
      } else if (k === "Escape") {
        cancelOneStep();
      } else if (k === "c" || k === "C") {
        if (session?.activeKey) getBattlefieldScene()?.centerOnActor?.(session.activeKey);
      } else if (k.startsWith("Arrow")) {
        if (!session && !placingUnitId) return;
        e.preventDefault();
        const base =
          kbCursor ??
          (activeActor
            ? { x: activeActor.footprint[0]!.col, y: activeActor.footprint[0]!.row }
            : placingUnitId
              ? { x: 0, y: 1 }
              : { x: 7, y: 5 });
        const dir: ArrowDirection =
          k === "ArrowLeft" ? "left"
          : k === "ArrowRight" ? "right"
          : k === "ArrowUp" ? "up"
          : "down";
        // T6.2: snap to the nearest stack/legal cell in that direction; the
        // plain one-hex step remains only as the fallback when nothing is ahead.
        const candidates: { x: number; y: number }[] = [];
        for (const a of session?.actors ?? []) {
          if (!a.survived) continue;
          for (const f of a.footprint) candidates.push({ x: f.col, y: f.row });
        }
        for (const m of legal?.moves ?? []) candidates.push({ x: m.col, y: m.row });
        const next = snapCursor(base, dir, candidates, { maxX: 14, maxY: 10 });
        setKbCursor(next);
        kbCursorRef.current = next;
        setHoverHex(next);
        getBattlefieldScene()?.setPlayableSelected?.(next);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, legal, armedActionId, intentDest, intentTargetKey, kbCursor, inspectedKey, busy]);

  const maxHpFor = (a: LegionActorView) => {
    const def = units.find((u) => u.id === a.unitId);
    const startCount = startCountsRef.current.get(a.key) ?? a.unitsRemaining;
    return Math.max(1, startCount * (def?.hp ?? 1));
  };

  const sanitizeLog = (lines: string[]) =>
    lines.map((l) =>
      l
        .replace(/\b(squad|wave):\d+\b/g, (m) => {
          const a = byKey.get(m);
          return a ? unitName(a.unitId) : m;
        })
        .replace(/^r(\d+) /, "Round $1: ")
        .replace(/ moves to \(\d+,\d+\)/, " moves")
        .replace(/ hp=(\d+)/g, " HP $1"),
    );

  // Affordance cursors (states spec §2 / visual-language §2): inline SVG data URIs.
  const svgCursor = (svg: string) =>
    `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") 14 14, auto`;
  const CURSOR_SWORD = svgCursor(
    `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28'><path d='M4 24 L20 8' stroke='#ffd75e' stroke-width='3'/><path d='M20 8 L25 3' stroke='#fff' stroke-width='3'/><path d='M6 18 L10 22' stroke='#ffd75e' stroke-width='3'/></svg>`,
  );
  const CURSOR_BOW = svgCursor(
    `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28'><path d='M8 3 Q22 14 8 25' fill='none' stroke='#ffd75e' stroke-width='3'/><path d='M8 14 L24 14' stroke='#fff' stroke-width='2'/></svg>`,
  );
  const CURSOR_BOOT = svgCursor(
    `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28'><path d='M6 5 L14 5 L14 17 L24 20 L24 24 L6 24 Z' fill='#ffd75e' stroke='#fff' stroke-width='1'/></svg>`,
  );
  const CURSOR_DENIED = svgCursor(
    `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28'><circle cx='14' cy='14' r='9' fill='none' stroke='#ff5c5c' stroke-width='3'/><path d='M7 21 L21 7' stroke='#ff5c5c' stroke-width='3'/></svg>`,
  );

  const [nopeAt, setNopeAt] = useState(0);
  const nope = (msg: string) => {
    setHint(msg);
    setNopeAt(Date.now());
  };

  const actionGlyph = (def: LegionActionView) =>
    def.command === "attack"
      ? activeDef?.role === "ranged"
        ? "➶"
        : "⚔"
      : def.command === "move"
        ? "➔"
        : def.command === "wait"
          ? "⌛"
          : def.command === "defend"
            ? "⛨"
            : "•";

  const canvasCursor =
    !armedDef || !hoverHex
      ? "auto"
      : armedDef.command === "move"
        ? legal?.moves.some((m) => m.col === hoverHex.x && m.row === hoverHex.y)
          ? CURSOR_BOOT
          : CURSOR_DENIED
        : armedDef.command === "attack"
          ? hoveredTarget
            ? hoveredTarget.delivery === "ranged"
              ? CURSOR_BOW
              : CURSOR_SWORD
            : CURSOR_DENIED
          : "auto";

  return (
    <StageHost>
      {/* Token CSS vars generated from the same VISUAL_TOKENS module the Phaser
          scene consumes — one source, no forked literals (visual spec §3). */}
      <style>{`:root { ${visualTokenCssDeclarations()} }`}</style>
      {/* Full-viewport composition: the battlefield canvas fills the stage; every HUD
          element is an overlay layer above it (show/hide independent), never a block
          in page flow. The camera moves inside the canvas — layout never reflows. */}
      <div
        className="relative h-dvh w-dvw overflow-hidden [container-type:size]"
        onMouseMove={(e) => {
          const rect = parentRef.current?.getBoundingClientRect();
          if (rect) {
            const pos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
            mousePosRef.current = pos;
            setMousePos(pos);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          cancelOneStep();
        }}
      >
        <div
          ref={parentRef}
          data-testid="legion-battle-canvas"
          className="absolute inset-0 overflow-hidden bg-soil"
          style={{ cursor: canvasCursor }}
        />

        {/* T6.3 text size scales this HUD overlay only (zoom); the Phaser canvas
            sibling underneath is never scaled, so board framing is untouched. */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ zoom: uiTextZoom(uiSettings.textSize) }}
        >
          {/* Top-left: title + round/active */}
          <div className="pointer-events-auto absolute left-3 top-3 max-w-sm rounded-md border border-amber-200/30 bg-black/55 p-3 shadow-xl backdrop-blur-sm">
            <h1 className="text-lg text-amber-100">
              {isFantasyPack
                ? _(msg`Legion Battle (fantasy pack)`)
                : `${_(msg`Legion Battle`)} (${packId})`}
            </h1>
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
              <div data-testid="legion-deploy" className="mt-2 w-80 max-w-[92vw]">
                <div className="flex flex-wrap gap-1.5">
                  {units.map((u) => {
                    const n = deployCounts[u.id] ?? 0;
                    return (
                      <span
                        key={u.id}
                        className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-1 text-xs ${
                          n > 0
                            ? "border-amber-300 bg-amber-500/70 text-black"
                            : "border-amber-200/30 text-amber-100/80"
                        } ${placingUnitId === u.id ? "ring-2 ring-amber-100" : ""}`}
                        title={`${u.name} · T${u.tier} · ${u.role}${u.flying ? " · flying" : ""}`}
                      >
                        <button
                          type="button"
                          aria-label={`− ${u.name}`}
                          disabled={n <= 0}
                          onClick={() => changeDeployCount(u.id, Math.max(0, n - 1))}
                        >
                          −
                        </button>
                        <button
                          type="button"
                          data-testid={`legion-deploy-pick-${u.id}`}
                          aria-pressed={placingUnitId === u.id}
                          title={_(msg`Click a hex in the two left columns to place this stack`)}
                          onClick={() => {
                            if (n <= 0) {
                              changeDeployCount(u.id, 1);
                              setPlacingUnitId(u.id);
                            } else {
                              setPlacingUnitId((cur) => (cur === u.id ? null : u.id));
                            }
                          }}
                          className={`min-w-24 text-center ${placingUnitId === u.id ? "font-bold underline" : ""}`}
                        >
                          {n > 0 ? `${u.name} ×${n}` : u.name}
                        </button>
                        <button
                          type="button"
                          aria-label={`+ ${u.name}`}
                          onClick={() => changeDeployCount(u.id, n + 1)}
                        >
                          +
                        </button>
                      </span>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="legion-deploy-start"
                    onClick={() => void startCustomBattle()}
                    disabled={busy || units.length === 0}
                    className="rounded-sm border border-amber-200/40 bg-amber-900/60 px-3 py-1 text-sm text-amber-50 hover:bg-amber-800/70 disabled:opacity-40"
                  >
                    {_(msg`Start battle`)}
                  </button>
                  {isFantasyPack && (
                    <button
                      type="button"
                      onClick={() => void startBattle()}
                      disabled={busy || units.length === 0}
                      className="rounded-sm border border-amber-200/30 px-2 py-1 text-xs text-amber-100/70 hover:bg-white/5 disabled:opacity-40"
                    >
                      {_(msg`Default army`)}
                    </button>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-amber-100/60">
                  {_(msg`Enemy preview`)}:{" "}
                  {waveArmy
                    .map(
                      (w) =>
                        `${units.find((u) => u.id === w.unitId)?.name ?? w.unitId} ×${w.count}`,
                    )
                    .join(" · ")}
                </p>
                {placingUnitId !== null && (
                  <p className="mt-1 text-[11px] font-semibold text-amber-200" data-testid="legion-deploy-placing">
                    {_(msg`Placing`)} {units.find((u) => u.id === placingUnitId)?.name ?? placingUnitId} —{" "}
                    {_(msg`click a hex in the two left columns (Esc cancels)`)}
                  </p>
                )}
                {hint !== null && (
                  <p role="alert" className="mt-1 text-[11px] text-red-200">
                    {hint}
                  </p>
                )}
              </div>
            )}
            {error !== null && (
              <p role="alert" className="mt-2 text-sm text-red-300">
                {error}
              </p>
            )}
          </div>

          {/* Top-center: turn-order strip (T6.1: hidden only when the player
              toggled it off with Z / the Queue button — never by battle state) */}
          {session !== null && uiSettings.queueVisible && (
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
                    onClick={() => setInspectedKey(key)}
                    className={`rounded-sm border px-2 py-1 text-xs ${
                      isActive
                        ? "border-amber-300 bg-amber-500/70 text-black"
                        : "border-amber-200/30 text-amber-100/80"
                    }`}
                  >
                    {a
                      ? `${unitName(a.unitId)} x${a.unitsRemaining}${stanceOf(key) ?? ""}`
                      : "—"}
                  </button>
                );
              })}
              {actedKeys.map((key) => {
                const a = byKey.get(key);
                return (
                  <button
                    key={key}
                    type="button"
                    data-testid={`legion-turn-done-${key}`}
                    onClick={() => setInspectedKey(key)}
                    className="rounded-sm border border-amber-200/20 px-2 py-1 text-xs text-amber-100/40"
                  >
                    {a ? `${unitName(a.unitId)} x${a.unitsRemaining}${stanceOf(key) ?? ""}` : "—"}
                  </button>
                );
              })}
            </div>
          )}

          {/* Left/right: army rosters — faded while targeting (states S4–S6),
              full while planning/inspecting (S2/S3), per matrix. */}
          {session !== null &&
            (["squad", "wave"] as const).map((side) => (
              <div
                key={side}
                data-testid={`legion-roster-${side}`}
                style={{ transitionDuration: `${motionDuration(300)}ms` }}
                className={`pointer-events-auto absolute top-1/3 w-64 -translate-y-1/2 rounded-md border border-amber-200/30 bg-black/55 p-2 shadow-xl backdrop-blur-sm transition-opacity ${
                  armedActionId ? "opacity-40 hover:opacity-100" : "opacity-100"
                } ${side === "squad" ? "left-3" : "right-3"}`}
              >
                <h2 className="mb-1 text-sm capitalize text-amber-100">{side}</h2>
                <ul className="flex flex-col gap-1">
                  {roster(side).map((a) => (
                    <li key={a.key}>
                      <button
                        type="button"
                        onClick={() => setInspectedKey(a.key)}
                        className={`w-full whitespace-nowrap rounded-sm border px-2 py-1 text-left text-xs ${
                          a.key === inspectedKey
                            ? "border-amber-300 bg-amber-500/70 text-black"
                            : "border-amber-200/25 text-amber-100/85"
                        } ${a.survived ? "" : "opacity-60"}`}
                      >
                        {/* Side glyph by SHAPE (▲ ally / ▽ enemy); death rides the dim channel. */}
                        {a.side === "squad" ? "▲" : "▽"}{" "}
                        {unitName(a.unitId)} — x{a.unitsRemaining} · {a.hpRemaining} HP
                        {stanceOf(a.key) ? ` ${stanceOf(a.key)}` : ""}
                        {!a.survived ? " †" : ""}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

          {/* Inspect-other panel (states S3): only for a stack that is not acting;
              the active stack's numbers live on the medallion. */}
          {session !== null && inspected && inspectedDef && inspectedKey !== session.activeKey && (
            <div
              data-testid="legion-inspector"
              className="pointer-events-auto absolute bottom-[204px] right-3 w-80 max-w-[90vw] rounded-md border border-amber-200/30 bg-black/55 p-2 text-xs text-amber-100/90 shadow-xl backdrop-blur-sm"
            >
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold text-amber-50">{inspectedDef.name}</span>
                <span className="text-[11px] uppercase tracking-wide text-amber-100/60">
                  T{inspectedDef.tier}
                </span>
                <span className="text-[11px] text-amber-100/70">
                  {inspectedDef.role}
                  {inspectedDef.flying ? " · 🪽" : ""}
                  {inspectedDef.size === "double" ? " · ≪≫" : ""}
                </span>
              </div>
              {/* T2.3 icon chips: glyph + number, words only in tooltips. */}
              <div className="mt-2 flex flex-wrap gap-1.5" data-testid="legion-inspector-chips">
                {[
                  ["♥", inspectedDef.hp ?? "?", "HP per unit"],
                  ["⚔", inspectedDef.attack ?? "?", "Attack"],
                  ["⛨", inspectedDef.defense ?? "?", "Defense"],
                  ["✦", `${inspectedDef.damageMin ?? "?"}–${inspectedDef.damageMax ?? "?"}`, "Damage"],
                  ["➔", inspectedDef.speed, "Movement"],
                  ...(inspectedDef.role === "ranged"
                    ? [["➶", inspectedDef.shots ?? "?", "Shots"] as const]
                    : []),
                  ["↩", inspectedDef.retaliationCount ?? 1, "Retaliations per round"],
                ].map(([glyph, value, tip]) => (
                  <span
                    key={tip}
                    title={String(tip)}
                    className="rounded border border-amber-200/25 bg-white/5 px-1.5 py-0.5 tabular-nums"
                  >
                    <span aria-hidden>{glyph}</span> {String(value)}
                  </span>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-amber-100/80">
                  x{inspected.unitsRemaining} · {inspected.hpRemaining} HP
                </span>
                <span className="h-1.5 flex-1 overflow-hidden rounded bg-white/10">
                  <span
                    className="block h-full bg-amber-400"
                    style={{
                      width: `${Math.max(0, Math.min(100, (inspected.hpRemaining / maxHpFor(inspected)) * 100))}%`,
                    }}
                  />
                </span>
              </div>
              {(inspectedDef.abilities ?? []).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(inspectedDef.abilities ?? []).map((a) => (
                    <span
                      key={a}
                      className="rounded-full border border-sky-200/40 bg-sky-900/40 px-2 py-0.5 text-[11px] text-sky-100"
                    >
                      {a.split(".").pop()}
                    </span>
                  ))}
                </div>
              )}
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
              {/* T5.3 casualty bars: survivors vs destroyed per stack at a glance. */}
              <ul className="mt-2 flex flex-col gap-1.5 text-left text-xs text-amber-100/80">
                {session.actors.map((a) => {
                  const total = Math.max(1, maxHpFor(a) / Math.max(1, units.find((u) => u.id === a.unitId)?.hp ?? 1));
                  const alivePct = Math.max(0, Math.min(100, (a.unitsRemaining / total) * 100));
                  return (
                    <li key={a.key}>
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          {a.side === "squad" ? "▲" : "▽"} {unitName(a.unitId)}
                        </span>
                        <span className="tabular-nums">
                          {a.survived ? `x${a.unitsRemaining} alive` : "destroyed"}
                        </span>
                      </div>
                      <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-white/10">
                        <div
                          className={`h-full ${a.survived ? "bg-amber-400" : "bg-red-400/70"}`}
                          style={{ width: `${alivePct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                data-testid="legion-back-to-deploy"
                onClick={() => {
                  // Back to deployment, keeping the player's tray choices (B2).
                  setSession(null);
                  sessionRef.current = null;
                  setLegal(null);
                  setArmedActionId(null);
                  setIntentDest(null);
                  setIntentTargetKey(null);
                  setPinnedCardPos(null);
                  setKbCursor(null);
                  kbCursorRef.current = null;
                  setHoverHex(null);
                  setInspectedKey(null);
                  setPlacingUnitId(null);
                  setHint(null);
                  getBattlefieldScene()?.resetBattleState?.();
                  getBattlefieldScene()?.setIntentPlayable?.(null);
                  getBattlefieldScene()?.setApproachPlayable?.(null);
                  getBattlefieldScene()?.setPlayableSelected?.(null);
                }}
                className="mt-3 rounded-sm border border-amber-200/40 bg-amber-900/60 px-3 py-1 text-sm text-amber-50 hover:bg-amber-800/70"
              >
                {_(msg`Back to deployment`)}
              </button>
            </div>
          )}

          {/* Bottom-center medallion (states S2/S4–S7): active stack identity, HP bar,
              movement/shots/retaliation pips, data-driven hotbar. Arming ≠ executing. */}
          {session !== null && !session.isFinished && activeActor && activeDef && (
            <div
              data-testid="legion-medallion"
              className="pointer-events-auto absolute bottom-3 left-1/2 w-[520px] max-w-[94vw] -translate-x-1/2 rounded-md border border-amber-300/50 bg-black/65 p-3 shadow-2xl backdrop-blur-sm"
            >
              <div className="flex items-baseline justify-between gap-3">
                <div className="text-base font-semibold text-amber-50">
                  {activeDef.name}
                  <span className="ml-2 text-xs font-normal text-amber-100/70">
                    {activeDef.role}
                    {activeDef.flying ? " · flying" : ""} · x{activeActor.unitsRemaining}
                  </span>
                </div>
                <div className="text-xs text-amber-100/80">
                  ➔ ×{activeDef.speed}
                  {activeDef.role === "ranged" && <> · ➶ ×{legal?.targets[0]?.shotsLeft ?? activeDef.shots ?? 0}</>}
                  {" · "}↩ ×{activeDef.retaliationCount ?? 1}
                </div>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded bg-white/10">
                <div
                  className="h-full bg-amber-400"
                  style={{
                    width: `${Math.max(0, Math.min(100, (activeActor.hpRemaining / maxHpFor(activeActor)) * 100))}%`,
                  }}
                />
              </div>
              <div className="mt-1 text-[11px] text-amber-100/60">
                HP {activeActor.hpRemaining} · {activeActor.unitsRemaining} alive
                {activeDef.abilities && activeDef.abilities.length > 0
                  ? ` · ${activeDef.abilities.map((a) => a.split(".").pop()).join(" · ")}`
                  : ""}
              </div>
              {/* T2.1 movement meter: drains along the hovered/locked path cost. */}
              <div className="mt-1.5" data-testid="legion-move-meter">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-amber-100/70" aria-hidden>➔</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded bg-white/10">
                    <div
                      className="h-full bg-sky-300 transition-[width]"
                      style={{
                        transitionDuration: `${motionDuration(150)}ms`,
                        width: `${Math.max(0, Math.min(100, (((activeDef.speed ?? 0) - (hoveredMoveCost ?? 0)) / Math.max(1, activeDef.speed ?? 1)) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] tabular-nums text-amber-100/80">
                    {hoveredMoveCost !== null
                      ? `${Math.max(0, (activeDef.speed ?? 0) - hoveredMoveCost)}/${activeDef.speed ?? 0}`
                      : `${activeDef.speed ?? 0}`}
                  </span>
                </div>
              </div>
              <div className="mt-2 flex gap-2">
                {activeActions.map((def, i) => (
                  <button
                    key={def.id}
                    type="button"
                    data-testid={`legion-action-${def.id}`}
                    disabled={busy}
                    onClick={() => armAction(def)}
                    className={`relative flex-1 rounded-sm border px-2 py-2 text-sm disabled:opacity-40 ${
                      armedActionId === def.id
                        ? "font-semibold text-black"
                        : "border-amber-200/40 bg-amber-900/60 text-amber-50 hover:bg-amber-800/70"
                    }`}
                    style={
                      armedActionId === def.id
                        ? {
                            borderColor: `#${VISUAL_TOKENS.stateActive.toString(16).padStart(6, "0")}`,
                            backgroundColor: `#${VISUAL_TOKENS.stateIntent.toString(16).padStart(6, "0")}`,
                          }
                        : undefined
                    }
                  >
                    <span className="text-base" aria-hidden>{actionGlyph(def)}</span>{" "}
                    {def.name}
                    <span className="absolute right-1 top-0.5 text-[10px] opacity-70">{i + 1}</span>
                  </button>
                ))}
              </div>
              {(intentDest || intentTargetKey) && (
                <div data-testid="legion-intent" className="mt-2 text-center text-sm text-amber-200">
                  {armedDef?.command === "move"
                    ? `Move — click the locked hex again or press Enter to confirm`
                    : `Strike ${intentTargetKey ? unitName(byKey.get(intentTargetKey)?.unitId ?? "") : ""} — click again or Enter to confirm`}
                </div>
              )}
              {hint && !(intentDest || intentTargetKey) && (
                <div
                  key={nopeAt}
                  className={`mt-1 text-center text-xs ${nopeAt > 0 && Date.now() - nopeAt < 900 ? `${motion.reducedMotion ? "" : "animate-[legion-nope_160ms_ease-in-out_2]"} text-red-200` : "text-amber-100/70"}`}
                >
                  {hint}
                </div>
              )}
              <style>{`@keyframes legion-nope { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }`}</style>
            </div>
          )}

          {/* Forecast card at the cursor (states S5), PINNED at S6: consequence
              numbers only — the side inspector keeps basic stats, never duplicated. */}
          {armedDef?.command === "attack" &&
            forecastTarget &&
            (() => {
              const t = forecastTarget;
              // T6.3: flip thresholds derive from the real container size (card is
              // w-64 = 256px); positions are divided by the HUD zoom so the card
              // still lands on the anchor pixel when text size is enlarged.
              const zoom = uiTextZoom(uiSettings.textSize);
              // Keyboard hover (cursor == hover hex, no pointer involved) anchors
              // to the cursor hex like the S6 lock does; mouse hover keeps the
              // pointer anchor. Without this a keyboard-only forecast sits at (0,0).
              const kbAnchor =
                !pinnedTarget &&
                kbCursor &&
                hoverHex &&
                kbCursor.x === hoverHex.x &&
                kbCursor.y === hoverHex.y
                  ? getBattlefieldScene()?.hexToScreen?.(kbCursor)
                  : null;
              const anchorX = pinnedTarget
                ? (pinnedCardPos?.x ?? mousePos.x)
                : (kbAnchor?.x ?? mousePos.x);
              const anchorY = pinnedTarget
                ? (pinnedCardPos?.y ?? mousePos.y)
                : (kbAnchor?.y ?? mousePos.y);
              const cardW = 256;
              const cardH = 176;
              const gap = 16;
              const edge = 8;
              // All flip math in pre-zoom CSS px: the card's physical size on
              // screen is cardW*zoom, so comparing unzoomed card px against the
              // physical container would overflow at enlarged text sizes.
              const anchorCssX = anchorX / zoom;
              const anchorCssY = anchorY / zoom;
              let leftCss = anchorCssX + gap;
              if (leftCss + cardW > containerSize.w / zoom - edge) {
                leftCss = anchorCssX - gap - cardW;
              }
              let topCss = anchorCssY + gap;
              if (topCss + cardH > containerSize.h / zoom - edge) {
                topCss = anchorCssY - gap - cardH;
              }
              return (
                <div
                  data-testid="legion-forecast"
                  className="pointer-events-none absolute z-30 w-64 rounded-md border border-red-300/60 bg-black/80 p-3 text-sm shadow-2xl backdrop-blur-sm"
                  style={{
                    left: Math.max(edge, leftCss),
                    top: Math.max(edge, topCss),
                  }}
                >
                  <div className="font-semibold text-amber-50">
                    {unitName(byKey.get(t.targetKey)?.unitId ?? "")}
                    {t.rangeBand === "beyondNormal" && (
                      <span className="ml-2 rounded bg-amber-500/80 px-1 text-[11px] font-bold text-black">
                        FAR SHOT »
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-amber-100/80">
                    Hit {Math.round((t.hitChanceMilli ?? 0) / 10)}%
                    {t.shotsLeft ? ` · shots ${t.shotsLeft}` : ""}
                  </div>
                  <div className="mt-1 text-xl font-bold text-red-200">
                    {t.damageMin ?? 0}–{t.damageMax ?? 0}
                    <span className="ml-1 text-xs font-normal text-amber-100/70">damage</span>
                  </div>
                  <div className="text-xs text-amber-100/80">
                    {(t.killsMax ?? 0) > 0
                      ? `☠ kills ${t.killsMin ?? 0}–${t.killsMax ?? 0}`
                      : "no kills expected"}
                  </div>
                  <div className="mt-1 text-xs">
                    {t.retaliation ? (
                      <span className="text-red-200">
                        ↩ retaliation {t.retaliationDamageMin ?? 0}–{t.retaliationDamageMax ?? 0}
                      </span>
                    ) : (
                      <span className="text-amber-100/60">no retaliation</span>
                    )}
                  </div>
                </div>
              );
            })()}

          {/* Bottom-right: grid modes + inspected hex + collapsible log */}
          <div className="pointer-events-auto absolute bottom-3 right-3 flex w-80 flex-col items-end gap-2">
            {helpOpen && (
              <div
                data-testid="legion-help"
                className="w-full rounded-md border border-amber-200/30 bg-black/70 p-3 text-left text-xs text-amber-100/90 shadow-xl backdrop-blur-sm"
              >
                <div>{_(msg`Drag`)}: {_(msg`pan camera`)}</div>
                <div>{_(msg`Wheel`)}: {_(msg`zoom`)}</div>
                <div>1–4: {_(msg`arm action`)} · Tab/Q: {_(msg`cycle stacks`)}</div>
                <div>Enter: {_(msg`confirm`)} · Esc / right-click: {_(msg`step back`)}</div>
                <div>{_(msg`Click hex`)}: {_(msg`inspect (double-click centres)`)}</div>
                <div>Arrows: {_(msg`move cursor`)} · C: {_(msg`centre on active stack`)}</div>
                <div>Z: {_(msg`toggle queue strip`)}</div>
                <div className="mt-2 border-t border-amber-200/20 pt-2" data-testid="legion-motion-settings">
                  <div className="flex items-center justify-between gap-2">
                    <span>{_(msg`Animation speed`)}</span>
                    <span className="flex gap-1">
                      {([0.5, 1, 2] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          data-testid={`legion-motion-speed-${s}`}
                          onClick={() => setMotionSettings({ speed: s })}
                          className={`rounded-sm border px-1.5 py-0.5 ${
                            motion.speed === s
                              ? "border-amber-300 bg-amber-500/70 text-black"
                              : "border-amber-200/30 text-amber-100/80"
                          }`}
                        >
                          {s}×
                        </button>
                      ))}
                    </span>
                  </div>
                  <label className="mt-1.5 flex cursor-pointer items-center justify-between gap-2">
                    <span>{_(msg`Reduced motion`)}</span>
                    <input
                      type="checkbox"
                      data-testid="legion-motion-reduced"
                      checked={motion.reducedMotion}
                      onChange={(e) => setMotionSettings({ reducedMotion: e.target.checked })}
                    />
                  </label>
                  <label className="mt-1.5 flex cursor-pointer items-center justify-between gap-2">
                    <span>{_(msg`Centre camera on active stack`)}</span>
                    <input
                      type="checkbox"
                      data-testid="legion-motion-centre"
                      checked={motion.centreOnActive}
                      onChange={(e) => setMotionSettings({ centreOnActive: e.target.checked })}
                    />
                  </label>
                </div>
                <div className="mt-2 border-t border-amber-200/20 pt-2" data-testid="legion-ui-settings">
                  <label className="flex cursor-pointer items-center justify-between gap-2">
                    <span>{_(msg`Queue strip`)} (Z)</span>
                    <input
                      type="checkbox"
                      data-testid="legion-ui-queue"
                      checked={uiSettings.queueVisible}
                      onChange={(e) => setUiSettings({ queueVisible: e.target.checked })}
                    />
                  </label>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span>{_(msg`Text size`)}</span>
                    <span className="flex gap-1">
                      {(
                        [
                          ["standard", msg`Standard`],
                          ["large", msg`Large`],
                          ["xlarge", msg`Extra large`],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          data-testid={`legion-ui-textsize-${value}`}
                          onClick={() => setUiSettings({ textSize: value })}
                          className={`rounded-sm border px-1.5 py-0.5 ${
                            uiSettings.textSize === value
                              ? "border-amber-300 bg-amber-500/70 text-black"
                              : "border-amber-200/30 text-amber-100/80"
                          }`}
                        >
                          {_(label)}
                        </button>
                      ))}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span>{_(msg`Default grid`)}</span>
                    <span className="flex gap-1">
                      {(["hidden", "interactive", "tactical"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          data-testid={`legion-ui-gridmode-${mode}`}
                          onClick={() => setGridMode(mode)}
                          className={`rounded-sm border px-1.5 py-0.5 ${
                            uiSettings.defaultGridMode === mode
                              ? "border-amber-300 bg-amber-500/70 text-black"
                              : "border-amber-200/30 text-amber-100/80"
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </span>
                  </div>
                </div>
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
              <button
                type="button"
                data-testid="legion-queue-toggle"
                aria-pressed={uiSettings.queueVisible}
                title={`${_(msg`Queue strip`)} (Z)`}
                onClick={() => setUiSettings({ queueVisible: !uiSettings.queueVisible })}
                className={`rounded-sm border px-2 py-1 text-xs ${
                  uiSettings.queueVisible
                    ? "border-amber-300 bg-amber-500/70 text-black"
                    : "border-amber-200/30 text-amber-100/80"
                }`}
              >
                ☰ {_(msg`Queue`)}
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
              <span className="text-xs text-amber-100/80" aria-hidden>
                {kbCursor || hoverHex ? "⌖" : "⌖—"}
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
                  <ul className="max-h-36 overflow-auto px-2 pb-2 text-xs text-amber-100/80">
                    {sanitizeLog(session.log).map((line, i) => (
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
