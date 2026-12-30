import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { adaptActor } from "@/contract/adapt";
import { queryKeys } from "@/lib/bus/keys";
import { useUniqueActor, useCreateUnifiedCharacter } from "@/lib/bus";
import { sendJson } from "@/lib/bus/rest";
import { Button } from "@/ui";
import { ActorPanel, type ActorPanelRole } from "./ActorPanel";
import type { ActorRungState } from "./actorRungState";

/**
 * Self-loading ActorSheet host. The sheet itself never loads an actor: callers hand it an
 * `ActorRungState` built from whatever page state they already have. That made the one sheet
 * impossible to open on its own (embed, deep link, another window) — every host had to re-do the
 * fetch and adapter.
 *
 * This host owns the two reads the sheet needs for a known id (`GET /api/unique/actors/{id}` and,
 * inside ActorPanel, `GET /api/actors/{id}/sheet`) and the create/preset entry (AE-1.3, W4):
 *   - no actor / unknown id -> unified create form;
 *   - embedded Studio menu (session=<id>) -> create goes through the session-aware ensure gate so
 *     the actor stays bound to the same Studio session (fresh actor applies the preset IN PLACE,
 *     preserving the actor id);
 *   - standalone -> POST unified `/api/characters` (via `/keepverse-api/characters` when embedded
 *     under the Marinara proxy to avoid upstream `/api/characters` route collision).
 * It also emits `keepverse-studio-sheet` ready/created messages to an embedding parent and reads
 * `locale`.
 */
export function readStandaloneActorId(url: string = window.location.href): string {
  try {
    return new URL(url).searchParams.get("actor")?.trim() ?? "";
  } catch {
    return "";
  }
}

function readStandaloneSessionId(url: string = window.location.href): string {
  try {
    return new URL(url).searchParams.get("session")?.trim() ?? "";
  } catch {
    return "";
  }
}

function readLocale(url: string = window.location.href): string {
  try {
    const raw = new URL(url).searchParams.get("locale") ?? "en";
    return raw.toLowerCase().startsWith("vi") ? "vi" : "en";
  } catch {
    return "en";
  }
}

function postSheetMessage(action: "ready" | "created" | "allocated", actorId: string): void {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "keepverse-studio-sheet", action, actorId }, window.location.origin);
    }
  } catch {
    /* no parent window (tests/standalone) */
  }
}

type SessionEnsureResponse = {
  accepted?: boolean;
  actorId?: string;
  sheet?: unknown;
  error?: string;
  detail?: string;
};

function CreateCharacterEntry({
  onCreated,
  onCancel,
  sessionId
}: {
  onCreated: (actorId: string) => void;
  onCancel?: () => void;
  sessionId?: string;
}) {
  const qc = useQueryClient();
  const create = useCreateUnifiedCharacter();
  const [displayName, setDisplayName] = useState("Adventurer");
  const [presetId, setPresetId] = useState("pc-default");
  const [error, setError] = useState<string | null>(null);
  const [sessionPending, setSessionPending] = useState(false);
  const requestIdRef = useRef<string>(
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `standalone-${Math.random().toString(36).slice(2)}`
  );
  const pending = sessionPending || create.isPending;

  const applyCreatedSheet = useCallback(
    (actorId: string, sheet?: unknown) => {
      if (sheet) qc.setQueryData(queryKeys.actorSheet(actorId), sheet as never);
      void qc.invalidateQueries({ queryKey: queryKeys.actorSheet(actorId) });
      void qc.invalidateQueries({ queryKey: queryKeys.uniqueActor(actorId) });
      onCreated(actorId);
      postSheetMessage("created", actorId);
    },
    [onCreated, qc]
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const name = displayName.trim();
    if (!name) {
      setError("Character name is required");
      return;
    }
    setError(null);
    if (sessionId) {
      setSessionPending(true);
      try {
        const response = await sendJson<SessionEnsureResponse>(
          `/api/studio/sessions/${encodeURIComponent(sessionId)}/actor`,
          "POST",
          { displayName: name, presetId, idempotencyKey: requestIdRef.current }
        );
        if (response.accepted === false || !response.actorId) {
          throw new Error(response.detail ?? response.error ?? "Character creation failed");
        }
        applyCreatedSheet(response.actorId, response.sheet);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Character creation failed");
      } finally {
        setSessionPending(false);
      }
      return;
    }
    create.mutate(
      {
        displayName: name,
        presetId,
        kind: presetId.startsWith("npc") ? "npc" : "pc",
        idempotencyKey: requestIdRef.current
      },
      {
        onSuccess: (result) => applyCreatedSheet(result.actor.instanceId, result.sheet),
        onError: (err) => setError(err instanceof Error ? err.message : "Character creation failed")
      }
    );
  };

  return (
    <form
      onSubmit={(event) => void submit(event)}
      data-testid="actor-create-form"
      className="mx-auto mt-16 flex max-w-sm flex-col gap-3 rounded-sm border border-border bg-soil-raised p-4"
    >
      <h2 className="font-display text-lg text-text">Create a character</h2>
      <label className="flex flex-col gap-1 text-sm text-text">
        <span>Name</span>
        <input
          data-testid="actor-create-name"
          className="rounded-sm border border-border-control bg-panel-inset px-2 py-1"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={80}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-text">
        <span>Preset</span>
        <select
          data-testid="actor-create-preset"
          className="rounded-sm border border-border-control bg-panel-inset px-2 py-1"
          value={presetId}
          onChange={(event) => setPresetId(event.target.value)}
        >
          <option value="pc-default">PC — Default (level 1)</option>
          <option value="pc-veteran">PC — Veteran (level 2, gear)</option>
          <option value="npc-default">NPC — Default</option>
        </select>
      </label>
      <Button type="submit" data-testid="actor-create-submit" disabled={pending}>
        {pending ? "Creating…" : "Create character"}
      </Button>
      {onCancel ? (
        <Button type="button" variant="ghost" data-testid="actor-create-cancel" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      ) : null}
      {error ? (
        <p className="text-xs text-bad" role="alert" data-testid="actor-create-error">
          {error}
        </p>
      ) : null}
    </form>
  );
}

export function ActorSheetStandalone({
  actorId,
  role = "creature",
  onClose
}: {
  actorId: string;
  role?: ActorPanelRole;
  onClose?: () => void;
}) {
  const [effectiveActorId, setEffectiveActorId] = useState(actorId.trim());
  useEffect(() => {
    setEffectiveActorId(actorId.trim());
  }, [actorId]);
  const id = effectiveActorId;
  const sessionId = readStandaloneSessionId();
  const actor = useUniqueActor(id || null);
  const [open, setOpen] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    document.documentElement.lang = readLocale();
  }, []);

  const handleOpenChange = useCallback(
    (next: boolean) => {
      setOpen(next);
      if (!next) onClose?.();
    },
    [onClose]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      handleOpenChange(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, handleOpenChange]);

  const state: ActorRungState = !id
    ? { kind: "empty" }
    : actor.isLoading
      ? { kind: "loading" }
      : actor.isError
        ? { kind: "error", message: "Could not load actor" }
        : actor.data == null
          ? { kind: "empty" }
          : { kind: "ready", data: adaptActor(actor.data) };

  useEffect(() => {
    if (state.kind === "ready") postSheetMessage("ready", state.data.instanceId);
  }, [state.kind, state.kind === "ready" ? state.data.instanceId : ""]);

  const onCreated = useCallback((newActorId: string) => {
    setShowCreate(false);
    setEffectiveActorId(newActorId);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("actor", newActorId);
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* window unavailable */
    }
  }, []);

  if (!open) {
    return (
      <div className="flex h-screen items-center justify-center bg-soil" data-testid="actor-sheet-standalone-closed">
        <Button size="sm" data-testid="actor-sheet-standalone-reopen" onClick={() => setOpen(true)}>
          Open actor sheet
        </Button>
      </div>
    );
  }

  if (state.kind === "loading") {
    return (
      <div data-testid="actor-sheet-standalone">
        <ActorPanel state={state} open={open} onOpenChange={handleOpenChange} role={role} />
      </div>
    );
  }

  if (state.kind === "ready" && showCreate) {
    return (
      <div data-testid="actor-sheet-standalone">
        <CreateCharacterEntry
          sessionId={sessionId || undefined}
          onCreated={onCreated}
          onCancel={() => setShowCreate(false)}
        />
      </div>
    );
  }

  if (state.kind === "ready") {
    return (
      <div data-testid="actor-sheet-standalone">
        <ActorPanel
          state={state}
          open={open}
          onOpenChange={handleOpenChange}
          role={role}
          onCreatePreset={() => setShowCreate(true)}
        />
      </div>
    );
  }

  // empty / unknown actor OR transport error: offer the unified create entry instead of inventing data.
  return (
    <div data-testid="actor-sheet-standalone">
      <CreateCharacterEntry sessionId={sessionId || undefined} onCreated={onCreated} />
      {state.kind === "error" ? (
        <p className="mx-auto mt-4 max-w-sm text-center text-xs text-bad" role="alert" data-testid="actor-standalone-error">
          {state.message}
        </p>
      ) : null}
      {state.kind === "empty" && id ? (
        <p className="mx-auto mt-4 max-w-sm text-center text-xs text-muted" data-testid="actor-create-missing-note">
          Actor {id} was not found. Create a unified character above or open another actor id.
        </p>
      ) : null}
    </div>
  );
}
