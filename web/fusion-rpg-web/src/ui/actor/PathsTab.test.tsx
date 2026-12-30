import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { PathsTab } from "./PathsTab";

vi.mock("./PassivesTab", () => ({
  PassivesTab: ({ elementTyping }: { elementTyping?: unknown }) => (
    <div data-testid="mock-passives-typing">{JSON.stringify(elementTyping)}</div>
  )
}));

describe("PathsTab sheet typing (AE-3.1 CP3 P1)", () => {
  it("passes known element typing from sheet.elementTyping, not pending ActorView data", () => {
    render(<PathsTab sheet={{
      instanceId: "a1", playerId: 1, side: "plant", typeId: 1, displayName: "Ember",
      level: 5, derived: [], primary: [],
      elementTyping: { primary: "fire", secondary: "earth" },
      paths: { speciesId: "ember", speciesName: "Ember", rank: "chaff", rankDisplayName: "Chaff", trees: [] }
    }} />);
    const text = screen.getByTestId("mock-passives-typing").textContent ?? "";
    expect(text).toContain('"state":"known"');
    expect(text).toContain('"primary":"fire"');
    expect(text).toContain('"secondary":"earth"');
    expect(screen.getByTestId("paths-species")).toHaveTextContent("Ember");
  });
});
