import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { ChapterBlock, TextRun } from "../types.ts";

const LINE_Y_THRESHOLD = 2;
// A line counts as a heading when its font is this much larger than the
// chapter body size and the line is short.
const HEADING_SIZE_THRESHOLD = 1.15;
const HEADING_MAX_CHARS = 80;
const HEADING_L1_RATIO = 1.6;
const HEADING_L2_RATIO = 1.3;
// Vertical gap larger than this multiple of the line size starts a new paragraph.
const PARA_GAP_FACTOR = 1.5;

interface TextItem {
  str: string;
  hasEOL: boolean;
  transform: number[];
  fontName?: string;
}

interface FontStyle {
  fontFamily?: string;
}

interface Line {
  y: number;
  page: number;
  size: number;
  text: string;
  runs: TextRun[];
  breakBefore: boolean;
}

function isTextItem(item: unknown): item is TextItem {
  return typeof (item as TextItem).str === "string";
}

function itemSize(item: TextItem): number {
  const scale = Math.abs(item.transform[0] ?? 0);
  return Math.round(scale) || 1;
}

function isBold(
  item: TextItem,
  styles: Record<string, FontStyle | undefined>,
): boolean {
  const fontName = item.fontName;
  if (fontName) {
    const family = styles[fontName]?.fontFamily;
    if (typeof family === "string" && /bold/i.test(family)) {
      return true;
    }
    if (/bold/i.test(fontName)) {
      return true;
    }
  }
  return false;
}

function pushRun(runs: TextRun[], text: string, bold: boolean): void {
  if (text.length === 0) {
    return;
  }
  const last = runs[runs.length - 1];
  if (last && Boolean(last.bold) === bold) {
    last.text += text;
    return;
  }
  runs.push(bold ? { text, bold: true } : { text });
}

function collapseRuns(runs: TextRun[]): TextRun[] {
  const collapsed: TextRun[] = [];
  for (const run of runs) {
    pushRun(collapsed, run.text.replace(/[ \t]+/g, " "), Boolean(run.bold));
  }
  if (collapsed.length > 0) {
    collapsed[0]!.text = collapsed[0]!.text.replace(/^ +/, "");
    const last = collapsed[collapsed.length - 1]!;
    last.text = last.text.replace(/ +$/, "");
  }
  return collapsed.filter((run) => run.text.length > 0);
}

function finalizeLine(
  rawRuns: TextRun[],
  sizes: Map<number, number>,
  y: number,
  page: number,
): Line | null {
  const runs = collapseRuns(rawRuns);
  const text = runs.map((run) => run.text).join("");
  if (text.trim().length === 0) {
    return null;
  }
  let size = 1;
  let best = -1;
  for (const [candidate, weight] of sizes) {
    if (weight > best) {
      best = weight;
      size = candidate;
    }
  }
  return { y, page, size, text, runs, breakBefore: false };
}

function pageLines(
  items: unknown[],
  styles: Record<string, FontStyle | undefined>,
  page: number,
): Line[] {
  const lines: Line[] = [];
  let runs: TextRun[] = [];
  let sizes = new Map<number, number>();
  let lineY = 0;
  let open = false;
  let prevY: number | null = null;

  const closeLine = (): void => {
    if (open) {
      const line = finalizeLine(runs, sizes, lineY, page);
      if (line) {
        lines.push(line);
      }
    }
    runs = [];
    sizes = new Map();
    open = false;
  };

  for (const item of items) {
    if (!isTextItem(item)) {
      continue;
    }
    const y = typeof item.transform[5] === "number" ? item.transform[5] : lineY;
    if (open && prevY !== null && Math.abs(y - prevY) > LINE_Y_THRESHOLD) {
      closeLine();
    }
    if (!open) {
      lineY = y;
      open = true;
    }
    const size = itemSize(item);
    pushRun(runs, item.str, isBold(item, styles));
    sizes.set(size, (sizes.get(size) ?? 0) + item.str.length);
    prevY = y;
    if (item.hasEOL) {
      closeLine();
      prevY = null;
    }
  }
  closeLine();
  return lines;
}

function bodySize(lines: Line[]): number {
  const weights = new Map<number, number>();
  for (const line of lines) {
    weights.set(line.size, (weights.get(line.size) ?? 0) + line.text.length);
  }
  let size = 1;
  let best = -1;
  for (const [candidate, weight] of weights) {
    if (weight > best) {
      best = weight;
      size = candidate;
    }
  }
  return size || 1;
}

function isHeading(line: Line, body: number): boolean {
  return (
    line.text.length <= HEADING_MAX_CHARS &&
    line.size >= body * HEADING_SIZE_THRESHOLD
  );
}

function headingLevel(size: number, body: number): number {
  const ratio = size / body;
  if (ratio >= HEADING_L1_RATIO) {
    return 1;
  }
  if (ratio >= HEADING_L2_RATIO) {
    return 2;
  }
  return 3;
}

function appendSpace(runs: TextRun[]): void {
  const last = runs[runs.length - 1];
  if (last && !last.text.endsWith(" ")) {
    last.text += " ";
  }
}

export async function extractChapterBlocks(
  doc: PDFDocumentProxy,
  startPage: number,
  endPage: number,
): Promise<ChapterBlock[]> {
  const lines: Line[] = [];
  for (let p = startPage; p <= endPage; p += 1) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const styles = (content.styles ?? {}) as Record<string, FontStyle | undefined>;
    lines.push(...pageLines(content.items, styles, p));
  }
  if (lines.length === 0) {
    return [];
  }

  const body = bodySize(lines);
  for (let i = 0; i < lines.length; i += 1) {
    const prev = lines[i - 1];
    const cur = lines[i]!;
    if (!prev || prev.page !== cur.page) {
      cur.breakBefore = true;
      continue;
    }
    cur.breakBefore = prev.y - cur.y > cur.size * PARA_GAP_FACTOR;
  }

  const blocks: ChapterBlock[] = [];
  let pending: TextRun[] | null = null;
  const flush = (): void => {
    if (pending && pending.length > 0) {
      blocks.push({ type: "paragraph", runs: pending });
    }
    pending = null;
  };

  for (const line of lines) {
    if (isHeading(line, body)) {
      flush();
      blocks.push({
        type: "heading",
        level: headingLevel(line.size, body),
        text: line.text,
      });
      continue;
    }
    if (line.breakBefore) {
      flush();
    }
    if (!pending) {
      pending = [];
    } else {
      appendSpace(pending);
    }
    for (const run of line.runs) {
      pushRun(pending, run.text, Boolean(run.bold));
    }
  }
  flush();
  return blocks;
}
