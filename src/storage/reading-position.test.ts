import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ReadingPosition } from "../types";
import {
  MAX_BOOKS,
  MAX_BYTES,
  clearPosition,
  getPosition,
  setPosition,
} from "./reading-position";

function stubCookie(): void {
  const store: Record<string, string> = {};
  Object.defineProperty(document, "cookie", {
    configurable: true,
    get() {
      return Object.entries(store)
        .map(([key, value]) => `${key}=${value}`)
        .join("; ");
    },
    set(raw: string) {
      const pair = raw.split(";", 1)[0] ?? "";
      const eq = pair.indexOf("=");
      const key = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      if (value === "") {
        delete store[key];
      } else {
        store[key] = value;
      }
    },
  });
}

function pos(overrides: Partial<ReadingPosition> = {}): ReadingPosition {
  return { chapterIdx: 0, pageIdx: 0, scrollRatio: 0, updatedAt: 0, ...overrides };
}

function cookieBytes(): number {
  const value = document.cookie.split("=").slice(1).join("=");
  return new TextEncoder().encode(decodeURIComponent(value)).length;
}

describe("reading-position", () => {
  beforeEach(() => {
    stubCookie();
  });

  afterEach(() => {
    delete (document as unknown as { cookie?: unknown }).cookie;
  });

  it("returns null when no position is stored", () => {
    expect(getPosition("book-1")).toBeNull();
  });

  it("round-trips a position through the cookie", () => {
    const p = pos({ chapterIdx: 3, pageIdx: 7, scrollRatio: 0.42, updatedAt: 100 });
    setPosition("book-1", p);
    expect(getPosition("book-1")).toEqual(p);
  });

  it("keeps positions for distinct books independent", () => {
    setPosition("a", pos({ chapterIdx: 1, updatedAt: 1 }));
    setPosition("b", pos({ chapterIdx: 2, updatedAt: 2 }));
    expect(getPosition("a")?.chapterIdx).toBe(1);
    expect(getPosition("b")?.chapterIdx).toBe(2);
  });

  it("clears a stored position", () => {
    setPosition("a", pos({ updatedAt: 1 }));
    clearPosition("a");
    expect(getPosition("a")).toBeNull();
  });

  it("evicts the least-recently-updated book past the cap", () => {
    for (let i = 0; i < MAX_BOOKS; i += 1) {
      setPosition(`book-${i}`, pos({ updatedAt: i + 1 }));
    }
    setPosition("newest", pos({ updatedAt: 1000 }));

    expect(getPosition("book-0")).toBeNull();
    expect(getPosition("newest")?.updatedAt).toBe(1000);
    expect(getPosition(`book-${MAX_BOOKS - 1}`)).not.toBeNull();
  });

  it("evicts oldest entries when the cookie exceeds the size budget", () => {
    const longId = (i: number) => `book-${String(i).padStart(3, "0")}-${"x".repeat(200)}`;
    for (let i = 0; i < MAX_BOOKS; i += 1) {
      setPosition(longId(i), pos({ updatedAt: i + 1 }));
    }

    expect(cookieBytes()).toBeLessThanOrEqual(MAX_BYTES);
    expect(getPosition(longId(0))).toBeNull();
    expect(getPosition(longId(MAX_BOOKS - 1))).not.toBeNull();
  });
});
