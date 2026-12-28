import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { extractChapters } from "./outline.ts";

interface FakeNode {
  title: string;
  dest?: unknown;
  items?: FakeNode[];
}

interface PageRef {
  num: number;
}

interface FakeDocOptions {
  numPages: number;
  outline: FakeNode[] | null;
  // broken refs throw from getPageIndex (simulating a corrupt destination)
  broken?: number[];
}

function fakeDoc(opts: FakeDocOptions): PDFDocumentProxy {
  const broken = new Set(opts.broken ?? []);
  const doc = {
    numPages: opts.numPages,
    getOutline: async () => opts.outline,
    getDestination: async (name: string) => [{ num: Number(name) }],
    getPageIndex: async (ref: unknown) => {
      const num = (ref as PageRef).num;
      if (broken.has(num)) {
        throw new Error("broken dest");
      }
      return num;
    },
  };
  return doc as unknown as PDFDocumentProxy;
}

// dest arrays start with the page ref (an object in real pdf.js).
function dest(pageIndexZeroBased: number): unknown[] {
  return [{ num: pageIndexZeroBased }];
}

describe("extractChapters", () => {
  it("falls back to a single chapter when there is no outline", async () => {
    const doc = fakeDoc({ numPages: 10, outline: null });
    expect(await extractChapters(doc)).toEqual([
      { title: "Full book", startPage: 1, endPage: 10, level: 0 },
    ]);
  });

  it("flattens nested outline items in document order", async () => {
    const doc = fakeDoc({
      numPages: 20,
      outline: [
        {
          title: "Part One",
          dest: dest(0),
          items: [
            { title: "Chapter A", dest: dest(2) },
            { title: "Chapter B", dest: dest(5) },
          ],
        },
        { title: "Part Two", dest: dest(10) },
      ],
    });

    const chapters = await extractChapters(doc);
    expect(chapters.map((c) => [c.title, c.startPage, c.endPage, c.level])).toEqual([
      ["Part One", 1, 2, 0],
      ["Chapter A", 3, 5, 1],
      ["Chapter B", 6, 10, 1],
      ["Part Two", 11, 20, 0],
    ]);
  });

  it("skips items whose destination is broken but keeps the rest", async () => {
    const doc = fakeDoc({
      numPages: 12,
      outline: [
        { title: "Good", dest: dest(0) },
        { title: "Broken", dest: dest(99) },
        { title: "Also good", dest: dest(5) },
      ],
      broken: [99],
    });

    const chapters = await extractChapters(doc);
    expect(chapters.map((c) => c.title)).toEqual(["Good", "Also good"]);
    expect(chapters[0]).toEqual({ title: "Good", startPage: 1, endPage: 5, level: 0 });
  });

  it("trims titles and derives level from manual indentation", async () => {
    const doc = fakeDoc({
      numPages: 9,
      outline: [
        { title: "  Intro  ", dest: dest(0) },
        { title: "    Sub topic", dest: dest(3) },
      ],
    });

    const chapters = await extractChapters(doc);
    expect(chapters[0]).toEqual({ title: "Intro", startPage: 1, endPage: 3, level: 1 });
    expect(chapters[1]).toEqual({
      title: "Sub topic",
      startPage: 4,
      endPage: 9,
      level: 2,
    });
  });

  it("sorts by start page, clamps, and drops adjacent duplicates", async () => {
    const doc = fakeDoc({
      numPages: 6,
      outline: [
        { title: "Third", dest: dest(4) },
        { title: "First", dest: dest(0) },
        { title: "First dup", dest: dest(0) },
        { title: "Overshoot", dest: dest(20) },
      ],
    });

    const chapters = await extractChapters(doc);
    expect(chapters.map((c) => [c.title, c.startPage, c.endPage])).toEqual([
      ["First", 1, 4],
      ["Third", 5, 6],
      ["Overshoot", 6, 6],
    ]);
  });
});
