import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Chapter } from "../types.ts";

type Dest = string | unknown[] | null;
type PageRef = Parameters<PDFDocumentProxy["getPageIndex"]>[0];

interface OutlineNode {
  title: string;
  dest?: Dest;
  items?: OutlineNode[];
}

interface FlatEntry {
  title: string;
  startPage: number;
  level: number;
}

// Flat outlines often encode sub-items by prefixing the title with spaces.
// Treat this run of leading whitespace as extra nesting on top of tree depth.
const MANUAL_INDENT_SPACES = 2;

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

function manualIndent(rawTitle: string): number {
  const leading = rawTitle.match(/^\s*/)?.[0].length ?? 0;
  return Math.floor(leading / MANUAL_INDENT_SPACES);
}

function normalizeTitle(rawTitle: string): string {
  return rawTitle.replace(/\s+/g, " ").trim();
}

async function flatten(
  doc: PDFDocumentProxy,
  nodes: OutlineNode[],
  depth: number,
  out: FlatEntry[],
): Promise<void> {
  for (const node of nodes) {
    const rawTitle = typeof node.title === "string" ? node.title : "";
    const title = normalizeTitle(rawTitle);
    let startPage: number | null = null;
    try {
      startPage = await resolveStartPage(doc, (node.dest ?? null) as Dest);
    } catch {
      startPage = null;
    }
    if (startPage !== null && title.length > 0) {
      out.push({ title, startPage, level: depth + manualIndent(rawTitle) });
    }
    if (Array.isArray(node.items) && node.items.length > 0) {
      await flatten(doc, node.items, depth + 1, out);
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export async function extractChapters(doc: PDFDocumentProxy): Promise<Chapter[]> {
  const numPages = doc.numPages;
  const outline = (await doc.getOutline()) as OutlineNode[] | null;
  const fallback: Chapter[] = [
    { title: "Full book", startPage: 1, endPage: numPages, level: 0 },
  ];
  if (!outline || outline.length === 0) {
    return fallback;
  }

  const flat: FlatEntry[] = [];
  await flatten(doc, outline, 0, flat);
  if (flat.length === 0) {
    return fallback;
  }

  flat.sort((a, b) => a.startPage - b.startPage);

  const deduped: FlatEntry[] = [];
  for (const entry of flat) {
    const prev = deduped[deduped.length - 1];
    if (prev && prev.startPage === entry.startPage) {
      continue;
    }
    deduped.push(entry);
  }

  return deduped.map((entry, index) => {
    const next = deduped[index + 1];
    const startPage = clamp(entry.startPage, 1, numPages);
    const rawEnd = next ? next.startPage - 1 : numPages;
    const endPage = clamp(rawEnd, startPage, numPages);
    return { title: entry.title, startPage, endPage, level: entry.level };
  });
}
