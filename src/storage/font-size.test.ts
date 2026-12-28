import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SCALE_DEFAULT,
  SCALE_MAX,
  SCALE_MIN,
  getScale,
  setScale,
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

  it("returns the default scale when nothing is stored", () => {
    expect(getScale()).toBe(SCALE_DEFAULT);
  });

  it("round-trips a value through localStorage", () => {
    setScale(2.0);
    expect(getScale()).toBe(2.0);
  });

  it("clamps above the maximum", () => {
    setScale(10);
    expect(getScale()).toBe(SCALE_MAX);
  });

  it("clamps below the minimum", () => {
    setScale(0.1);
    expect(getScale()).toBe(SCALE_MIN);
  });

  it("falls back to the default for an invalid stored value", () => {
    localStorage.setItem("books.scale", "not-a-number");
    expect(getScale()).toBe(SCALE_DEFAULT);
  });
});
