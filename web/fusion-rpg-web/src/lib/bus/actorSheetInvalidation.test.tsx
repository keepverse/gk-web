import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { queryKeys } from "./keys";
import {
  useAwardUniqueActorXp,
  useClearUniqueEquipment,
  usePutUniqueEquipment,
  useSaveAptitudes,
  useSaveTreeNodes,
  useSaveUniqueAptitudes,
} from "./mutations";
import { useDiscardUnlock, useSetLoadout } from "./action";
import { useActorSheet, useDisableActorAura, useEnableActorAura } from "./aura";
import { useEquipItem, useUnequipItem } from "./items";

function wrapper(client: QueryClient) {
  return function W({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

function okJson() {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ instanceId: "a-1", playerId: 1 })
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AE-2.5 actor sheet cache invalidation", () => {
  it("unique aptitude save invalidates that actor's sheet and no unrelated family", async () => {
    okJson();
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useSaveUniqueAptitudes(), { wrapper: wrapper(client) });
    await result.current.mutateAsync({ instanceId: "a-1", shares: { Might: 1 } });
    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.actorSheet("a-1") });
    expect(spy).not.toHaveBeenCalledWith({ queryKey: queryKeys.stats });
  });

  it("player-scope aptitude save, tree save and aura toggle invalidate the actorSheet family", async () => {
    okJson();
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const spy = vi.spyOn(client, "invalidateQueries");
    const apt = renderHook(() => useSaveAptitudes(), { wrapper: wrapper(client) });
    await apt.result.current.mutateAsync({ playerId: 1, shares: { Might: 1 } });
    const tree = renderHook(() => useSaveTreeNodes(), { wrapper: wrapper(client) });
    await tree.result.current.mutateAsync({ playerId: 1, nodes: {} });
    const enable = renderHook(() => useEnableActorAura("a-1"), { wrapper: wrapper(client) });
    await enable.result.current.mutateAsync("Might");
    const disable = renderHook(() => useDisableActorAura("a-1"), { wrapper: wrapper(client) });
    await disable.result.current.mutateAsync("Might");
    expect(spy).toHaveBeenCalledWith({ queryKey: ["actorSheet", "a-1"] });
  });

  it("equipment put/clear and xp award invalidate that actor's sheet", async () => {
    okJson();
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const spy = vi.spyOn(client, "invalidateQueries");
    const put = renderHook(() => usePutUniqueEquipment(), { wrapper: wrapper(client) });
    await put.result.current.mutateAsync({ instanceId: "a-1", slot: "weapon", itemId: "relic.x" });
    const clear = renderHook(() => useClearUniqueEquipment(), { wrapper: wrapper(client) });
    await clear.result.current.mutateAsync({ instanceId: "a-1", slot: "weapon" });
    const xp = renderHook(() => useAwardUniqueActorXp(), { wrapper: wrapper(client) });
    await xp.result.current.mutateAsync({ instanceId: "a-1", delta: 10 });
    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.actorSheet("a-1") });
  });

  it("action loadout and unlock discard invalidate that actor's sheet", async () => {
    okJson();
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const spy = vi.spyOn(client, "invalidateQueries");
    const set = renderHook(() => useSetLoadout("a-1"), { wrapper: wrapper(client) });
    await set.result.current.mutateAsync(["action.strike"]);
    const discard = renderHook(() => useDiscardUnlock("a-1"), { wrapper: wrapper(client) });
    await discard.result.current.mutateAsync("action.combo");
    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.actorSheet("a-1") });
  });

  it("item equip/unequip invalidates the specimen's sheet", async () => {
    okJson();
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const spy = vi.spyOn(client, "invalidateQueries");
    const equip = renderHook(() => useEquipItem(), { wrapper: wrapper(client) });
    await equip.result.current.mutateAsync({
      specimenId: "a-1", instanceId: "inst-1", role: "armament-primary"
    });
    const unequip = renderHook(() => useUnequipItem(), { wrapper: wrapper(client) });
    await unequip.result.current.mutateAsync({ specimenId: "a-1", role: "armament-primary" });
    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.actorSheet("a-1") });
  });

  it("an open sheet refetches immediately after an owning write (no 5s stale wait)", async () => {
    const fetchMock = vi.fn(async (url: unknown, init?: RequestInit) => {
      if (String(url).includes("/sheet")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            instanceId: "a-1", playerId: 1, side: "plant", typeId: 1,
            displayName: "Hero", level: 1, derived: [], primary: []
          })
        };
      }
      expect(init?.method).toBe("POST");
      return { ok: true, status: 200, json: async () => ({ instanceId: "a-1" }) };
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    const { result } = renderHook(
      () => ({ sheet: useActorSheetForTest("a-1"), save: useSaveUniqueAptitudes() }),
      { wrapper: wrapper(client) }
    );
    await waitFor(() => expect(result.current.sheet.isSuccess).toBe(true));
    const sheetCallsBefore = fetchMock.mock.calls.filter((c) => String(c[0]).includes("/sheet")).length;
    await result.current.save.mutateAsync({ instanceId: "a-1", shares: { Might: 1 } });
    await waitFor(() =>
      expect(fetchMock.mock.calls.filter((c) => String(c[0]).includes("/sheet")).length)
        .toBeGreaterThan(sheetCallsBefore)
    );
  });
});

function useActorSheetForTest(instanceId: string) {
  return useActorSheet(instanceId);
}
