import {
  cloneView,
  refusalOutcome,
  type Cell,
  type CommandOutcome,
  type LocationCommand,
  type LocationRef,
  type LocationView,
  type LocationLayer,
  type LocationSpot,
  type LocationActor,
} from "../../src/contracts.ts";
import { validateCommandEnvelope, validateCommandForView } from "../../src/commands.ts";
import type { LocationCommandPort, LocationReadPort } from "../../src/ports.ts";

const TOWN_ID = "fixture-town";
const DUNGEON_ID = "fixture-dungeon";
const INTERIOR_ID = "fixture-interior";

function grid(width: number, height: number): unknown[] {
  return Array.from({ length: width * height }, () => null);
}

function layer(id: string, role: LocationLayer["role"], width: number, height: number): LocationLayer {
  return { id, role, tiles: grid(width, height) as Array<string | null> };
}

function setTile(target: LocationLayer, width: number, x: number, y: number, tile: string | null): void {
  target.tiles[y * width + x] = tile;
}

function makeTown(): LocationView {
  const width = 12;
  const height = 9;
  const ground = layer("ground", "ground", width, height);
  const decor = layer("decor", "decor", width, height);
  const overlay = layer("overlay", "overlay", width, height);
  const walkable = Array.from({ length: width * height }, () => true);
  const spots: LocationSpot[] = [];
  const actors: LocationActor[] = [];
  const exits: LocationView["exits"] = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let tile = "terrain.ground";
      if (y === 4 || x === 5) tile = "terrain.street";
      if (x >= 5 && x <= 7 && y >= 5 && y <= 6) tile = "terrain.square";
      setTile(ground, width, x, y, tile);
    }
  }
  // Pond on the left edge, blocked.
  for (const [x, y] of [
    [0, 6],
    [1, 6],
    [0, 7],
    [1, 7],
  ] as const) {
    setTile(ground, width, x, y, "terrain.water");
    walkable[y * width + x] = false;
  }
  // A few trees and a stall.
  for (const [x, y, tile] of [
    [0, 1, "prop.tree"],
    [1, 1, "prop.tree"],
    [10, 1, "prop.tree"],
    [11, 1, "prop.tree"],
    [4, 6, "prop.stall"],
    [9, 7, "prop.well"],
  ] as const) {
    setTile(decor, width, x, y, tile);
    if (tile === "prop.tree" || tile === "prop.well") walkable[y * width + x] = false;
  }

  const addBuilding = (id: string, x: number, y: number, w: number, h: number, door: Cell) => {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
        const roof = yy < y + h - 1;
        setTile(overlay, width, xx, yy, roof ? "building.roof" : "building.wall");
        walkable[yy * width + xx] = false;
      }
    }
    setTile(overlay, width, door.x, door.y, "building.door");
    // The spot anchor is the walkable cell in front of the building.
    const anchor = { x: door.x, y: door.y + 1 };
    spots.push({
      id,
      kind: "building",
      cell: anchor,
      area: { x, y, w, h },
      selectable: true,
      label: id === "home-1" ? "Home" : id === "hall" ? "Hall" : id === "inn" ? "Inn" : id,
    });
  };

  addBuilding("home-1", 2, 2, 3, 2, { x: 3, y: 3 });
  addBuilding("hall", 7, 2, 3, 2, { x: 8, y: 3 });
  addBuilding("inn", 2, 7, 3, 2, { x: 3, y: 7 });

  const squareCell = { x: 6, y: 6 };
  spots.push({ id: "square", kind: "square", cell: squareCell, area: { x: 5, y: 5, w: 3, h: 2 }, selectable: true, label: "Square" });

  actors.push({ id: "party", cell: { ...squareCell }, facing: "s", visual: "actor.party", isParty: true });
  actors.push({ id: "villager-1", cell: { x: 7, y: 6 }, facing: "w", visual: "actor.villager" });
  actors.push({ id: "merchant-1", cell: { x: 4, y: 7 }, facing: "e", visual: "actor.merchant" });
  exits.push({ id: "host-leave", cell: { x: 0, y: 8 }, kind: "host-leave", labelKey: "location.exit.leaveTown" });

  return {
    ref: { kind: "town", id: TOWN_ID },
    kind: "town",
    name: "Fixture Town",
    revision: "fixture-town-v1",
    hour: 10,
    grid: { width, height, walkable },
    layers: [ground, decor, overlay],
    spots,
    actors,
    exits,
    capabilities: ["walk-spot"],
  };
}

function makeDungeon(): LocationView {
  const width = 11;
  const height = 8;
  const ground = layer("ground", "ground", width, height);
  const decor = layer("decor", "decor", width, height);
  const overlay = layer("overlay", "overlay", width, height);
  const walkable = Array.from({ length: width * height }, () => false);
  const exitCell = { x: 1, y: 1 };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const border = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      if (border) {
        setTile(ground, width, x, y, "dungeon.rock");
      } else {
        setTile(ground, width, x, y, "dungeon.floor");
        walkable[y * width + x] = true;
      }
    }
  }
  // A wall block and a liquid patch.
  for (const [x, y, tile] of [
    [4, 2, "dungeon.wall"],
    [4, 3, "dungeon.wall"],
    [8, 5, "dungeon.liquid"],
    [9, 5, "dungeon.liquid"],
    [8, 6, "dungeon.liquid"],
  ] as const) {
    setTile(ground, width, x, y, tile);
    walkable[y * width + x] = false;
  }
  setTile(decor, width, 6, 2, "dungeon.prop.0");
  setTile(decor, width, 7, 2, "dungeon.prop.1");
  setTile(overlay, width, exitCell.x, exitCell.y, "prop.exit");
  const partyCell = { x: 2, y: 2 };
  return {
    ref: { kind: "dungeon", id: DUNGEON_ID },
    kind: "dungeon",
    name: "Fixture Cave",
    revision: "fixture-dungeon-v1",
    hour: 10,
    grid: { width, height, walkable },
    layers: [ground, decor, overlay],
    spots: [],
    actors: [
      { id: "party", cell: partyCell, facing: "e", visual: "actor.party", isParty: true },
      { id: "guard-1", cell: { x: 8, y: 2 }, facing: "w", visual: "actor.guard" },
    ],
    exits: [{ id: "way-out", cell: exitCell, kind: "way-out", labelKey: "location.exit.wayOut" }],
    capabilities: ["walk-cell"],
    hand: false,
  };
}

function makeInterior(): LocationView {
  const width = 8;
  const height = 5;
  const ground = layer("ground", "ground", width, height);
  const decor = layer("decor", "decor", width, height);
  const overlay = layer("overlay", "overlay", width, height);
  const walkable = Array.from({ length: width * height }, () => false);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const border = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      if (border) {
        setTile(ground, width, x, y, "interior.wall");
      } else {
        setTile(ground, width, x, y, "interior.floor");
        walkable[y * width + x] = true;
      }
    }
  }
  const door = { x: 4, y: height - 1 };
  setTile(ground, width, door.x, door.y, "interior.door");
  walkable[door.y * width + door.x] = true;
  for (const [x, y, tile] of [
    [1, 1, "furniture.bed"],
    [5, 1, "furniture.table"],
    [6, 1, "furniture.chair"],
    [1, 2, "furniture.chest"],
  ] as const) {
    setTile(decor, width, x, y, tile);
    walkable[y * width + x] = false;
  }
  const partyCell = { x: 4, y: height - 2 };
  return {
    ref: { kind: "interior", id: INTERIOR_ID },
    kind: "interior",
    name: "Fixture Home",
    revision: "fixture-interior-v1",
    hour: 10,
    grid: { width, height, walkable },
    layers: [ground, decor, overlay],
    spots: [],
    actors: [{ id: "party", cell: partyCell, facing: "n", visual: "actor.party", isParty: true }],
    exits: [{ id: "door", cell: door, kind: "door", labelKey: "location.exit.door" }],
    capabilities: [],
  };
}

export function fixtureRef(kind: LocationRef["kind"]): LocationRef {
  if (kind === "town") return { kind, id: TOWN_ID };
  if (kind === "dungeon") return { kind, id: DUNGEON_ID };
  return { kind, id: INTERIOR_ID };
}

export function fixtureView(kind: LocationRef["kind"]): LocationView {
  if (kind === "town") return makeTown();
  if (kind === "dungeon") return makeDungeon();
  return makeInterior();
}

/** Deterministic in-memory owner used by L0 tests and the standalone viewer fixture mode. */
export class FixtureLocationAdapter implements LocationReadPort, LocationCommandPort {
  private readonly views = new Map<string, LocationView>();
  private readonly outcomes = new Map<string, CommandOutcome>();
  private revisionCounter = 0;
  private callCount = 0;
  private failNextRead = false;

  constructor() {
    this.views.set("town", makeTown());
    this.views.set("dungeon", makeDungeon());
    this.views.set("interior", makeInterior());
  }

  simulateReadFailureOnce(): void {
    this.failNextRead = true;
  }

  getCallCount(): number {
    return this.callCount;
  }

  async read(ref: LocationRef): Promise<LocationView> {
    this.callCount += 1;
    if (this.failNextRead) {
      this.failNextRead = false;
      throw new Error("simulated read failure");
    }
    const view = this.views.get(ref.kind);
    if (!view) throw new Error(`No fixture for ${ref.kind}`);
    const cloned = cloneView(view);
    if (ref.kind === "interior") {
      cloned.ref = { kind: "interior", id: ref.id || INTERIOR_ID };
    } else {
      cloned.ref = { ...view.ref };
    }
    return cloned;
  }

  async submit(ref: LocationRef, command: LocationCommand): Promise<CommandOutcome> {
    this.callCount += 1;
    const prior = this.outcomes.get(command.requestId);
    if (prior) {
      return {
        ...prior,
        receipt: { ...prior.receipt, replayed: true },
        view: prior.view ? cloneView(prior.view) : null,
      };
    }
    const stored = this.views.get(ref.kind);
    if (!stored) throw new Error(`No fixture for ${ref.kind}`);
    const view = cloneView(stored);
    if (ref.kind === "interior") view.ref = { kind: "interior", id: ref.id || INTERIOR_ID };
    const envelope = validateCommandEnvelope(command);
    if (!envelope.ok) return refusalOutcome(command.requestId, envelope.code, "location.bad_command");
    const allowed = validateCommandForView(view, envelope.value);
    if (!allowed.ok) {
      const refusal = refusalOutcome(command.requestId, allowed.code, "location.bad_command");
      this.outcomes.set(command.requestId, refusal);
      return refusal;
    }
    const normalized = allowed.value;
    const party = view.actors.find((actor) => actor.isParty);
    if (!party) return refusalOutcome(command.requestId, "invalid_view", "location.error.invalid");

    if (normalized.type === "leave") {
      if (ref.kind !== "dungeon") {
        return refusalOutcome(command.requestId, "unsupported_command", "location.bad_command");
      }
      const exit = view.exits.find((entry) => entry.kind === "way-out");
      if (!exit || party.cell.x !== exit.cell.x || party.cell.y !== exit.cell.y) {
        return refusalOutcome(command.requestId, "not_at_exit", "location.refused.notAtExit");
      }
      const outcome: CommandOutcome = {
        receipt: { requestId: normalized.requestId, accepted: true, replayed: false, ownerReceiptId: `fixture-${++this.revisionCounter}` },
        view: null,
        exited: true,
      };
      this.outcomes.set(normalized.requestId, outcome);
      return outcome;
    }

    const target = normalized.target;
    let destination: Cell;
    if (target.kind === "spot") {
      const spot = view.spots.find((entry) => entry.id === target.spotId);
      if (!spot) return refusalOutcome(normalized.requestId, "unknown_target", "location.bad_command");
      destination = { ...spot.cell };
    } else {
      destination = { x: target.x, y: target.y };
    }
    if (party.cell.x === destination.x && party.cell.y === destination.y) {
      const refusal = refusalOutcome(normalized.requestId, "already_there", "location.refused.alreadyThere");
      this.outcomes.set(normalized.requestId, refusal);
      return refusal;
    }
    const from = { ...party.cell };
    const path = manhattanPath(party.cell, destination);
    party.cell = { ...destination };
    if (path.length > 1) {
      const prev = path[path.length - 2] ?? party.cell;
      party.facing = destination.y > prev.y ? "s" : destination.y < prev.y ? "n" : destination.x > prev.x ? "e" : "w";
    }
    this.revisionCounter += 1;
    view.revision = `${ref.kind}-fixture-v${this.revisionCounter + 1}`;
    if (typeof view.hour === "number") view.hour = (view.hour + 1) % 24;
    if (ref.kind === "dungeon") {
      const exit = view.exits.find((entry) => entry.kind === "way-out");
      const atExit = Boolean(exit && party.cell.x === exit.cell.x && party.cell.y === exit.cell.y);
      view.capabilities = atExit ? ["walk-cell", "leave"] : ["walk-cell"];
    }
    this.views.set(ref.kind, cloneView(view));
    const outcome: CommandOutcome = {
      receipt: {
        requestId: normalized.requestId,
        accepted: true,
        replayed: false,
        minutes: 1,
        position: { ...destination },
        ownerReceiptId: `fixture-${this.revisionCounter}`,
      },
      view: cloneView(view),
      transition: { actorId: party.id, from, path },
    };
    this.outcomes.set(normalized.requestId, outcome);
    return outcome;
  }
}

function manhattanPath(from: Cell, to: Cell): Cell[] {
  const path: Cell[] = [];
  let x = from.x;
  let y = from.y;
  while (x !== to.x) {
    x += Math.sign(to.x - x);
    path.push({ x, y });
  }
  while (y !== to.y) {
    y += Math.sign(to.y - y);
    path.push({ x, y });
  }
  return path;
}

export { TOWN_ID, DUNGEON_ID, INTERIOR_ID };
