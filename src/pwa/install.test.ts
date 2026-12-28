import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DISMISS_DAYS,
  dismissInstall,
  isInstallDismissed,
  isStandalone,
  resolveBannerMode,
} from "./install";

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

function stubMatchMedia(matches: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

describe("isStandalone", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is true when the standalone display-mode matches", () => {
    stubMatchMedia(true);
    expect(isStandalone()).toBe(true);
  });

  it("is true on iOS when navigator.standalone is set", () => {
    stubMatchMedia(false);
    vi.stubGlobal("navigator", { userAgent: "iPhone", standalone: true });
    expect(isStandalone()).toBe(true);
  });

  it("is false in a normal browser tab", () => {
    stubMatchMedia(false);
    vi.stubGlobal("navigator", { userAgent: "Chrome" });
    expect(isStandalone()).toBe(false);
  });
});

describe("install dismiss state", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", makeStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is not dismissed by default", () => {
    expect(isInstallDismissed()).toBe(false);
  });

  it("round-trips a dismissal within the window", () => {
    const now = 1_000_000_000;
    dismissInstall(now);
    expect(isInstallDismissed(now + 1000)).toBe(true);
  });

  it("expires after the dismiss window", () => {
    const now = 1_000_000_000;
    dismissInstall(now);
    const past = now + (DISMISS_DAYS * 24 * 60 * 60 * 1000 + 1);
    expect(isInstallDismissed(past)).toBe(false);
  });

  it("ignores an invalid stored value", () => {
    localStorage.setItem("books.pwaInstallDismissed", "nope");
    expect(isInstallDismissed()).toBe(false);
  });
});

describe("resolveBannerMode", () => {
  it("hides when standalone", () => {
    expect(
      resolveBannerMode({
        standalone: true,
        dismissed: false,
        canPrompt: true,
        ios: true,
      }),
    ).toBe("hidden");
  });

  it("hides when dismissed", () => {
    expect(
      resolveBannerMode({
        standalone: false,
        dismissed: true,
        canPrompt: true,
        ios: false,
      }),
    ).toBe("hidden");
  });

  it("shows the install button when a prompt is available", () => {
    expect(
      resolveBannerMode({
        standalone: false,
        dismissed: false,
        canPrompt: true,
        ios: true,
      }),
    ).toBe("install");
  });

  it("shows the iOS guide when no prompt but on iOS", () => {
    expect(
      resolveBannerMode({
        standalone: false,
        dismissed: false,
        canPrompt: false,
        ios: true,
      }),
    ).toBe("ios-guide");
  });

  it("hides when no prompt and not iOS", () => {
    expect(
      resolveBannerMode({
        standalone: false,
        dismissed: false,
        canPrompt: false,
        ios: false,
      }),
    ).toBe("hidden");
  });
});
