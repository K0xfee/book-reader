import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { extractChapterText } from "./text.ts";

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
  type?: string;
}

function item(str: string, y: number, hasEOL = false): FakeItem {
  return { str, hasEOL, transform: [1, 0, 0, 1, 0, y] };
}

function fakeDoc(pages: FakeItem[][]): PDFDocumentProxy {
  const doc = {
    numPages: pages.length,
    getPage: async (p: number) => ({
      getTextContent: async () => ({
        items: pages[p - 1] ?? [],
        styles: {},
        lang: null,
      }),
    }),
  };
  return doc as unknown as PDFDocumentProxy;
}

describe("extractChapterText", () => {
  it("joins items in order and breaks lines on hasEOL", async () => {
    const doc = fakeDoc([
      [item("Hello", 700), item(" world", 700, true), item("Second line", 680)],
    ]);

    expect(await extractChapterText(doc, 1, 1)).toBe("Hello world\nSecond line");
  });

  it("breaks a line when the y coordinate drops past the threshold", async () => {
    const doc = fakeDoc([[item("Line A", 700), item("Line B", 680)]]);

    expect(await extractChapterText(doc, 1, 1)).toBe("Line A\nLine B");
  });

  it("joins pages with a blank line and normalizes whitespace", async () => {
    const doc = fakeDoc([
      [item("foo   bar", 700)],
      [item("Chapter two", 700)],
    ]);

    expect(await extractChapterText(doc, 1, 2)).toBe("foo bar\n\nChapter two");
  });

  it("skips marked-content items without a str", async () => {
    const doc = fakeDoc([
      [{ type: "beginMarkedContent" }, item("real text", 700)],
    ]);

    expect(await extractChapterText(doc, 1, 1)).toBe("real text");
  });
});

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

  it("returns the title and extracted text of the chapter", async () => {
    await writeBook(id, [{ title: "Intro", startPage: 1, endPage: 1 }]);
    loadPdfMock.mockResolvedValue(fakeDoc([[item("chapter body", 700)]]));

    const result = await getChapterText(id, 0);

    expect(result).toEqual({ ok: true, title: "Intro", text: "chapter body" });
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
