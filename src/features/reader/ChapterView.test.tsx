import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { Book } from "../../types";
import { ChapterView } from "./ChapterView";

vi.mock("../../pdf/loader", () => ({
  loadPdf: vi.fn(async () => ({
    loadingTask: { destroy: vi.fn(async () => undefined) },
  })),
}));

vi.mock("../../pdf/render", () => ({
  renderPage: vi.fn(async () => undefined),
}));

class FakeIntersectionObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function makeBook(startPage: number, endPage: number): Book {
  return {
    id: "book-1",
    title: "Test Book",
    fileName: "test.pdf",
    data: new ArrayBuffer(8),
    chapters: [{ title: "Chapter One", startPage, endPage }],
    addedAt: 0,
  };
}

describe("ChapterView", () => {
  it("creates one canvas per page in the chapter range", () => {
    const { container } = render(
      <ChapterView book={makeBook(2, 5)} chapterIdx={0} scale={1.5} />,
    );
    expect(container.querySelectorAll("canvas")).toHaveLength(4);
  });

  it("creates a single canvas for a one-page chapter", () => {
    const { container } = render(
      <ChapterView book={makeBook(7, 7)} chapterIdx={0} scale={1.5} />,
    );
    expect(container.querySelectorAll("canvas")).toHaveLength(1);
  });
});
