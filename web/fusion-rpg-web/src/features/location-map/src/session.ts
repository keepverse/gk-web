import {
  cloneView,
  refusalOutcome,
  validateLocationRef,
  validateLocationView,
  type CommandOutcome,
  type LocationCommand,
  type LocationRef,
  type LocationView,
} from "./contracts.ts";
import { validateCommandEnvelope, validateCommandForView } from "./commands.ts";
import type { LocationCommandPort, LocationReadPort } from "./ports.ts";

export type SessionState = "closed" | "loading" | "exploring" | "submitting" | "error";

export interface SessionIssue {
  code: string;
  messageKey: string;
}

export interface SessionSnapshot {
  state: SessionState;
  ref: LocationRef | null;
  view: LocationView | null;
  issue: SessionIssue | null;
  lastOutcome: CommandOutcome | null;
  interactive: boolean;
  inFlightRequestId: string | null;
}

export interface LocationSessionOptions {
  read: LocationReadPort;
  command: LocationCommandPort;
  newRequestId?: () => string;
  onSnapshot?: (snapshot: SessionSnapshot) => void;
}

const MAX_CACHED_OUTCOMES = 64;

function defaultRequestId(): string {
  const cryptoObj = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoObj?.randomUUID) return `loc-${cryptoObj.randomUUID()}`;
  return `loc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isOutcomeShape(value: unknown): value is CommandOutcome {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as CommandOutcome).receipt === "object" &&
    (value as CommandOutcome).receipt !== null &&
    typeof (value as CommandOutcome).receipt.accepted === "boolean" &&
    typeof (value as CommandOutcome).receipt.requestId === "string"
  );
}

export class LocationSession {
  private readonly readPort: LocationReadPort;
  private readonly commandPort: LocationCommandPort;
  private readonly onSnapshot?: (snapshot: SessionSnapshot) => void;
  private readonly listeners = new Set<(snapshot: SessionSnapshot) => void>();
  private readonly cachedOutcomes = new Map<string, CommandOutcome>();
  private readonly inFlight = new Map<string, Promise<CommandOutcome>>();
  private state: SessionState = "closed";
  private ref: LocationRef | null = null;
  private view: LocationView | null = null;
  private issue: SessionIssue | null = null;
  private lastOutcome: CommandOutcome | null = null;
  private interactive = true;
  private inFlightRequestId: string | null = null;
  private epoch = 0;

  constructor(options: LocationSessionOptions) {
    this.readPort = options.read;
    this.commandPort = options.command;
    void defaultRequestId;
    this.onSnapshot = options.onSnapshot;
  }

  getSnapshot(): SessionSnapshot {
    return {
      state: this.state,
      ref: this.ref ? { ...this.ref } : null,
      view: this.view ? cloneView(this.view) : null,
      issue: this.issue ? { ...this.issue } : null,
      lastOutcome: this.lastOutcome,
      interactive: this.interactive,
      inFlightRequestId: this.inFlightRequestId,
    };
  }

  subscribe(listener: (snapshot: SessionSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snapshot = this.getSnapshot();
    try {
      this.onSnapshot?.(snapshot);
    } catch {
      // Listener errors must not break session transitions.
    }
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // Isolate subscriber failures.
      }
    }
  }

  private setIssue(code: string | null, messageKey = "location.refused"): void {
    this.issue = code ? { code, messageKey } : null;
  }

  private cacheOutcome(outcome: CommandOutcome): void {
    const id = outcome.receipt.requestId;
    if (!id) return;
    if (this.cachedOutcomes.has(id)) this.cachedOutcomes.delete(id);
    this.cachedOutcomes.set(id, outcome);
    while (this.cachedOutcomes.size > MAX_CACHED_OUTCOMES) {
      const first = this.cachedOutcomes.keys().next().value as string | undefined;
      if (first === undefined) break;
      this.cachedOutcomes.delete(first);
    }
  }

  async open(inputRef: LocationRef): Promise<boolean> {
    const parsedRef = validateLocationRef(inputRef);
    if (!parsedRef.ok) {
      this.setIssue("invalid_ref", "location.error.read");
      this.state = "error";
      this.notify();
      return false;
    }
    this.epoch += 1;
    const epoch = this.epoch;
    this.ref = parsedRef.value;
    this.view = null;
    this.lastOutcome = null;
    this.issue = null;
    this.cachedOutcomes.clear();
    this.inFlight.clear();
    this.inFlightRequestId = null;
    this.state = "loading";
    this.notify();
    try {
      const view = await this.readPort.read(parsedRef.value);
      if (epoch !== this.epoch) return false;
      const validated = validateLocationView(view);
      if (!validated.ok) {
        this.state = "error";
        this.setIssue("invalid_view", "location.error.invalid");
        this.notify();
        return false;
      }
      if (validated.value.kind !== parsedRef.value.kind) {
        this.state = "error";
        this.setIssue("invalid_view", "location.error.invalid");
        this.notify();
        return false;
      }
      this.view = validated.value;
      this.ref = { ...validated.value.ref };
      this.state = "exploring";
      this.setIssue(null);
      this.notify();
      return true;
    } catch (error) {
      if (epoch !== this.epoch) return false;
      const code = (error as { code?: string } | null)?.code === "invalid_view" ? "invalid_view" : "read_failed";
      this.state = "error";
      this.setIssue(code, code === "invalid_view" ? "location.error.invalid" : "location.error.read");
      this.notify();
      return false;
    }
  }

  async refresh(): Promise<boolean> {
    if (!this.ref) return false;
    const epoch = this.epoch;
    const ref = { ...this.ref };
    try {
      const view = await this.readPort.read(ref);
      if (epoch !== this.epoch) return false;
      const validated = validateLocationView(view);
      if (!validated.ok || validated.value.kind !== ref.kind) {
        this.state = this.view ? "exploring" : "error";
        this.setIssue("invalid_view", "location.error.invalid");
        this.notify();
        return false;
      }
      this.view = validated.value;
      this.ref = { ...validated.value.ref };
      this.state = this.state === "submitting" ? "submitting" : "exploring";
      this.setIssue(null);
      this.notify();
      return true;
    } catch (error) {
      if (epoch !== this.epoch) return false;
      const invalid = (error as { code?: string } | null)?.code === "invalid_view";
      this.state = this.view ? "exploring" : "error";
      this.setIssue(invalid ? "invalid_view" : "transport_error", invalid ? "location.error.invalid" : "location.error.transport");
      this.notify();
      return false;
    }
  }

  setInteractive(value: boolean): void {
    if (this.interactive === value) return;
    this.interactive = value;
    this.notify();
  }

  close(): void {
    this.epoch += 1;
    this.state = "closed";
    this.ref = null;
    this.view = null;
    this.issue = null;
    this.lastOutcome = null;
    this.inFlightRequestId = null;
    this.inFlight.clear();
    this.cachedOutcomes.clear();
    this.notify();
  }

  submit(command: LocationCommand): Promise<CommandOutcome> {
    const requestId = typeof command?.requestId === "string" ? command.requestId : "";
    const cached = requestId ? this.cachedOutcomes.get(requestId) : undefined;
    if (cached) return Promise.resolve(cached);

    if (this.state === "submitting") {
      const running = requestId ? this.inFlight.get(requestId) : undefined;
      if (running) return running;
      const busy = refusalOutcome(requestId, "busy", "location.busy");
      this.lastOutcome = busy;
      this.setIssue("busy", "location.busy");
      this.notify();
      return Promise.resolve(busy);
    }

    if (this.state !== "exploring" || !this.view || !this.ref) {
      return Promise.resolve(refusalOutcome(requestId, "not_open", "location.error.not_open"));
    }
    if (!this.interactive) {
      const busy = refusalOutcome(requestId, "owner_busy", "location.busy");
      this.lastOutcome = busy;
      this.setIssue("owner_busy", "location.busy");
      this.notify();
      return Promise.resolve(busy);
    }

    const envelope = validateCommandEnvelope(command);
    if (!envelope.ok) {
      const refusal = refusalOutcome(requestId, envelope.code, "location.bad_command");
      this.lastOutcome = refusal;
      this.setIssue(envelope.code, "location.bad_command");
      this.notify();
      return Promise.resolve(refusal);
    }

    const currentView = this.view;
    const normalized = envelope.value;
    if (normalized.baseRevision !== currentView.revision) {
      const stale = refusalOutcome(normalized.requestId, "stale_revision", "location.refused.stale");
      this.lastOutcome = stale;
      this.setIssue("stale_revision", "location.refused.stale");
      this.notify();
      return this.refresh().then(() => stale);
    }

    const allowed = validateCommandForView(currentView, normalized);
    if (!allowed.ok) {
      const refusal = refusalOutcome(normalized.requestId, allowed.code, "location.bad_command");
      this.lastOutcome = refusal;
      this.setIssue(allowed.code, "location.bad_command");
      this.cacheOutcome(refusal);
      this.notify();
      return Promise.resolve(refusal);
    }

    const ref = { ...this.ref };
    const epoch = this.epoch;
    this.state = "submitting";
    this.inFlightRequestId = normalized.requestId;
    this.issue = null;
    this.notify();

    const run = (async (): Promise<CommandOutcome> => {
      try {
        const rawOutcome = await this.commandPort.submit(ref, normalized);
        if (epoch !== this.epoch) {
          return refusalOutcome(normalized.requestId, "stale_revision", "location.refused.stale");
        }
        if (!isOutcomeShape(rawOutcome)) {
          this.state = "exploring";
          this.setIssue("invalid_outcome", "location.error.invalid");
          const refusal = refusalOutcome(normalized.requestId, "invalid_outcome", "location.error.invalid");
          this.lastOutcome = refusal;
          this.notify();
          return refusal;
        }
        const outcome: CommandOutcome = rawOutcome;
        if (outcome.receipt.requestId !== normalized.requestId) {
          this.state = "exploring";
          this.setIssue("invalid_outcome", "location.error.invalid");
          const refusal = refusalOutcome(normalized.requestId, "invalid_outcome", "location.error.invalid");
          this.lastOutcome = refusal;
          this.notify();
          return refusal;
        }
        this.lastOutcome = outcome;
        if (outcome.receipt.accepted) {
          if (outcome.exited || outcome.view === null) {
            this.cacheOutcome(outcome);
            this.state = "closed";
            this.ref = null;
            this.view = null;
            this.issue = null;
            this.notify();
            return outcome;
          }
          const validated = validateLocationView(outcome.view);
          if (!validated.ok || validated.value.kind !== currentView.kind) {
            this.state = "exploring";
            this.setIssue("invalid_view", "location.error.invalid");
            const refusal = refusalOutcome(normalized.requestId, "invalid_view", "location.error.invalid");
            this.lastOutcome = refusal;
            this.notify();
            return refusal;
          }
          this.view = validated.value;
          this.ref = { ...validated.value.ref };
          this.state = "exploring";
          this.issue = null;
          this.cacheOutcome(outcome);
          this.notify();
          return outcome;
        }

        this.cacheOutcome(outcome);
        this.state = "exploring";
        const code = outcome.receipt.code ?? "refused";
        this.setIssue(code, outcome.receipt.messageKey ?? "location.refused");
        this.notify();
        if (code === "stale_revision") {
          await this.refresh();
        }
        return outcome;
      } catch {
        if (epoch !== this.epoch) {
          return refusalOutcome(normalized.requestId, "stale_revision", "location.refused.stale");
        }
        this.state = this.view ? "exploring" : "error";
        this.setIssue("transport_error", "location.error.transport");
        const refusal = refusalOutcome(normalized.requestId, "transport_error", "location.error.transport");
        this.lastOutcome = refusal;
        this.notify();
        return refusal;
      } finally {
        this.inFlight.delete(normalized.requestId);
        if (this.inFlightRequestId === normalized.requestId) this.inFlightRequestId = null;
        if (this.state === "submitting") {
          this.state = this.view ? "exploring" : "error";
          this.notify();
        }
      }
    })();

    this.inFlight.set(normalized.requestId, run);
    return run;
  }
}
