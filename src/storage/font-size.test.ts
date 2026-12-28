import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FONT_SIZE_DEFAULT,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  getFontSize,
  setFontSize,
} from "./font-size";

function makeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => map.delete(key),
    setItem: (key, value) => map.set(key, value),
  };
}

describe("font-size", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", makeStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the default size when nothing is stored", () => {
    expect(getFontSize()).toBe(FONT_SIZE_DEFAULT);
  });

  it("round-trips a value through localStorage", () => {
    setFontSize(20);
    expect(getFontSize()).toBe(20);
  });

  it("clamps above the maximum", () => {
    setFontSize(100);
    expect(getFontSize()).toBe(FONT_SIZE_MAX);
  });

  it("clamps below the minimum", () => {
    setFontSize(1);
    expect(getFontSize()).toBe(FONT_SIZE_MIN);
  });

  it("falls back to the default for an invalid stored value", () => {
    localStorage.setItem("books.fontSize", "not-a-number");
    expect(getFontSize()).toBe(FONT_SIZE_DEFAULT);
  });
});
