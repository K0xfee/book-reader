import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import type { BookListItem } from "../../api/books";
import { BookListPage } from "./BookListPage";

vi.mock("../../api/books", () => ({
  listBooks: vi.fn(),
  deleteBook: vi.fn(async () => undefined),
  uploadBook: vi.fn(async () => undefined),
}));

vi.mock("../../storage/reading-position", () => ({
  clearPosition: vi.fn(),
}));

import { deleteBook, listBooks } from "../../api/books";
import { clearPosition } from "../../storage/reading-position";

const mockListBooks = vi.mocked(listBooks);
const mockDeleteBook = vi.mocked(deleteBook);
const mockClearPosition = vi.mocked(clearPosition);

function makeBook(id: string, title: string): BookListItem {
  return {
    id,
    title,
    fileName: `${title}.pdf`,
    chapterCount: 2,
    addedAt: "2026-01-01T00:00:00.000Z",
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("BookListPage", () => {
  it("renders the empty state and intro guide when there are no books", async () => {
    mockListBooks.mockResolvedValue([]);
    render(<BookListPage onSelect={vi.fn()} />);
    expect(
      await screen.findByText("Chưa có sách. Nhấn Import PDF để bắt đầu."),
    ).toBeDefined();
    expect(
      screen.getByText("Welcome to your offline PDF reader"),
    ).toBeDefined();
  });

  it("shows the collapsed How to use guide when there are books", async () => {
    mockListBooks.mockResolvedValue([makeBook("b1", "Book One")]);
    render(<BookListPage onSelect={vi.fn()} />);
    await screen.findByText("Book One");
    expect(screen.getByRole("button", { name: "How to use" })).toBeDefined();
  });

  it("renders a list item per book", async () => {
    mockListBooks.mockResolvedValue([
      makeBook("b1", "Book One"),
      makeBook("b2", "Book Two"),
    ]);
    render(<BookListPage onSelect={vi.fn()} />);
    expect(await screen.findByText("Book One")).toBeDefined();
    expect(screen.getByText("Book Two")).toBeDefined();
  });

  it("selects a book when its row is tapped", async () => {
    const onSelect = vi.fn();
    mockListBooks.mockResolvedValue([makeBook("b1", "Book One")]);
    render(<BookListPage onSelect={onSelect} />);
    fireEvent.click(await screen.findByText("Book One"));
    expect(onSelect).toHaveBeenCalledWith("b1");
  });

  describe("delete", () => {
    beforeEach(() => {
      mockListBooks.mockResolvedValue([makeBook("b1", "Book One")]);
    });

    it("deletes the book and clears its position after confirm", async () => {
      vi.spyOn(window, "confirm").mockReturnValue(true);
      render(<BookListPage onSelect={vi.fn()} />);
      fireEvent.click(await screen.findByLabelText("Xóa Book One"));
      await waitFor(() => {
        expect(mockDeleteBook).toHaveBeenCalledWith("b1");
      });
      expect(mockClearPosition).toHaveBeenCalledWith("b1");
    });

    it("does nothing when confirm is cancelled", async () => {
      vi.spyOn(window, "confirm").mockReturnValue(false);
      render(<BookListPage onSelect={vi.fn()} />);
      fireEvent.click(await screen.findByLabelText("Xóa Book One"));
      expect(mockDeleteBook).not.toHaveBeenCalled();
      expect(mockClearPosition).not.toHaveBeenCalled();
    });
  });
});
