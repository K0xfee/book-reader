import { describe, expect, it } from "vitest";
import { parseHashToView, viewToHash, type View } from "./hash-route";

describe("hash-route", () => {
  it("round-trips a list view", () => {
    const view: View = { name: "list" };
    expect(viewToHash(view)).toBe("#/");
    expect(parseHashToView(viewToHash(view))).toEqual(view);
  });

  it("round-trips a reader view", () => {
    const view: View = { name: "reader", bookId: "abc123", chapterIdx: 4 };
    expect(viewToHash(view)).toBe("#/book/abc123/4");
    expect(parseHashToView(viewToHash(view))).toEqual(view);
  });

  it("encodes and decodes book ids with special characters", () => {
    const view: View = { name: "reader", bookId: "a/b c", chapterIdx: 0 };
    const hash = viewToHash(view);
    expect(hash).toBe("#/book/a%2Fb%20c/0");
    expect(parseHashToView(hash)).toEqual(view);
  });

  it("falls back to list for an empty or root hash", () => {
    expect(parseHashToView("")).toEqual({ name: "list" });
    expect(parseHashToView("#/")).toEqual({ name: "list" });
  });

  it("falls back to list when fields are missing", () => {
    expect(parseHashToView("#/book")).toEqual({ name: "list" });
    expect(parseHashToView("#/book/abc")).toEqual({ name: "list" });
  });

  it("falls back to list for an unknown route", () => {
    expect(parseHashToView("#/settings/42")).toEqual({ name: "list" });
  });

  it("falls back to list when chapterIdx is not an integer", () => {
    expect(parseHashToView("#/book/abc/two")).toEqual({ name: "list" });
    expect(parseHashToView("#/book/abc/1.5")).toEqual({ name: "list" });
    expect(parseHashToView("#/book/abc/-1")).toEqual({ name: "list" });
  });
});
