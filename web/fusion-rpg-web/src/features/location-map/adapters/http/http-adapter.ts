import {
  refusalOutcome,
  validateLocationView,
  type CommandOutcome,
  type LocationCommand,
  type LocationRef,
  type LocationView,
} from "../../src/contracts.ts";
import type { LocationCommandPort, LocationReadPort } from "../../src/ports.ts";

export interface HttpLocationAdapterOptions {
  chatId: string;
  /** Base URL before `/game/:chatId/location`; defaults to same-origin `/api`. */
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  csrfHeader?: { name: string; value: string };
}

export class LocationHttpError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "LocationHttpError";
    this.status = status;
    this.code = code;
  }
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/** HTTP client for the normalized Marinara owner Location API. */
export class HttpLocationAdapter implements LocationReadPort, LocationCommandPort {
  private readonly chatId: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly csrfHeader: { name: string; value: string };

  constructor(options: HttpLocationAdapterOptions) {
    if (!options.chatId || !options.chatId.trim()) throw new Error("chatId is required");
    this.chatId = options.chatId;
    this.baseUrl = (options.baseUrl ?? "/api").replace(/\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.csrfHeader = options.csrfHeader ?? { name: "x-marinara-csrf", value: "1" };
  }

  private apiBase(): string {
    return `${this.baseUrl}/game/${encodeURIComponent(this.chatId)}/location`;
  }

  async read(ref: LocationRef): Promise<LocationView> {
    const query = new URLSearchParams({ kind: ref.kind });
    if (ref.kind === "interior" && ref.id) query.set("building", ref.id);
    if (ref.kind === "dungeon" && ref.id) query.set("map", ref.id);
    const response = await this.fetchImpl(`${this.apiBase()}/view?${query.toString()}`, {
      method: "GET",
      headers: { accept: "application/json", [this.csrfHeader.name]: this.csrfHeader.value },
      credentials: "same-origin",
    });
    const body = await readJson(response);
    if (!response.ok) {
      const record = (body ?? {}) as Record<string, unknown>;
      throw new LocationHttpError(
        response.status,
        typeof record.code === "string" ? record.code : "read_failed",
        typeof record.error === "string" ? record.error : `Location read failed (${response.status})`,
      );
    }
    const view = (body as { view?: unknown } | null)?.view;
    const validated = validateLocationView(view);
    if (!validated.ok) throw new LocationHttpError(response.status, "invalid_view", validated.message ?? "Invalid view");
    return validated.value;
  }

  async submit(ref: LocationRef, command: LocationCommand): Promise<CommandOutcome> {
    const response = await this.fetchImpl(`${this.apiBase()}/command`, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        [this.csrfHeader.name]: this.csrfHeader.value,
      },
      credentials: "same-origin",
      body: JSON.stringify({ ref, command }),
    });
    const body = await readJson(response);
    if (response.status >= 500) {
      const record = (body ?? {}) as Record<string, unknown>;
      throw new LocationHttpError(
        response.status,
        typeof record.code === "string" ? record.code : "transport_error",
        typeof record.error === "string" ? record.error : `Location command failed (${response.status})`,
      );
    }
    if (!response.ok) {
      const record = (body ?? {}) as Record<string, unknown>;
      const code = typeof record.code === "string" ? record.code : "refused";
      const messageKey = typeof record.messageKey === "string" ? record.messageKey : "location.refused";
      return refusalOutcome(command.requestId, code, messageKey);
    }
    const record = (body ?? {}) as Record<string, unknown>;
    if (record.ok !== true) {
      const code = typeof record.code === "string" ? record.code : "refused";
      const messageKey = typeof record.messageKey === "string" ? record.messageKey : "location.refused";
      return refusalOutcome(command.requestId, code, messageKey);
    }
    const rawView = record.view;
    let view: LocationView | null = null;
    if (rawView !== null && rawView !== undefined) {
      const validated = validateLocationView(rawView);
      if (!validated.ok) throw new LocationHttpError(response.status, "invalid_view", "Owner returned an invalid view");
      view = validated.value;
    }
    const receipt = (record.receipt ?? {}) as CommandOutcome["receipt"];
    return {
      receipt: {
        requestId: typeof receipt.requestId === "string" ? receipt.requestId : command.requestId,
        accepted: receipt.accepted !== false,
        replayed: receipt.replayed === true,
        ...(typeof receipt.code === "string" ? { code: receipt.code } : {}),
        ...(typeof receipt.messageKey === "string" ? { messageKey: receipt.messageKey } : {}),
        ...(typeof receipt.minutes === "number" ? { minutes: receipt.minutes } : {}),
        ...(receipt.position ? { position: receipt.position } : {}),
        ...(typeof receipt.ownerReceiptId === "string" ? { ownerReceiptId: receipt.ownerReceiptId } : {}),
      },
      view,
      ...(record.exited === true ? { exited: true } : {}),
      ...(record.transition ? { transition: record.transition as CommandOutcome["transition"] } : {}),
    };
  }
}
