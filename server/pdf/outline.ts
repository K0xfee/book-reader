import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Chapter } from "../types.ts";

type Dest = string | unknown[] | null;
type PageRef = Parameters<PDFDocumentProxy["getPageIndex"]>[0];

async function resolveStartPage(
  doc: PDFDocumentProxy,
  dest: Dest,
): Promise<number | null> {
  const destArray = typeof dest === "string" ? await doc.getDestination(dest) : dest;
  if (!Array.isArray(destArray) || destArray.length === 0) {
    return null;
  }
  const ref = destArray[0];
  if (!ref) {
    return null;
  }
  const pageIndex = await doc.getPageIndex(ref as PageRef);
  return pageIndex + 1;
}

export async function extractChapters(doc: PDFDocumentProxy): Promise<Chapter[]> {
  const outline = await doc.getOutline();
  const fallback: Chapter[] = [
    { title: "Full book", startPage: 1, endPage: doc.numPages },
  ];
  if (!outline || outline.length === 0) {
    return fallback;
  }

  const starts: { title: string; startPage: number }[] = [];
  for (const item of outline) {
    const startPage = await resolveStartPage(doc, item.dest as Dest);
    if (startPage !== null) {
      starts.push({ title: item.title, startPage });
    }
  }

  if (starts.length === 0) {
    return fallback;
  }

  return starts.map((start, index) => {
    const next = starts[index + 1];
    const endPage = next ? next.startPage - 1 : doc.numPages;
    return { title: start.title, startPage: start.startPage, endPage };
  });
}
