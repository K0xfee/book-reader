import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import type { BookMeta } from "./api/books";

vi.mock("./api/books", () => ({
  listBooks: vi.fn(() => Promise.resolve([])),
  getBook: vi.fn(),
  getChapterText: vi.fn(),
  deleteBook: vi.fn(),
  uploadBook: vi.fn(),
}));

vi.mock("./storage/reading-position", () => ({
  getPosition: vi.fn(() => null),
  setPosition: vi.fn(),
  clearPosition: vi.fn(),
}));

vi.mock("./storage/current-view", () => ({
  getCurrentView: vi.fn(() => null),
  setCurrentView: vi.fn(),
  clearCurrentView: vi.fn(),
}));

vi.mock("./storage/font-size", () => ({
  getFontSize: vi.fn(() => 18),
  setFontSize: vi.fn(),
  FONT_SIZE_MIN: 14,
  FONT_SIZE_MAX: 28,
  FONT_SIZE_STEP: 2,
}));

vi.mock("./storage/reading-theme", () => ({
  getReadingTheme: vi.fn(() => "light"),
  setReadingTheme: vi.fn(),
}));

vi.mock("./features/reader/ChapterView", () => ({
  ChapterView: ({ title }: { title: string }) => (
    <div data-testid="chapter-view">{title}</div>
  ),
}));

import { App } from "./App";
import { getBook, getChapterText } from "./api/books";
import { getCurrentView } from "./storage/current-view";

const mockGetBook = vi.mocked(getBook);
const mockGetChapterText = vi.mocked(getChapterText);
const mockGetCurrentView = vi.mocked(getCurrentView);

function meta(): BookMeta {
  return {
    id: "b1",
    title: "My Book",
    fileName: "my.pdf",
    chapters: [
      { title: "Intro", startPage: 1, endPage: 2 },
      { title: "Chapter Two", startPage: 3, endPage: 5 },
      { title: "Chapter Three", startPage: 6, endPage: 8 },
    ],
    addedAt: "2026-01-01T00:00:00.000Z",
  };
}

function setHash(hash: string): void {
  window.history.replaceState(null, "", `${window.location.pathname}${hash}`);
}

beforeEach(() => {
  mockGetBook.mockResolvedValue(meta());
  mockGetChapterText.mockResolvedValue({
    title: "Chapter Three",
    blocks: [{ type: "paragraph", runs: [{ text: "body" }] }],
  });
  setHash("");
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("App routing", () => {
  it("renders the book list for the root hash", async () => {
    render(<App />);
    expect(await screen.findByText("Import PDF")).toBeDefined();
  });

  it("restores the reader view from the cookie when the hash is empty", async () => {
    mockGetCurrentView.mockReturnValue({
      name: "reader",
      bookId: "b1",
      chapterIdx: 1,
    });
    setHash("");
    render(<App />);

    expect(await screen.findByText("My Book")).toBeDefined();
    expect(mockGetChapterText).toHaveBeenCalledWith("b1", 1);
    expect(window.location.hash).toBe("#/book/b1/1");
  });

  it("restores the reader view and chapter from the hash on mount", async () => {
    setHash("#/book/b1/2");
    render(<App />);

    expect(await screen.findByText("My Book")).toBeDefined();
    expect(mockGetChapterText).toHaveBeenCalledWith("b1", 2);
    expect(screen.getByText("3 / 3")).toBeDefined();
  });

  it("returns to the list when the browser back button fires popstate", async () => {
    setHash("#/book/b1/0");
    render(<App />);
    await screen.findByText("My Book");
    expect(window.location.hash).toBe("#/book/b1/0");

    act(() => {
      setHash("#/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    await waitFor(() => expect(screen.getByText("Import PDF")).toBeDefined());
  });

  it("falls back to the list when the hash points to a deleted book", async () => {
    mockGetBook.mockRejectedValue(new Error("not found"));
    setHash("#/book/gone/0");
    render(<App />);

    await waitFor(() => expect(screen.getByText("Import PDF")).toBeDefined());
    expect(window.location.hash).toBe("#/");
  });
});
