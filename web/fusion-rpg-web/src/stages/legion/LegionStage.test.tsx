import { afterEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";

const sceneMock = {
  events: { on: vi.fn() },
  setGridMode: vi.fn(),
  syncActors: vi.fn(),
  showLegal: vi.fn(),
  attachStreamedArt: vi.fn(),
  setBackdropFromUrl: vi.fn(async () => {}),
  setIntentPlayable: vi.fn(),
  setApproachPlayable: vi.fn(),
  setPlayableSelected: vi.fn(),
  setRangeBandsPlayable: vi.fn(),
  setThreatPlayable: vi.fn(),
  centerOnActor: vi.fn(),
};
const createGameMock = vi.fn(() => ({
  scene: {
    start: vi.fn(),
    getScene: () => sceneMock,
  },
  registry: { get: vi.fn(), set: vi.fn() },
}));
vi.mock("@/game/createGame", () => ({ createGame: (...a: unknown[]) => createGameMock(...(a as [])) }));
vi.mock("@/game/destroyGame", () => ({ destroyGame: vi.fn(async () => {}) }));
vi.mock("@/game/battlefield/rendering/BattlefieldScene", () => ({
  BattlefieldScene: class { constructor() {} },
  BATTLEFIELD_SCENE_KEY: "legion-battlefield",
}));

import { LegionStage, resolveLegionPackId } from "./LegionStage";

/**
 * Shapes are the server's own live session responses (boot e2e, seed 42). Phaser is
 * never constructed under jsdom (codebase discipline): the stage's contract is that
 * it mounts the scene with the session actors and drives steps through the endpoint.
 */
// Action names are deliberately non-standard ("Strike!"/"Hold"/"Guard"): if the
// buttons render these labels, they provably come from pack data, not hardcoded text.
const ACTIONS = [
  { id: "fantasy.move", name: "March!", command: "move" },
  { id: "fantasy.basic-attack", name: "Strike!", command: "attack" },
  { id: "fantasy.wait", name: "Hold", command: "wait" },
  { id: "fantasy.defend", name: "Guard", command: "defend" },
];
const envelope = (state: unknown) => ({ state, outcomes: [] });
const UNITS = [
  { id: "fantasy.spearman", name: "Spearman", tier: 1, role: "melee", size: "single", flying: false, speed: 4, actions: ACTIONS },
  { id: "fantasy.bowman", name: "Bowman", tier: 2, role: "ranged", size: "single", flying: false, speed: 4, actions: ACTIONS },
  { id: "fantasy.gryphon", name: "Gryphon", tier: 3, role: "melee", size: "double", flying: true, speed: 7, actions: ACTIONS },
];
const ACTORS = [
  { key: "squad:0", side: "squad", unitId: "fantasy.spearman", unitsRemaining: 10, hpRemaining: 120, survived: true, footprint: [{ col: 0, row: 1 }] },
  { key: "squad:1", side: "squad", unitId: "fantasy.bowman", unitsRemaining: 5, hpRemaining: 50, survived: true, footprint: [{ col: 0, row: 2 }] },
  { key: "wave:0", side: "wave", unitId: "fantasy.gryphon", unitsRemaining: 5, hpRemaining: 100, survived: true, footprint: [{ col: 14, row: 1 }, { col: 13, row: 1 }] },
];
const STATE1 = {
  sessionId: "s1", round: 1, activeKey: "wave:0", queueKeys: ["wave:0", "squad:0", "squad:1"],
  victorSide: null, isFinished: false, actors: ACTORS, log: [],
};
const STATE2 = {
  ...STATE1, activeKey: "squad:0", queueKeys: ["squad:0", "squad:1"],
  log: ["r1 wave:0 moves (no target in reach)"],
};

describe("LegionStage (HUD Group A)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    createGameMock.mockClear();
  });

  it("starts a session, arms from pack actions, locks intent with keyboard, and confirms", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith("/api/legion/units")) return new Response(JSON.stringify(UNITS), { status: 200 });
      if (url === "/api/legion/sessions" && init?.method === "POST") return new Response(JSON.stringify(envelope(STATE1)), { status: 200 });
      if (url.startsWith("/api/legion/sessions/s1/legal")) {
        return new Response(JSON.stringify({ activeKey: "wave:0", moves: [{ col: 13, row: 1, cost: 1 }], targets: [] }), { status: 200 });
      }
      if (url === "/api/legion/sessions/s1/step") {
        const body = JSON.parse(String(init?.body)) as {
          actionId: string;
          destination: { col: number; row: number } | null;
          targetKey: string | null;
        };
        expect(body.actionId).toBe("fantasy.move");
        expect(body.destination).toEqual({ col: 13, row: 1 });
        expect(body.targetKey).toBeNull();
        return new Response(JSON.stringify(envelope(STATE2)), { status: 200 });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    renderWithProviders(<LegionStage />);
    // Player-facing names only — the pack display name, never the internal id.
    expect(await screen.findByRole("button", { name: "Start battle" })).toBeTruthy();
    expect(screen.queryByText(/fantasy\.spearman/)).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Start battle" }));
    expect(await screen.findByTestId("legion-medallion")).toBeTruthy();
    expect(await screen.findByTestId("legion-turn-chip-wave:0")).toBeTruthy();
    expect(screen.getByTestId("legion-roster-squad")).toBeTruthy();
    expect(screen.getByTestId("legion-roster-wave")).toBeTruthy();
    expect(screen.getByText(/Round 1/)).toBeTruthy();

    // BG3-PC targeting (DEC-2): clicking an action ARMS it — it must not execute.
    // The button label is the pack-declared action name, not a hardcoded verb.
    await userEvent.click(screen.getByTestId("legion-action-fantasy.move"));
    expect(screen.queryByText(/Active.*Spearman/)).toBeNull();
    expect(await screen.findByText(/Move armed/)).toBeTruthy();

    // Keyboard cursor: active Gryphon head is (14,1); one ArrowLeft reaches (13,1),
    // Enter locks the intent, a second Enter confirms to the server.
    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByTestId("legion-intent")).toBeTruthy();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByText(/Active.*Spearman/)).toBeTruthy();
    expect(screen.getByTestId("legion-turn-done-wave:0")).toBeTruthy();
    // Foundation contract: exactly one Phaser.Game for the stage's whole life —
    // session steps update state, they never recreate the game.
    expect(createGameMock).toHaveBeenCalledTimes(1);
  }, 30_000);

  it("keeps a just-picked interactive grid default across arm/disarm (W6 MAJOR-1)", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith("/api/legion/units")) return new Response(JSON.stringify(UNITS), { status: 200 });
      if (url === "/api/legion/sessions" && init?.method === "POST") return new Response(JSON.stringify(envelope(STATE1)), { status: 200 });
      if (url.startsWith("/api/legion/sessions/s1/legal")) {
        return new Response(JSON.stringify({ activeKey: "wave:0", moves: [{ col: 13, row: 1, cost: 1 }], targets: [] }), { status: 200 });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    // Seed the persisted default to hidden BEFORE mount so a mount-time
    // snapshot (the old savedGridMode ref) would init to hidden — that is
    // what made MAJOR-1 reproducible; module state is shared across this
    // file, so restore tactical afterwards via the clicks below anyway.
    const { setUiSettings } = await import("./legionUiSettings");
    setUiSettings({ defaultGridMode: "hidden" });

    renderWithProviders(<LegionStage />);
    await userEvent.click(await screen.findByRole("button", { name: "Start battle" }));
    expect(await screen.findByTestId("legion-medallion")).toBeTruthy();

    // Persist hidden, then pick interactive as the new default.
    await userEvent.click(screen.getByTestId("legion-gridmode-hidden"));
    await userEvent.click(screen.getByTestId("legion-gridmode-interactive"));
    expect(screen.getByTestId("legion-gridmode-interactive").className).toContain("bg-amber-500/70");

    // Arm (no forcing needed: grid is interactive) then disarm with Esc.
    // The restore must NOT fall back to the stale mount-time hidden value.
    await userEvent.click(screen.getByTestId("legion-action-fantasy.move"));
    expect(await screen.findByText(/Move armed/)).toBeTruthy();
    await userEvent.keyboard("{Escape}");

    expect(screen.getByTestId("legion-gridmode-interactive").className).toContain("bg-amber-500/70");
    expect(screen.getByTestId("legion-gridmode-hidden").className).not.toContain("bg-amber-500/70");
    // jsdom's localStorage stub has no getItem here; the module API is the
    // same source of truth the stage renders from.
    const { getUiSettings } = await import("./legionUiSettings");
    expect(getUiSettings().defaultGridMode).toBe("interactive");
  }, 30_000);

  it("resolves the legion pack id from search/hash with fantasy default (SC3)", () => {
    window.history.pushState({}, "", "/legion.html");
    expect(resolveLegionPackId()).toBe("fantasy");
    window.history.pushState({}, "", "/legion.html?pack=fusion");
    expect(resolveLegionPackId()).toBe("fusion");
    window.history.pushState({}, "", "/legion.html#/legion-battle?pack=keepverse");
    expect(resolveLegionPackId()).toBe("keepverse");
    // Search wins over hash when both carry a pack (same precedence as autostart).
    window.history.pushState({}, "", "/legion.html?pack=fusion#/legion-battle?pack=keepverse");
    expect(resolveLegionPackId()).toBe("fusion");
    window.history.pushState({}, "", "/legion.html");
  });
});
