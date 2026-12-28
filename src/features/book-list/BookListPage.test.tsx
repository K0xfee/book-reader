import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import type { BookMeta } from "../../types";
import { BookListPage } from "./BookListPage";

vi.mock("../../storage/books-db", () => ({
  listBooks: vi.fn(),
  deleteBook: vi.fn(async () => undefined),
  addBook: vi.fn(async () => undefined),
}));

vi.mock("../../storage/reading-position", () => ({
  clearPosition: vi.fn(),
}));

vi.mock("../../pdf/loader", () => ({ loadPdf: vi.fn() }));
vi.mock("../../pdf/outline", () => ({ extractChapters: vi.fn() }));

import { deleteBook, listBooks } from "../../storage/books-db";
import { clearPosition } from "../../storage/reading-position";

const mockListBooks = vi.mocked(listBooks);
const mockDeleteBook = vi.mocked(deleteBook);
const mockClearPosition = vi.mocked(clearPosition);

function makeBook(id: string, title: string): BookMeta {
  return {
    id,
    title,
    fileName: `${title}.pdf`,
    chapters: [
      { title: "A", startPage: 1, endPage: 2 },
      { title: "B", startPage: 3, endPage: 4 },
    ],
    addedAt: 0,
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("BookListPage", () => {
  it("renders the empty state when there are no books", async () => {
    mockListBooks.mockResolvedValue([]);
    render(<BookListPage onSelect={vi.fn()} />);
    expect(
      await screen.findByText("Chưa có sách. Nhấn Import PDF để bắt đầu."),
    ).toBeDefined();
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
