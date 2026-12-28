import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Chapter, ChapterBlock } from "../types";

const loadPdf = vi.fn();
const extractChapters = vi.fn();
const extractChapterBlocks = vi.fn();

vi.mock("../pdf/loader", () => ({ loadPdf }));
vi.mock("../pdf/outline", () => ({ extractChapters }));
vi.mock("../pdf/text", () => ({ extractChapterBlocks }));

const {
  ApiError,
  deleteBook,
  getBook,
  getChapterText,
  listBooks,
  uploadBook,
} = await import("./books");

const chapters: Chapter[] = [
  { title: "Ch 1", startPage: 1, endPage: 5, level: 0 },
  { title: "Ch 2", startPage: 6, endPage: 9, level: 0 },
];

function pdfFile(name = "book.pdf"): File {
  const bytes = new Uint8Array([1, 2, 3]);
  return {
    name,
    type: "application/pdf",
    arrayBuffer: async () => bytes.buffer,
  } as unknown as File;
}

beforeEach(async () => {
  for (const book of await listBooks()) {
    await deleteBook(book.id);
  }
  vi.clearAllMocks();
  loadPdf.mockImplementation(async () => ({
    loadingTask: { destroy: vi.fn() },
  }));
  extractChapters.mockResolvedValue(chapters);
});

describe("books local store", () => {
  it("uploads, parses client-side, and lists the stored book", async () => {
    const meta = await uploadBook(pdfFile("my-book.pdf"));

    expect(meta.title).toBe("my-book");
    expect(meta.fileName).toBe("my-book.pdf");
    expect(meta.chapters).toEqual(chapters);
    expect(meta.id).toMatch(/[0-9a-f-]{36}/i);

    const list = await listBooks();
    expect(list).toEqual([
      {
        id: meta.id,
        title: "my-book",
        fileName: "my-book.pdf",
        chapterCount: 2,
        addedAt: meta.addedAt,
      },
    ]);
  });

  it("keeps multiple books after successive uploads", async () => {
    await uploadBook(pdfFile("a.pdf"));
    await uploadBook(pdfFile("b.pdf"));

    const titles = (await listBooks()).map((b) => b.title).sort();
    expect(titles).toEqual(["a", "b"]);
  });

  it("getBook returns the stored meta", async () => {
    const meta = await uploadBook(pdfFile());
    await expect(getBook(meta.id)).resolves.toEqual(meta);
  });

  it("getChapterText returns blocks extracted for the chapter page range", async () => {
    const blocks: ChapterBlock[] = [
      { type: "heading", level: 1, text: "Ch 2" },
      { type: "paragraph", runs: [{ text: "body" }] },
    ];
    extractChapterBlocks.mockResolvedValue(blocks);
    const meta = await uploadBook(pdfFile());

    const result = await getChapterText(meta.id, 1);

    expect(result).toEqual({ title: "Ch 2", blocks });
    expect(extractChapterBlocks).toHaveBeenCalledWith(expect.anything(), 6, 9);
  });

  it("caches the open document across chapter reads", async () => {
    extractChapterBlocks.mockResolvedValue([]);
    const meta = await uploadBook(pdfFile());
    loadPdf.mockClear();

    await getChapterText(meta.id, 0);
    await getChapterText(meta.id, 1);

    expect(loadPdf).toHaveBeenCalledTimes(1);
  });

  it("rejects an out-of-range chapter index", async () => {
    const meta = await uploadBook(pdfFile());
    await expect(getChapterText(meta.id, 5)).rejects.toBeInstanceOf(ApiError);
  });

  it("getBook throws ApiError for a missing book", async () => {
    await expect(getBook("missing")).rejects.toMatchObject({
      name: "ApiError",
      status: 404,
    });
  });

  it("surfaces parse failures as ApiError", async () => {
    extractChapters.mockRejectedValueOnce(new Error("broken"));
    await expect(uploadBook(pdfFile())).rejects.toMatchObject({
      name: "ApiError",
      message: "failed to parse PDF: broken",
    });
  });

  it("deletes a book so it no longer lists", async () => {
    const meta = await uploadBook(pdfFile());
    await deleteBook(meta.id);

    expect(await listBooks()).toEqual([]);
    await expect(getBook(meta.id)).rejects.toBeInstanceOf(ApiError);
  });
});
