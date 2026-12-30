import { afterEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";
import { LegionBattlePage } from "./LegionBattlePage";

/**
 * Shapes below are the server's own live responses (boot e2e, seed 42): units list and
 * the preset battle's final state. The request assertion pins the page to POST exactly
 * the preset armies — the view computes no rule of its own.
 */
const UNITS = [
  { id: "fantasy.spearman", name: "Spearman", tier: 1, role: "melee", size: "single", flying: false, speed: 4 },
  { id: "fantasy.bowman", name: "Bowman", tier: 2, role: "ranged", size: "single", flying: false, speed: 4 },
  { id: "fantasy.gryphon", name: "Gryphon", tier: 3, role: "melee", size: "double", flying: true, speed: 7 },
];
const BATTLE = {
  victorSide: "squad",
  rounds: 2,
  log: ["r1 squad:0 moves (no target in reach)", "r2 squad:0 -> wave:0 hp=0"],
  actors: [
    { key: "squad:0", side: "squad", unitId: "fantasy.spearman", unitsRemaining: 7, hpRemaining: 75, survived: true, footprint: [{ col: 4, row: 1 }] },
    { key: "wave:0", side: "wave", unitId: "fantasy.gryphon", unitsRemaining: 0, hpRemaining: 0, survived: false, footprint: [{ col: 5, row: 0 }, { col: 4, row: 0 }] },
  ],
};

describe("LegionBattlePage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("lists units and renders the server battle result", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith("/api/legion/units")) return new Response(JSON.stringify(UNITS), { status: 200 });
      if (url.startsWith("/api/legion/battle")) {
        expect(init?.method).toBe("POST");
        const body = JSON.parse(String(init?.body)) as { seed: number };
        expect(body.seed).toBe(42);
        return new Response(JSON.stringify(BATTLE), { status: 200 });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    renderWithProviders(<LegionBattlePage />);
    expect(await screen.findByText(/fantasy\.spearman t1/)).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Run preset battle" }));
    expect(await screen.findByText(/Victor: squad/)).toBeTruthy();
    expect(screen.getByText(/r2 squad:0 -> wave:0/)).toBeTruthy();
  });
});
