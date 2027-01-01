import { describe, expect, it } from "vitest";
import { mergePackJson } from "../../gkDataPacks.mjs";

describe("mergePackJson — several packs ship the same file", () => {
  it("joins objects by key and rows by id, and keeps the first pack's notes", () => {
    expect(
      mergePackJson(
        { _meta: "a", v: 1, names: { x: 1 }, rows: [{ id: "a.1", n: 1 }] },
        { _meta: "b", v: 1, names: { y: 2 }, rows: [{ id: "b.1", n: 2 }] }
      )
    ).toEqual({ _meta: "a", v: 1, names: { x: 1, y: 2 }, rows: [{ id: "a.1", n: 1 }, { id: "b.1", n: 2 }] });
  });

  it("refuses two packs that state different things, naming where", () => {
    expect(() => mergePackJson({ names: { x: 1 } }, { names: { x: 2 } })).toThrow("$.names.x");
    expect(() => mergePackJson([{ id: "a", n: 1 }], [{ id: "a", n: 2 }])).toThrow("$[a]");
    expect(() => mergePackJson({ tags: ["a"] }, { tags: ["b"] })).toThrow("$.tags");
  });
});
