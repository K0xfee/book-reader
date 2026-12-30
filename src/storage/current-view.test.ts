import { afterEach, describe, expect, it } from "vitest";
import {
  clearCurrentView,
  getCurrentView,
  setCurrentView,
} from "./current-view";

afterEach(() => {
  clearCurrentView();
});

describe("current-view cookie", () => {
  it("returns null when no view is stored", () => {
    expect(getCurrentView()).toBeNull();
  });

  it("round-trips a reader view", () => {
    setCurrentView({ name: "reader", bookId: "b1", chapterIdx: 3 });
    expect(getCurrentView()).toEqual({
      name: "reader",
      bookId: "b1",
      chapterIdx: 3,
    });
  });

  it("round-trips a list view", () => {
    setCurrentView({ name: "list" });
    expect(getCurrentView()).toEqual({ name: "list" });
  });

  it("clears the stored view", () => {
    setCurrentView({ name: "reader", bookId: "b1", chapterIdx: 0 });
    clearCurrentView();
    expect(getCurrentView()).toBeNull();
  });
});
