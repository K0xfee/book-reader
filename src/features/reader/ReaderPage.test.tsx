import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { BookMeta, ChapterBlock } from "../../api/books";
import { ReaderPage } from "./ReaderPage";

vi.mock("../../api/books", () => ({
  getBook: vi.fn(),
  getChapterText: vi.fn(),
}));

vi.mock("../../storage/reading-position", () => ({
  getPosition: vi.fn(() => null),
  setPosition: vi.fn(),
}));

vi.mock("../../storage/font-size", () => ({
  getFontSize: vi.fn(() => 18),
  setFontSize: vi.fn(),
  FONT_SIZE_MIN: 14,
  FONT_SIZE_MAX: 28,
  FONT_SIZE_STEP: 2,
}));

vi.mock("../../storage/reading-theme", () => ({
  getReadingTheme: vi.fn(() => "light"),
  setReadingTheme: vi.fn(),
}));

interface CapturedProps {
  title: string;
  blocks: ChapterBlock[];
  fontSize: number;
  initialScrollRatio?: number;
}

let lastChapterViewProps: CapturedProps | null = null;
vi.mock("./ChapterView", () => ({
  ChapterView: (props: CapturedProps) => {
    lastChapterViewProps = props;
    return <div data-testid="chapter-view">{props.title}</div>;
  },
}));

const block = (text: string): ChapterBlock => ({
  type: "paragraph",
  runs: [{ text }],
});

import { getBook, getChapterText } from "../../api/books";
import { getPosition } from "../../storage/reading-position";

const mockGetBook = vi.mocked(getBook);
const mockGetChapterText = vi.mocked(getChapterText);
const mockGetPosition = vi.mocked(getPosition);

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

beforeEach(() => {
  lastChapterViewProps = null;
  mockGetBook.mockResolvedValue(meta());
  mockGetChapterText.mockResolvedValue({
    title: "Intro",
    blocks: [block("Hello body.")],
  });
  mockGetPosition.mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ReaderPage", () => {
  it("fetches the current chapter text and lists chapters from meta", async () => {
    render(
      <ReaderPage
        bookId="b1"
        chapterIdx={0}
        onBack={vi.fn()}
        onChapterChange={vi.fn()}
      />,
    );

    expect(await screen.findByText("My Book")).toBeDefined();
    expect(mockGetChapterText).toHaveBeenCalledWith("b1", 0);

    fireEvent.click(screen.getByLabelText("Toggle chapter index"));
    expect(screen.getByText("Chapter Two")).toBeDefined();
    expect(screen.getByText("Chapter Three")).toBeDefined();
  });

  it("navigates to the chosen chapter when tapped in the index", async () => {
    const onChapterChange = vi.fn();
    render(
      <ReaderPage
        bookId="b1"
        chapterIdx={0}
        onBack={vi.fn()}
        onChapterChange={onChapterChange}
      />,
    );

    await screen.findByText("My Book");
    fireEvent.click(screen.getByLabelText("Toggle chapter index"));
    fireEvent.click(screen.getByText("Chapter Three"));

    expect(onChapterChange).toHaveBeenCalledWith(2);
  });

  it("restores the saved scroll ratio for the matching chapter", async () => {
    mockGetPosition.mockReturnValue({
      chapterIdx: 1,
      scrollRatio: 0.5,
      updatedAt: 1,
    });
    mockGetChapterText.mockResolvedValue({
      title: "Chapter Two",
      blocks: [block("body two")],
    });

    render(
      <ReaderPage
        bookId="b1"
        chapterIdx={1}
        onBack={vi.fn()}
        onChapterChange={vi.fn()}
      />,
    );

    await waitFor(() => expect(lastChapterViewProps?.title).toBe("Chapter Two"));
    expect(mockGetChapterText).toHaveBeenCalledWith("b1", 1);
    expect(lastChapterViewProps?.initialScrollRatio).toBe(0.5);
  });

  it("shows an error message when the chapter fails to load", async () => {
    mockGetChapterText.mockRejectedValue(new Error("boom"));
    render(
      <ReaderPage
        bookId="b1"
        chapterIdx={0}
        onBack={vi.fn()}
        onChapterChange={vi.fn()}
      />,
    );

    expect(await screen.findByText("boom")).toBeDefined();
  });
});
