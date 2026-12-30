import { useState } from "react";
import type { ActorView } from "@/contract/types";
import type { ActorSheetDto, ActorSurfaceCatalog, StatusCatalogRow } from "@/contract/actorSurface";
import { InspectSplit } from "./InspectSplit";
import { StatusGlyph } from "./StatusGlyph";

export { ShieldTab } from "./ShieldTab";

export function StatusTab({ surface, sheet }: { surface: ActorSurfaceCatalog; sheet?: ActorSheetDto | null }) {
  const [selected, setSelected] = useState<StatusCatalogRow | null>(surface.statuses[0] ?? null);
  const live = sheet?.liveStatuses ?? [];

  return (
    <InspectSplit
      testId="status-tab"
      list={
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
          {surface.statuses.map((status) => (
            <StatusGlyph
              key={status.id}
              status={status}
              selected={selected?.id === status.id}
              onSelect={() => setSelected(status)}
            />
          ))}
        </div>
      }
      inspector={
        selected ? (
          <>
            <h3 className="font-display text-base text-text">{selected.displayName}</h3>
            <p className="text-sm text-muted">{selected.reading}</p>
            <p className="mt-2 text-xs text-muted" data-testid="status-live-state">
              {live.some((s) => s.statusId === selected.id) ? "Active on this actor now" : "Not active on this actor"}
            </p>
            <span
              className="mt-1 inline-block rounded-sm border border-border-control px-1.5 text-2xs text-muted"
              data-testid="status-mastery-state"
              data-state="unavailable"
            >
              Mastery unavailable
            </span>
          </>
        ) : (
          <p className="text-xs italic text-muted">Select a status.</p>
        )
      }
    />
  );
}

export function ElementsTab({
  data,
  surface,
  sheet
}: {
  data: ActorView;
  surface: ActorSurfaceCatalog;
  sheet?: ActorSheetDto | null;
}) {
  const knownTyping =
    sheet?.elementTyping ??
    (data.elementTyping && data.elementTyping.state === "known" ? data.elementTyping.value : null);
  const concrete = surface.elements.filter((element) => !element.presentationOnly);

  return (
    <div className="mt-4" data-testid="elements-tab">
      <h3 className="font-display text-lg text-text">Element affinities</h3>
      <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
        {concrete.map((element) => {
          const active =
            knownTyping != null &&
            (knownTyping.primary === element.id || knownTyping.secondary === element.id);
          return (
            <div
              key={element.id}
              data-testid={`element-affinity-${element.id}`}
              data-active={active ? "true" : "false"}
              className={
                active
                  ? "rounded-full border-2 p-4 text-center text-sm text-text"
                  : "rounded-full border border-border-control bg-panel-inset p-4 text-center text-sm text-muted"
              }
              style={
                active
                  ? { borderColor: element.color, background: `${element.color}33` }
                  : { borderColor: undefined }
              }
            >
              {element.displayName}
            </div>
          );
        })}
      </div>
      {sheet == null ? (
        <p className="mt-2 text-xs text-muted" data-testid="actor-element-loading">
          Element typing loads with the actor sheet.
        </p>
      ) : null}
    </div>
  );
}

export function KitTab({
  data,
  surface,
  sheet
}: {
  data: ActorView;
  surface: ActorSurfaceCatalog;
  sheet?: ActorSheetDto | null;
}) {
  const slots = sheet?.equipment?.slots ?? [];
  const mods = sheet?.equipment?.mods ?? [];
  return (
    <div className="mt-4" data-testid="kit-tab">
      <h3 className="font-display text-lg text-text">Kit</h3>
      {slots.length === 0 ? (
        <p className="text-xs text-muted" data-testid="kit-equipment-empty">
          No equipment equipped.
        </p>
      ) : (
        <div className="mt-2 grid gap-2" data-testid="kit-equipment-list">
          {slots.map((slot) => (
            <div key={slot.slot} className="rounded-sm border border-border-control p-2 text-xs" data-testid={`kit-slot-${slot.slot}`}>
              <span className="font-bold uppercase">{slot.slot}</span>
              <span className="ml-2 text-muted">{slot.refId}</span>
            </div>
          ))}
        </div>
      )}
      {mods.length > 0 ? (
        <ul className="mt-2 text-2xs text-muted" data-testid="kit-mods">
          {mods.map((m) => (
            <li key={`${m.channelId}:${m.sourceId}`}>{m.label}: {m.value} {m.channelId}</li>
          ))}
        </ul>
      ) : null}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {surface.kitRoles.map((role) => (
          <div
            key={role.roleId}
            data-testid={`kit-role-${role.roleId}`}
            className="rounded-sm border border-dashed border-border-control p-3 text-sm text-muted"
          >
            {data.side === "plant" ? role.labels.plant : role.labels.humanoid}
          </div>
        ))}
      </div>
    </div>
  );
}
