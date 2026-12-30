import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  READING_THEME_DEFAULT,
  getReadingTheme,
  setReadingTheme,
} from "./reading-theme";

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

describe("reading-theme", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", makeStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the default theme when nothing is stored", () => {
    expect(getReadingTheme()).toBe(READING_THEME_DEFAULT);
  });

  it("round-trips a value through localStorage", () => {
    setReadingTheme("dark");
    expect(getReadingTheme()).toBe("dark");
  });

  it("falls back to the default for an invalid stored value", () => {
    localStorage.setItem("books.readingTheme", "neon");
    expect(getReadingTheme()).toBe(READING_THEME_DEFAULT);
  });
});
