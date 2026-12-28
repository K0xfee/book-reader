import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { extractChapterBlocks } from "./text.ts";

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

describe("extractChapterBlocks", () => {
  it("joins body items on a line into a single paragraph", async () => {
    const doc = fakeDoc([
      [item("Hello", 700, { size: 10 }), item(" world", 700, { size: 10, eol: true })],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      { type: "paragraph", runs: [{ text: "Hello world" }] },
    ]);
  });

  it("treats a short, larger line as a heading", async () => {
    const doc = fakeDoc([
      [
        item("Chapter One", 700, { size: 20, eol: true }),
        item("This is the body paragraph text.", 680, { size: 10, eol: true }),
      ],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      { type: "heading", level: 1, text: "Chapter One" },
      {
        type: "paragraph",
        runs: [{ text: "This is the body paragraph text." }],
      },
    ]);
  });

  it("marks runs bold from the font name", async () => {
    const doc = fakeDoc([
      [
        item("normal ", 700, { size: 10 }),
        item("bold", 700, { size: 10, eol: true, fontName: "ABCD+Arial-Bold" }),
      ],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      {
        type: "paragraph",
        runs: [{ text: "normal " }, { text: "bold", bold: true }],
      },
    ]);
  });

  it("marks runs bold from the resolved font family style", async () => {
    const doc = fakeDoc(
      [[item("strong text", 700, { size: 10, eol: true, fontName: "g_d0_f1" })]],
      { g_d0_f1: { fontFamily: "sans-serif Bold" } },
    );

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      { type: "paragraph", runs: [{ text: "strong text", bold: true }] },
    ]);
  });

  it("skips marked-content items without a str", async () => {
    const doc = fakeDoc([
      [{ type: "beginMarkedContent" }, item("real text", 700, { size: 10, eol: true })],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      { type: "paragraph", runs: [{ text: "real text" }] },
    ]);
  });

  it("returns an empty list when the chapter has no text", async () => {
    const doc = fakeDoc([[]]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([]);
  });

  it("drops bare page numbers that repeat across pages and strips merged prefixes", async () => {
    const doc = fakeDoc([
      [
        item("45", 760, { size: 10, eol: true }),
        item("First body paragraph on page one.", 700, { size: 10, eol: true }),
      ],
      [
        item("46", 760, { size: 10, eol: true }),
        item("Second body paragraph here now.", 700, { size: 10, eol: true }),
      ],
      [
        item("47", 760, { size: 10, eol: true }),
        item("12 Third body paragraph text here.", 700, { size: 10, eol: true }),
      ],
    ]);

    const blocks = await extractChapterBlocks(doc, 1, 3);

    expect(blocks).toEqual([
      { type: "paragraph", runs: [{ text: "First body paragraph on page one." }] },
      { type: "paragraph", runs: [{ text: "Second body paragraph here now." }] },
      { type: "paragraph", runs: [{ text: "Third body paragraph text here." }] },
    ]);
  });

  it("marks a run bold when its font differs from the body font on a short line", async () => {
    const doc = fakeDoc([
      [
        item("This is a long body paragraph of normal text.", 700, {
          size: 10,
          eol: true,
          fontName: "Body",
        }),
        item("normal ", 680, { size: 10, fontName: "Body" }),
        item("emphasis", 680, { size: 10, eol: true, fontName: "Emph" }),
      ],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      {
        type: "paragraph",
        runs: [{ text: "This is a long body paragraph of normal text." }],
      },
      {
        type: "paragraph",
        runs: [{ text: "normal " }, { text: "emphasis", bold: true }],
      },
    ]);
  });

  it("does not bold a diacritic font subset that splits words mid-token", async () => {
    const doc = fakeDoc([
      [
        item("Ngai ", 700, { size: 10, fontName: "Body" }),
        item("o", 700, { size: 10, fontName: "Accent" }),
        item(" tren moi lo", 700, { size: 10, fontName: "Body" }),
        item("a", 700, { size: 10, fontName: "Accent" }),
        item("i, xuyen th", 700, { size: 10, fontName: "Body" }),
        item("a", 700, { size: 10, fontName: "Accent" }),
        item("u moi su va trong moi ng", 700, { size: 10, fontName: "Body" }),
        item("u", 700, { size: 10, fontName: "Accent" }),
        item("oi.", 700, { size: 10, eol: true, fontName: "Body" }),
      ],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      {
        type: "paragraph",
        runs: [{ text: "Ngai o tren moi loai, xuyen thau moi su va trong moi nguoi." }],
      },
    ]);
  });

  it("bolds a mid-word emphasis cluster and makes its opening line a heading", async () => {
    const doc = fakeDoc([
      [
        item("Body te", 700, { size: 10, fontName: "Bbase", x: 50, width: 300 }),
        item("x", 700, { size: 10, fontName: "Bacc" }),
        item("t goes he", 700, { size: 10, fontName: "Bbase" }),
        item("r", 700, { size: 10, fontName: "Bacc" }),
        item("e.", 700, { size: 10, eol: true, fontName: "Bbase" }),
        item("More bo", 685, { size: 10, fontName: "Bbase", x: 50, width: 300 }),
        item("d", 685, { size: 10, fontName: "Bacc" }),
        item("y text ri", 685, { size: 10, fontName: "Bbase" }),
        item("g", 685, { size: 10, fontName: "Bacc" }),
        item("ht.", 685, { size: 10, eol: true, fontName: "Bbase" }),
        item("I. Ngu", 660, { size: 10, fontName: "Hbase", x: 50, width: 150 }),
        item("o", 660, { size: 10, fontName: "Hacc" }),
        item("i de", 660, { size: 10, fontName: "Hbase" }),
        item("f", 660, { size: 10, fontName: "Hacc" }),
        item("gh.", 660, { size: 10, eol: true, fontName: "Hbase" }),
      ],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      {
        type: "paragraph",
        runs: [{ text: "Body text goes here. More body text right." }],
      },
      { type: "heading", level: 3, text: "I. Nguoi defgh." },
    ]);
  });

  it("keeps the body paragraph after a body-size bold heading separate", async () => {
    const doc = fakeDoc([
      [
        item("A normal body paragraph that opens the chapter here.", 700, {
          size: 10,
          eol: true,
          fontName: "Body",
          x: 50,
          width: 300,
        }),
        item("I. Heading bold line here.", 680, {
          size: 10,
          eol: true,
          fontName: "Emph",
          x: 50,
          width: 200,
        }),
        item("Thanh Paul wrote more body text right below.", 668, {
          size: 10,
          eol: true,
          fontName: "Body",
          x: 50,
          width: 300,
        }),
      ],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      {
        type: "paragraph",
        runs: [{ text: "A normal body paragraph that opens the chapter here." }],
      },
      { type: "heading", level: 3, text: "I. Heading bold line here." },
      {
        type: "paragraph",
        runs: [{ text: "Thanh Paul wrote more body text right below." }],
      },
    ]);
  });

  it("groups bullet lines into a list, stripping the marker", async () => {
    const doc = fakeDoc([
      [
        item("- Tri thuc la suc manh.", 700, { size: 10, eol: true }),
        item("- Cay coi lon len.", 680, { size: 10, eol: true }),
      ],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      {
        type: "list",
        items: [[{ text: "Tri thuc la suc manh." }], [{ text: "Cay coi lon len." }]],
      },
    ]);
  });

  it("groups numbered lines into a list, stripping the marker", async () => {
    const doc = fakeDoc([
      [
        item("1. Alpha item here.", 700, { size: 10, eol: true }),
        item("2. Beta item here.", 680, { size: 10, eol: true }),
      ],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      {
        type: "list",
        items: [[{ text: "Alpha item here." }], [{ text: "Beta item here." }]],
      },
    ]);
  });

  it("keeps a body paragraph separate from a following list", async () => {
    const doc = fakeDoc([
      [
        item("A normal body paragraph of the chapter.", 700, {
          size: 10,
          eol: true,
          x: 50,
          width: 300,
        }),
        item("- First listed point.", 660, { size: 10, eol: true, x: 50, width: 200 }),
        item("- Second listed point.", 640, { size: 10, eol: true, x: 50, width: 200 }),
      ],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      {
        type: "paragraph",
        runs: [{ text: "A normal body paragraph of the chapter." }],
      },
      {
        type: "list",
        items: [[{ text: "First listed point." }], [{ text: "Second listed point." }]],
      },
    ]);
  });

  it("joins an indented wrapped line into the current list item", async () => {
    const doc = fakeDoc([
      [
        item("Body margin paragraph of the chapter here.", 700, {
          size: 10,
          eol: true,
          x: 50,
          width: 300,
        }),
        item("- First list item text", 680, { size: 10, eol: true, x: 50, width: 200 }),
        item("wrapped continuation line", 660, { size: 10, eol: true, x: 90, width: 180 }),
        item("- Second item", 640, { size: 10, eol: true, x: 50, width: 150 }),
      ],
    ]);

    expect(await extractChapterBlocks(doc, 1, 1)).toEqual([
      {
        type: "paragraph",
        runs: [{ text: "Body margin paragraph of the chapter here." }],
      },
      {
        type: "list",
        items: [
          [{ text: "First list item text wrapped continuation line" }],
          [{ text: "Second item" }],
        ],
      },
    ]);
  });

  it("treats a short centered bold line at body size as a heading", async () => {
    const doc = fakeDoc([
      [
        item("First body paragraph of the chapter here.", 700, {
          size: 10,
          eol: true,
          fontName: "Body",
          x: 100,
          width: 300,
        }),
        item("TINH HOA", 680, {
          size: 10,
          eol: true,
          fontName: "Title",
          x: 220,
          width: 60,
        }),
        item("Second body paragraph of the chapter here.", 660, {
          size: 10,
          eol: true,
          fontName: "Body",
          x: 100,
          width: 300,
        }),
      ],
    ]);

    const blocks = await extractChapterBlocks(doc, 1, 1);

    expect(blocks).toContainEqual({ type: "heading", level: 3, text: "TINH HOA" });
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
