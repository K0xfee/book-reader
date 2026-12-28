import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";

const LINE_Y_THRESHOLD = 2;

interface TextItem {
  str: string;
  hasEOL: boolean;
  transform: number[];
}

function isTextItem(item: unknown): item is TextItem {
  return typeof (item as TextItem).str === "string";
}

function joinItems(items: unknown[]): string {
  let out = "";
  let prevY: number | null = null;
  for (const item of items) {
    if (!isTextItem(item)) {
      continue;
    }
    const y = typeof item.transform[5] === "number" ? item.transform[5] : null;
    if (prevY !== null && y !== null && Math.abs(y - prevY) > LINE_Y_THRESHOLD) {
      if (out.length > 0 && !out.endsWith("\n")) {
        out += "\n";
      }
    }
    out += item.str;
    if (item.hasEOL) {
      out += "\n";
    }
    if (y !== null) {
      prevY = y;
    }
  }
  return out;
}

function normalize(text: string): string {
  return text
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractChapterText(
  doc: PDFDocumentProxy,
  startPage: number,
  endPage: number,
): Promise<string> {
  const pages: string[] = [];
  for (let p = startPage; p <= endPage; p += 1) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    pages.push(joinItems(content.items));
  }
  return normalize(pages.join("\n\n"));
}
