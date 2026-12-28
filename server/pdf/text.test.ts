import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

vi.mock("./loader.ts", () => ({
  loadPdf: vi.fn(),
}));

import { getChapterText } from "../books.ts";
import { loadPdf } from "./loader.ts";

const loadPdfMock = loadPdf as unknown as Mock;

interface FakeItem {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
  fontName?: string;
  width?: number;
  type?: string;
}

interface ItemOpts {
  size?: number;
  eol?: boolean;
  fontName?: string;
  x?: number;
  width?: number;
}

function item(str: string, y: number, opts: ItemOpts = {}): FakeItem {
  const size = opts.size ?? 1;
  const base: FakeItem = {
    str,
    hasEOL: opts.eol ?? false,
    transform: [size, 0, 0, size, 0, y],
  };
  if (typeof opts.x === "number") {
    base.transform![4] = opts.x;
  }
  if (typeof opts.width === "number") {
    base.width = opts.width;
  }
  return opts.fontName ? { ...base, fontName: opts.fontName } : base;
}

function fakeDoc(
  pages: FakeItem[][],
  styles: Record<string, { fontFamily?: string }> = {},
): PDFDocumentProxy {
  const doc = {
    numPages: pages.length,
    getPage: async (p: number) => ({
      getTextContent: async () => ({
        items: pages[p - 1] ?? [],
        styles,
        lang: null,
      }),
    }),
  };
  return doc as unknown as PDFDocumentProxy;
}

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "chapter-text-test-"));
  process.env.STORAGE_ROOT = root;
  loadPdfMock.mockReset();
});

afterEach(async () => {
  delete process.env.STORAGE_ROOT;
  await rm(root, { recursive: true, force: true });
});

async function writeBook(
  id: string,
  chapters: { title: string; startPage: number; endPage: number }[],
): Promise<void> {
  const dir = join(root, id);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "book.pdf"), Buffer.from("%PDF-"));
  await writeFile(
    join(dir, "meta.json"),
    JSON.stringify({
      id,
      title: id,
      fileName: `${id}.pdf`,
      chapters,
      addedAt: "2026-01-01T00:00:00.000Z",
    }),
    "utf-8",
  );
}

describe("getChapterText", () => {
  const id = "11111111-1111-1111-1111-111111111111";

  it("returns the title and structured blocks of the chapter", async () => {
    await writeBook(id, [{ title: "Intro", startPage: 1, endPage: 1 }]);
    loadPdfMock.mockResolvedValue(
      fakeDoc([[item("chapter body", 700, { size: 10, eol: true })]]),
    );

    const result = await getChapterText(id, 0);

    expect(result).toEqual({
      ok: true,
      title: "Intro",
      blocks: [{ type: "paragraph", runs: [{ text: "chapter body" }] }],
    });
  });

  it("reports book-not-found for a missing book", async () => {
    const result = await getChapterText("22222222-2222-2222-2222-222222222222", 0);

    expect(result).toEqual({ ok: false, reason: "book-not-found" });
  });

  it("reports chapter-not-found when idx is out of range", async () => {
    await writeBook(id, [{ title: "Only", startPage: 1, endPage: 1 }]);

    expect(await getChapterText(id, 5)).toEqual({
      ok: false,
      reason: "chapter-not-found",
    });
  });
});
