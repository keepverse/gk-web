import Phaser from "phaser";
import { FixtureLocationAdapter, fixtureRef } from "../adapters/fixture/fixture-adapter.ts";
import { HttpLocationAdapter } from "../adapters/http/http-adapter.ts";
import {
  createCommand,
  type Cell,
  type LocationCommand,
  type LocationRef,
  type LocationView,
  type SessionSnapshot,
  type WalkTarget,
} from "../src/index.ts";
import { LocationSession } from "../src/session.ts";
import { createLocationScene } from "./scenes/LocationScene.ts";
import { createTranslator } from "./i18n.ts";
import { validatePackProfile, type PackProfile } from "./assets/profile.ts";

function maybe<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el as T;
}

function randomRequestId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return `loc-${c.randomUUID()}`;
  return `loc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseKind(value: string | null): LocationRef["kind"] {
  return value === "dungeon" || value === "interior" ? value : "town";
}

async function loadProfile(packParam: string | null): Promise<{ profile: PackProfile | null; atlasUrl: string | null }> {
  const packId = packParam?.trim();
  if (!packId || packId === "flat" || packId === "none") return { profile: null, atlasUrl: null };
  try {
    const profileUrl = new URL(`./packs/${encodeURIComponent(packId)}/profile.json`, document.baseURI);
    const response = await fetch(profileUrl, { headers: { accept: "application/json" } });
    if (!response.ok) return { profile: null, atlasUrl: null };
    const validated = validatePackProfile(await response.json());
    if (!validated.ok) return { profile: null, atlasUrl: null };
    const atlasUrl = new URL(`./packs/${encodeURIComponent(packId)}/${validated.profile.atlas.image}`, document.baseURI).href;
    return { profile: validated.profile, atlasUrl };
  } catch {
    return { profile: null, atlasUrl: null };
  }
}

function spotAt(view: LocationView, cell: Cell) {
  return view.spots.find((spot) => {
    if (!spot.selectable) return false;
    if (spot.cell.x === cell.x && spot.cell.y === cell.y) return true;
    if (!spot.area) return false;
    return (
      cell.x >= spot.area.x &&
      cell.x < spot.area.x + spot.area.w &&
      cell.y >= spot.area.y &&
      cell.y < spot.area.y + spot.area.h
    );
  });
}

function partyCell(view: LocationView | null): Cell | null {
  return view?.actors.find((actor) => actor.isParty)?.cell ?? null;
}

function sameCell(a: Cell | null, b: Cell | null): boolean {
  return Boolean(a && b && a.x === b.x && a.y === b.y);
}

async function boot(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const lang = params.get("lang") ?? (navigator.language.toLowerCase().startsWith("vi") ? "vi" : "en");
  document.documentElement.lang = lang;
  const t = createTranslator(lang);
  const packParam = params.get("pack");
  const { profile, atlasUrl } = await loadProfile(packParam);
  const loadedPackId = profile?.id ?? "flat";
  document.body.dataset.locationPack = loadedPackId;

  const initialKind = parseKind(params.get("kind"));
  const fixtureParam = params.get("fixture");
  const useFixture = fixtureParam !== null;
  const chatId = params.get("chatId") ?? "";
  const adapter = useFixture ? new FixtureLocationAdapter() : new HttpLocationAdapter({ chatId });
  if (!useFixture && !chatId) {
    const loading = maybe("hud-loading");
    loading.hidden = false;
    loading.textContent = t("location.error.read");
    return;
  }
  const initialRef: LocationRef = useFixture
    ? fixtureRef(fixtureParam === "dungeon" || fixtureParam === "interior" || fixtureParam === "town" ? fixtureParam : initialKind)
    : { kind: initialKind, id: params.get("id") ?? (initialKind === "interior" ? "home-1" : "current") };

  let sceneInstance: InstanceType<ReturnType<typeof createLocationScene>> | null = null;
  let activeRef: LocationRef = { ...initialRef };
  let returnTownRef: LocationRef | null = null;
  let selectedSpotId: string | null = null;
  let game: Phaser.Game | null = null;
  let lastSnapshot: SessionSnapshot = {
    state: "closed",
    ref: null,
    view: null,
    issue: null,
    lastOutcome: null,
    interactive: true,
    inFlightRequestId: null,
  };
  const session = new LocationSession({
    read: adapter,
    command: adapter,
    onSnapshot: (snapshot) => {
      sceneInstance?.setSnapshot(snapshot);
      updateHud(snapshot);
    },
  });

  const hudKind = maybe("hud-kind");
  const hudName = maybe("hud-name");
  const hudHour = maybe("hud-hour");
  const hudPack = maybe("hud-pack");
  const hudHint = maybe("hud-hint");
  const hudMessage = maybe("hud-message");
  const hudLoading = maybe("hud-loading");
  const btnLeaveHost = maybe<HTMLButtonElement>("btn-leave-host");
  const btnGoInside = maybe<HTMLButtonElement>("btn-go-inside");
  const btnLeaveOwner = maybe<HTMLButtonElement>("btn-leave-owner");
  const btnRetry = maybe<HTMLButtonElement>("btn-retry");
  // Initial host state comes from the URL (prevents a mount-during-stream race); later updates
  // arrive over the same-origin parent message channel.
  session.setInteractive(!(params.get("interactive") === "0" || params.get("interactive") === "false"));

  function kindTitle(kind: LocationRef["kind"]): string {
    if (kind === "dungeon") return t("location.title.dungeon");
    if (kind === "interior") return t("location.title.interior");
    return t("location.title.town");
  }

  function currentSpot(view: LocationView | null): string | null {
    if (!view || view.kind !== "town") return null;
    if (selectedSpotId) {
      const chosen = view.spots.find((spot) => spot.id === selectedSpotId);
      if (chosen && sameCell(chosen.cell, partyCell(view))) return chosen.id;
    }
    const party = partyCell(view);
    if (!party) return null;
    return view.spots.find((spot) => sameCell(spot.cell, party))?.id ?? null;
  }

  async function submitWalk(target: WalkTarget): Promise<void> {
    const view = lastSnapshot.view;
    if (!view) return;
    const command = createCommand(view, randomRequestId(), { type: "walk", target });
    await session.submit(command);
  }

  function updateHud(snapshot: SessionSnapshot): void {
    lastSnapshot = snapshot;
    const view = snapshot.view;
    const kind = view?.kind ?? snapshot.ref?.kind ?? activeRef.kind;
    document.body.dataset.locationState = snapshot.state;
    document.body.dataset.locationKind = kind;
    document.body.dataset.locationRevision = view?.revision ?? "";
    const party = partyCell(view);
    if (party) {
      document.body.dataset.locationPartyX = String(party.x);
      document.body.dataset.locationPartyY = String(party.y);
    } else {
      delete document.body.dataset.locationPartyX;
      delete document.body.dataset.locationPartyY;
    }
    const refText = snapshot.ref?.id ?? activeRef.id;
    document.body.dataset.locationRef = refText;
    document.body.dataset.locationPack = loadedPackId;

    hudKind.textContent = kindTitle(kind);
    hudName.textContent = view?.name ?? "";
    hudName.hidden = !view?.name;
    hudHour.textContent =
      view && typeof view.hour === "number" ? `${t("location.hud.hour")}: ${String(view.hour).padStart(2, "0")}` : "";
    hudHour.hidden = !view || typeof view.hour !== "number";
    hudPack.textContent = `${t("location.hud.pack")}: ${profile ? profile.id : t("location.hud.flat")}`;

    hudLoading.hidden = snapshot.state !== "loading" && snapshot.state !== "error";
    if (snapshot.state === "loading") hudLoading.textContent = t("location.hud.loading");
    if (snapshot.state === "error") hudLoading.textContent = t("location.hud.offline");
    btnRetry.hidden = snapshot.state !== "error";
    btnRetry.textContent = t("location.action.retry");

    hudMessage.hidden = !snapshot.issue;
    hudMessage.classList.toggle("error", Boolean(snapshot.issue));
    if (snapshot.issue) hudMessage.textContent = t(snapshot.issue.messageKey);

    hudHint.hidden = !view || snapshot.state !== "exploring";
    hudHint.textContent =
      view?.kind === "interior"
        ? t("location.hud.interiorReadOnly")
        : view?.capabilities.includes("walk-cell")
          ? t("location.hud.walkHint")
          : t("location.hud.spotHint");

    const busy = snapshot.state === "submitting" || !snapshot.interactive;
    const spotId = currentSpot(view);
    const chosenSpot = spotId ? view?.spots.find((spot) => spot.id === spotId) : undefined;

    btnLeaveHost.hidden = !(view?.kind === "town");
    btnLeaveHost.textContent = t("location.action.leaveTown");
    btnLeaveHost.disabled = snapshot.state === "submitting";

    const insideAvailable = Boolean(
      view?.kind === "town" &&
        snapshot.state === "exploring" &&
        snapshot.interactive &&
        chosenSpot &&
        chosenSpot.kind === "building" &&
        sameCell(chosenSpot.cell, partyCell(view)),
    );
    const outsideAvailable = view?.kind === "interior";
    btnGoInside.hidden = !(insideAvailable || outsideAvailable);
    btnGoInside.disabled = busy && !outsideAvailable;
    btnGoInside.textContent = outsideAvailable ? t("location.action.goOutside") : t("location.action.goInside");
    btnGoInside.dataset.spot = chosenSpot?.id ?? "";

    const canOwnerLeave = Boolean(view?.capabilities.includes("leave"));
    btnLeaveOwner.hidden = !canOwnerLeave;
    btnLeaveOwner.textContent = t("location.action.leaveDungeon");
    btnLeaveOwner.disabled = busy;

    if (!snapshot.interactive && snapshot.state === "exploring" && !snapshot.issue) {
      hudMessage.hidden = false;
      hudMessage.classList.remove("error");
      hudMessage.textContent = t("location.hud.interactive");
    }
  }

  function postToHost(message: Record<string, unknown>): void {
    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage(message, window.location.origin);
      } catch {
        // Host may be unavailable in standalone dev.
      }
    }
  }

  btnLeaveHost.addEventListener("click", () => {
    if (lastSnapshot.state !== "exploring") return;
    if (window.parent && window.parent !== window) {
      postToHost({ type: "location:leave-host", kind: "town", ref: lastSnapshot.ref });
    } else {
      session.close();
    }
  });

  btnGoInside.addEventListener("click", async () => {
    const view = lastSnapshot.view;
    if (!view || lastSnapshot.state !== "exploring") return;
    if (view.kind === "interior") {
      const back = returnTownRef ?? { kind: "town" as const, id: "current" };
      returnTownRef = null;
      activeRef = back;
      await session.open(back);
      return;
    }
    if (view.kind !== "town") return;
    const spotId = currentSpot(view);
    const spot = spotId ? view.spots.find((entry) => entry.id === spotId) : undefined;
    if (!spot || spot.kind !== "building" || !sameCell(spot.cell, partyCell(view))) return;
    returnTownRef = { ...view.ref };
    selectedSpotId = spot.id;
    const interiorRef: LocationRef = { kind: "interior", id: spot.id };
    activeRef = interiorRef;
    await session.open(interiorRef);
  });

  btnLeaveOwner.addEventListener("click", async () => {
    const view = lastSnapshot.view;
    if (!view || !view.capabilities.includes("leave")) return;
    const command = createCommand(view, randomRequestId(), { type: "leave" });
    const outcome = await session.submit(command);
    if (outcome.receipt.accepted && outcome.exited) postToHost({ type: "location:exit", kind: "dungeon" });
  });

  btnRetry.addEventListener("click", async () => {
    const ref = lastSnapshot.ref ?? activeRef;
    activeRef = ref;
    await session.open(ref);
  });

  window.addEventListener("message", (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    if (event.source !== window.parent) return;
    const data = (event.data ?? {}) as { type?: unknown; interactive?: unknown };
    if (data.type === "location:set-interactive" && typeof data.interactive === "boolean") {
      session.setInteractive(data.interactive);
    }
  });
  // Ready handshake: the host re-sends its latest interactive prop after this listener exists.
  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ type: "location:ready", kind: initialRef.kind }, window.location.origin);
  }

  let resolveSceneReady: () => void = () => {};
  const sceneReady = new Promise<void>((resolve) => { resolveSceneReady = resolve; });
  const sceneClass = createLocationScene({
    profile,
    atlasUrl,
    onPickCell: (cell) => void handlePick(cell),
    onReady: () => resolveSceneReady(),
  });

  async function handlePick(cell: Cell): Promise<void> {
    const snapshot = lastSnapshot;
    const view = snapshot.view;
    if (!view || snapshot.state !== "exploring") return;
    if (view.kind === "town" && view.capabilities.includes("walk-spot")) {
      const spot = spotAt(view, cell);
      if (!spot) return;
      selectedSpotId = spot.id;
      if (sameCell(spot.cell, partyCell(view))) {
        updateHud(lastSnapshot);
        sceneInstance?.setSnapshot(lastSnapshot);
        return;
      }
      await submitWalk({ kind: "spot", spotId: spot.id });
      return;
    }
    if (view.capabilities.includes("walk-cell")) {
      await submitWalk({ kind: "cell", x: cell.x, y: cell.y });
    }
  }

  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "stage-wrap",
    backgroundColor: "#14181d",
    scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
    scene: [sceneClass],
    render: { antialias: false, pixelArt: true },
  });
  await sceneReady;
  sceneInstance = game.scene.getScene("location") as InstanceType<typeof sceneClass>;
  sceneInstance.setSnapshot(session.getSnapshot());
  updateHud(session.getSnapshot());

  if (params.has("test")) {
    (window as unknown as Record<string, unknown>).__locationMapTest = {
      getSnapshot: () => session.getSnapshot(),
      getActiveRef: () => ({ ...activeRef }),
      cellToClient: (cell: Cell) => sceneInstance?.cellToClient(cell) ?? null,
      debugState: () => sceneInstance?.debugState() ?? null,
      setInteractive: (value: boolean) => session.setInteractive(value),
      submit: (requestId: string, input: { type: "walk"; target: WalkTarget } | { type: "leave" }) => {
        const view = session.getSnapshot().view;
        if (!view) return Promise.resolve(null);
        const command: LocationCommand = createCommand(view, requestId, input);
        return session.submit(command);
      },
      open: (ref: LocationRef) => {
        activeRef = ref;
        return session.open(ref);
      },
      closed: () => session.getSnapshot().state === "closed",
    };
  }

  const initialOpened = await session.open(initialRef);
  if (!initialOpened) updateHud(session.getSnapshot());
}

void boot();
