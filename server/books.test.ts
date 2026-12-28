import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

vi.mock("./pdf/loader.ts", () => ({
  loadPdf: vi.fn(),
}));

import { createBook, deleteBook, getBook, listBooks } from "./books.ts";
import { PdfParseError } from "./errors.ts";
import { loadPdf } from "./pdf/loader.ts";

const loadPdfMock = loadPdf as unknown as Mock;

interface FakeOutlineItem {
  title: string;
  dest: unknown;
}

function fakeDoc(options: {
  numPages: number;
  outline: FakeOutlineItem[] | null;
  pageIndexByRef?: Map<unknown, number>;
}): PDFDocumentProxy {
  const { numPages, outline, pageIndexByRef } = options;
  const doc = {
    numPages,
    getOutline: async () => outline,
    getPageIndex: async (ref: unknown) => {
      const index = pageIndexByRef?.get(ref);
      if (index === undefined) {
        throw new Error("unknown ref");
      }
      return index;
    },
    getDestination: async () => null,
  };
  return doc as unknown as PDFDocumentProxy;
}

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "books-test-"));
  process.env.STORAGE_ROOT = root;
  loadPdfMock.mockReset();
});

afterEach(async () => {
  delete process.env.STORAGE_ROOT;
  await rm(root, { recursive: true, force: true });
});

async function writeMeta(id: string, addedAt: string): Promise<void> {
  const dir = join(root, id);
  await mkdir(dir, { recursive: true });
  await writeFile(
    join(dir, "meta.json"),
    JSON.stringify({
      id,
      title: id,
      fileName: `${id}.pdf`,
      chapters: [{ title: "Full book", startPage: 1, endPage: 1 }],
      addedAt,
    }),
    "utf-8",
  );
}

describe("createBook", () => {
  it("stores the pdf and a meta.json with chapters from the outline", async () => {
    const refA = { num: 1, gen: 0 };
    const refB = { num: 2, gen: 0 };
    loadPdfMock.mockResolvedValue(
      fakeDoc({
        numPages: 10,
        pageIndexByRef: new Map<unknown, number>([
          [refA, 0],
          [refB, 4],
        ]),
        outline: [
          { title: "One", dest: [refA] },
          { title: "Two", dest: [refB] },
        ],
      }),
    );

    const meta = await createBook("My Book.pdf", Buffer.from("%PDF-"));

    expect(meta.title).toBe("My Book");
    expect(meta.fileName).toBe("My Book.pdf");
    expect(meta.chapters).toEqual([
      { title: "One", startPage: 1, endPage: 4, level: 0 },
      { title: "Two", startPage: 5, endPage: 10, level: 0 },
    ]);

    const pdf = await readFile(join(root, meta.id, "book.pdf"));
    expect(pdf.toString()).toBe("%PDF-");
    const stored = JSON.parse(
      await readFile(join(root, meta.id, "meta.json"), "utf-8"),
    );
    expect(stored).toEqual(meta);
  });

  it("falls back to a single chapter when there is no outline", async () => {
    loadPdfMock.mockResolvedValue(fakeDoc({ numPages: 7, outline: null }));

    const meta = await createBook("plain.pdf", Buffer.from("%PDF-"));

    expect(meta.chapters).toEqual([
      { title: "Full book", startPage: 1, endPage: 7, level: 0 },
    ]);
  });

  it("throws PdfParseError and cleans up when the pdf cannot be parsed", async () => {
    loadPdfMock.mockRejectedValue(new Error("bad pdf"));

    await expect(createBook("broken.pdf", Buffer.from("junk"))).rejects.toBeInstanceOf(
      PdfParseError,
    );

    await expect(stat(root)).resolves.toBeDefined();
    const items = await listBooks();
    expect(items).toEqual([]);
  });
});

describe("listBooks", () => {
  it("returns list items sorted by addedAt desc with chapter counts", async () => {
    await writeMeta("11111111-1111-1111-1111-111111111111", "2026-01-01T00:00:00.000Z");
    await writeMeta("22222222-2222-2222-2222-222222222222", "2026-02-01T00:00:00.000Z");

    const items = await listBooks();

    expect(items.map((item) => item.id)).toEqual([
      "22222222-2222-2222-2222-222222222222",
      "11111111-1111-1111-1111-111111111111",
    ]);
    expect(items[0]?.chapterCount).toBe(1);
  });

  it("returns an empty list when storage is empty", async () => {
    expect(await listBooks()).toEqual([]);
  });
});

describe("getBook", () => {
  it("returns the meta for an existing id and null otherwise", async () => {
    const id = "33333333-3333-3333-3333-333333333333";
    await writeMeta(id, "2026-01-01T00:00:00.000Z");

    const meta = await getBook(id);
    expect(meta?.id).toBe(id);
    expect(await getBook("44444444-4444-4444-4444-444444444444")).toBeNull();
  });

  it("returns null for a malformed id", async () => {
    expect(await getBook("../etc/passwd")).toBeNull();
  });
});

describe("deleteBook", () => {
  it("removes the book directory and reports whether it existed", async () => {
    const id = "55555555-5555-5555-5555-555555555555";
    await writeMeta(id, "2026-01-01T00:00:00.000Z");

    expect(await deleteBook(id)).toBe(true);
    await expect(stat(join(root, id))).rejects.toThrow();
    expect(await deleteBook(id)).toBe(false);
  });
});
