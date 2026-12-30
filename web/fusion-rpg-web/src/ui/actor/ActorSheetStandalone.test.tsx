import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@lingui/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { i18n } from "@/i18n";
import { createTestQueryClient, renderWithProviders } from "@/test/render";
import { actorSurfaceFixture } from "@/lib/bus/actorSurface";
import type { ActorSheetDto } from "@/contract/actorSurface";
import type { UniqueActorDto } from "@/lib/bus/types";
import { ActorSheetStandalone, readStandaloneActorId } from "./ActorSheetStandalone";

function actorDto(instanceId: string): UniqueActorDto {
  return {
    instanceId,
    playerId: 1,
    side: "plant",
    typeId: 3,
    phase: "Roster",
    level: 14,
    xp: 2140,
    revision: 1
  };
}

function sheetDto(instanceId: string): ActorSheetDto {
  return {
    instanceId,
    playerId: 1,
    side: "plant",
    typeId: 3,
    displayName: "Emberling",
    speciesId: "emberling",
    speciesName: "Emberling",
    phase: "Roster",
    roleLabel: "Plant",
    level: 14,
    xp: 2140,
    xpToNext: 5000,
    elementTyping: { primary: "fire" },
    standing: { offense: 10, survivability: 8, control: 4, utility: 6, economy: 2 },
    liveStatuses: [],
    resourcePools: [{ resourceId: "hp", current: 20, max: 24 }],
    shieldSummary: null,
    shieldLayers: [],
    derived: [],
    primary: [],
    revision: 1,
    attributes: {
      baseScore: 1,
      creationPoints: 12,
      pointsPerLevel: 3,
      totalPoints: 12,
      unspentPoints: 12,
      scores: Object.fromEntries([
        "Might", "Fortitude", "Vigor", "Onslaught", "Agility", "Composure",
        "Pierce", "Focus", "Bulwark", "Retribution", "Precision", "Ferocity"
      ].map((id) => [id, 1]))
    },
    progression: { level: 14, xp: 2140, xpToNext: 5000, hpCurrent: 20, hpMax: 24, unspentAttributePoints: 12 }
  };
}

function clientWith(actorId: string) {
  const client = createTestQueryClient();
  client.setQueryData(["uniqueActor", actorId], actorDto(actorId));
  client.setQueryData(["actorSheet", actorId], sheetDto(actorId));
  return client;
}

describe("ActorSheetStandalone", () => {
  beforeEach(() => {
    window.__fusionRpgActorSurface = actorSurfaceFixture();
  });

  it("reads ?actor= from a standalone URL and ignores other URLs", () => {
    expect(readStandaloneActorId("http://127.0.0.1:5088/?actor=abc123")).toBe("abc123");
    expect(readStandaloneActorId("http://127.0.0.1:5088/?actor=%20abc%20")).toBe("abc");
    expect(readStandaloneActorId("http://127.0.0.1:5088/#/sanctum")).toBe("");
  });

  it("loads the actor and its sheet by id and mounts the same ActorPanel with catalog tabs", async () => {
    renderWithProviders(<ActorSheetStandalone actorId="hero-1" />, {
      queryClient: clientWith("hero-1")
    });

    expect(screen.getByTestId("actor-sheet-standalone")).toBeInTheDocument();
    expect(screen.getByTestId("actor-panel")).toBeInTheDocument();
    expect(await screen.findByTestId("actor-summarize-name")).toHaveTextContent("Emberling");
    expect(screen.getByTestId("actor-sheet-tab-condition")).toBeInTheDocument();
    expect(screen.getByTestId("actor-sheet-tab-kit")).toBeInTheDocument();
  });

  it("closes on Escape without global keymap, and can be reopened", async () => {
    const onClose = vi.fn();

    renderWithProviders(<ActorSheetStandalone actorId="hero-1" onClose={onClose} />, {
      queryClient: clientWith("hero-1")
    });

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("actor-sheet-standalone-closed")).toBeInTheDocument();

    await userEvent.setup().click(screen.getByTestId("actor-sheet-standalone-reopen"));
    expect(screen.getByTestId("actor-panel")).toBeInTheDocument();
  });

  it("mounts without a router, matching the App ?actor= entry", () => {
    function NoRouter({ children }: { children: ReactElement }) {
      return (
        <I18nProvider i18n={i18n}>
          <QueryClientProvider client={clientWith("hero-1")}>{children}</QueryClientProvider>
        </I18nProvider>
      );
    }

    render(
      <NoRouter>
        <ActorSheetStandalone actorId="hero-1" />
      </NoRouter>
    );

    expect(screen.getByTestId("actor-sheet-standalone")).toBeInTheDocument();
    expect(screen.getByTestId("actor-panel")).toBeInTheDocument();
    expect(screen.getByTestId("actor-sheet-tab-condition")).toBeInTheDocument();
  });

  it("does not paint the create form while the actor lookup is still loading", async () => {
    const fetchMock = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal("fetch", fetchMock);
    try {
      renderWithProviders(<ActorSheetStandalone actorId="pending-hero" />, { queryClient: createTestQueryClient() });
      expect(screen.queryByTestId("actor-create-form")).not.toBeInTheDocument();
      expect(screen.getByTestId("actor-panel")).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("offers the unified create/preset entry for an unknown actor instead of inventing one", () => {
    const client = createTestQueryClient();
    client.setQueryData(["uniqueActor", "ghost"], null);

    renderWithProviders(<ActorSheetStandalone actorId="ghost" />, { queryClient: client });

    expect(screen.getByTestId("actor-create-form")).toBeInTheDocument();
    expect(screen.getByTestId("actor-create-missing-note")).toHaveTextContent("ghost");
    expect(screen.queryByTestId("actor-panel-empty")).not.toBeInTheDocument();
  });

  it("allocates an attribute through the unified owning gate with expectedRevision and updates the sheet", async () => {
    const updated = sheetDto("hero-1");
    updated.revision = 2;
    updated.attributes = {
      ...updated.attributes!,
      unspentPoints: 11,
      scores: { ...updated.attributes!.scores, Might: 2 }
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/actors/hero-1/attributes/allocate")) {
        return new Response(JSON.stringify({ accepted: true, error: null, revision: 2, sheet: updated }), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
      }
      return new Response(JSON.stringify({}), { status: 404, headers: { "content-type": "application/json" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      renderWithProviders(<ActorSheetStandalone actorId="hero-1" />, {
        queryClient: clientWith("hero-1")
      });
      await userEvent.setup().click(screen.getByTestId("actor-sheet-tab-aptitudes"));
      expect(screen.getByTestId("sheet-attributes-panel")).toBeInTheDocument();
      expect(screen.getByTestId("attribute-score-value-Might")).toHaveTextContent("1");
      await userEvent.setup().click(screen.getByTestId("attribute-allocate-Might"));
      await vi.waitFor(() => {
        expect(screen.getByTestId("attribute-score-value-Might")).toHaveTextContent("2");
      });
      const allocateCall = fetchMock.mock.calls.find(([url]) => String(url).includes("/attributes/allocate"));
      expect(allocateCall).toBeTruthy();
      expect(String(allocateCall![0])).toContain("/api/actors/hero-1/attributes/allocate");
      const body = JSON.parse(String((allocateCall![1] as RequestInit).body));
      expect(body).toMatchObject({ attributeId: "Might", points: 1, expectedRevision: 1 });
      expect((allocateCall![1] as RequestInit).method).toBe("POST");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("offers create/preset even when an actor is already loaded (embedded reachable flow)", async () => {
    renderWithProviders(<ActorSheetStandalone actorId="hero-1" />, {
      queryClient: clientWith("hero-1")
    });
    expect(await screen.findByTestId("actor-create-open")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByTestId("actor-create-open"));
    expect(screen.getByTestId("actor-create-form")).toBeInTheDocument();
    expect(screen.getByTestId("actor-create-preset")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByTestId("actor-create-cancel"));
    expect(screen.getByTestId("actor-panel")).toBeInTheDocument();
  });

  it("creates/applies a preset in the embedded Studio session flow and keeps the same bound actor id", async () => {
    const updated = sheetDto("hero-1");
    updated.displayName = "Garrick";
    updated.level = 2;
    updated.revision = 2;
    updated.attributes = {
      ...updated.attributes!,
      totalPoints: 15,
      unspentPoints: 12,
      scores: { ...updated.attributes!.scores, Might: 3, Vigor: 2 }
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/studio/sessions/session-a/actor")) {
        return new Response(JSON.stringify({
          accepted: true,
          created: false,
          appliedPreset: "pc-veteran",
          actorId: "hero-1",
          sheet: updated
        }), { status: 200, headers: { "content-type": "application/json" } });
      }
      if (url.includes("/api/actors/hero-1/sheet")) {
        return new Response(JSON.stringify(updated), { status: 200, headers: { "content-type": "application/json" } });
      }
      if (url.includes("/api/unique/actors/hero-1")) {
        return new Response(JSON.stringify({ ...actorDto("hero-1"), level: 2 }), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
      }
      return new Response(JSON.stringify({}), { status: 404, headers: { "content-type": "application/json" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    window.history.replaceState(null, "", "/keepverse-menu/?embed=1&actor=hero-1&session=session-a");
    try {
      renderWithProviders(<ActorSheetStandalone actorId="hero-1" />, {
        queryClient: clientWith("hero-1")
      });
      await userEvent.setup().click(screen.getByTestId("actor-create-open"));
      fireEvent.change(screen.getByTestId("actor-create-name"), { target: { value: "Garrick" } });
      fireEvent.change(screen.getByTestId("actor-create-preset"), { target: { value: "pc-veteran" } });
      await userEvent.setup().click(screen.getByTestId("actor-create-submit"));
      await vi.waitFor(() => {
        expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/api/studio/sessions/session-a/actor"))).toBe(true);
      });
      const call = fetchMock.mock.calls.find(([url]) => String(url).includes("/api/studio/sessions/session-a/actor"))!;
      const body = JSON.parse(String((call[1] as RequestInit).body));
      expect(body).toMatchObject({ displayName: "Garrick", presetId: "pc-veteran" });
      await userEvent.setup().click(screen.getByTestId("actor-sheet-tab-aptitudes"));
      await vi.waitFor(() => {
        expect(screen.getByTestId("attribute-score-value-Might")).toHaveTextContent("3");
      });
      expect(window.location.search).toContain("actor=hero-1");
    } finally {
      window.history.replaceState(null, "", "/");
      vi.unstubAllGlobals();
    }
  });

  it("creates a preset character through POST /api/characters and opens the unified sheet at the new actor id", async () => {
    const created = sheetDto("new-hero");
    created.displayName = "Garrick";
    created.level = 2;
    created.revision = 1;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/characters")) {
        return new Response(JSON.stringify({
          accepted: true,
          replayed: false,
          actor: { ...actorDto("new-hero"), level: 2 },
          presetId: "pc-veteran",
          revision: 1,
          sheet: created
        }), { status: 200, headers: { "content-type": "application/json" } });
      }
      if (url.includes("/api/unique/actors/new-hero")) {
        return new Response(JSON.stringify({ ...actorDto("new-hero"), level: 2 }), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
      }
      return new Response(JSON.stringify({}), { status: 404, headers: { "content-type": "application/json" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      renderWithProviders(<ActorSheetStandalone actorId="" />, { queryClient: createTestQueryClient() });
      fireEvent.change(screen.getByTestId("actor-create-name"), { target: { value: "Garrick" } });
      fireEvent.change(screen.getByTestId("actor-create-preset"), { target: { value: "pc-veteran" } });
      await userEvent.setup().click(screen.getByTestId("actor-create-submit"));
      await screen.findByTestId("actor-sheet-standalone");
      const createCall = fetchMock.mock.calls.find(([url]) => String(url).includes("/api/characters"));
      expect(createCall).toBeTruthy();
      const body = JSON.parse(String((createCall![1] as RequestInit).body));
      expect(body).toMatchObject({ displayName: "Garrick", presetId: "pc-veteran", kind: "pc" });
      await vi.waitFor(() => {
        expect(screen.getByTestId("actor-sheet-tab-condition")).toBeInTheDocument();
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
