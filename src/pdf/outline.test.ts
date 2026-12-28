import { describe, expect, it } from "vitest";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { extractChapters } from "./outline";

interface FakeOutlineItem {
  title: string;
  dest: unknown;
}

function makeDoc(options: {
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

describe("extractChapters", () => {
  it("maps top-level outline items to chapters with computed endPage", async () => {
    const refA = { num: 1, gen: 0 };
    const refB = { num: 2, gen: 0 };
    const refC = { num: 3, gen: 0 };
    const pageIndexByRef = new Map<unknown, number>([
      [refA, 0],
      [refB, 4],
      [refC, 9],
    ]);
    const doc = makeDoc({
      numPages: 20,
      pageIndexByRef,
      outline: [
        {
          title: "One",
          dest: [refA],
        },
        {
          title: "Two",
          dest: [refB],
          // nested children must be ignored for this scope
        },
        {
          title: "Three",
          dest: [refC],
        },
      ],
    });

    const chapters = await extractChapters(doc);

    expect(chapters).toEqual([
      { title: "One", startPage: 1, endPage: 4 },
      { title: "Two", startPage: 5, endPage: 9 },
      { title: "Three", startPage: 10, endPage: 20 },
    ]);
  });

  it("falls back to a single chapter when the outline is null", async () => {
    const doc = makeDoc({ numPages: 12, outline: null });

    const chapters = await extractChapters(doc);

    expect(chapters).toEqual([
      { title: "Full book", startPage: 1, endPage: 12 },
    ]);
  });

  it("falls back to a single chapter when the outline is empty", async () => {
    const doc = makeDoc({ numPages: 7, outline: [] });

    const chapters = await extractChapters(doc);

    expect(chapters).toEqual([
      { title: "Full book", startPage: 1, endPage: 7 },
    ]);
  });
});
