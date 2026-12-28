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
// Running headers/footers are short; longer edge lines are treated as body.
const HEADER_MAX_CHARS = 60;
// A run in a non-body font no longer than this (or on a short line) is emphasis.
const EMPHASIS_RUN_MAX = 60;
const CENTER_MIN_INSET_RATIO = 0.08;
const CENTER_BALANCE_RATIO = 0.15;
const CENTER_MAX_WIDTH_RATIO = 0.9;
// A line indented beyond the body margin by this multiple of the body size is a
// wrapped continuation of the current list item.
const LIST_INDENT_FACTOR = 2;
const BULLET_MARKER = /^[-•–]\s+/;
const ORDERED_MARKER = /^\d{1,3}[.)]\s+/;
// A bold paragraph-opening line led by a Roman-numeral or numeric outline marker
// is a heading even at body size and left-aligned (e.g. "I. …", "II. …").
const HEADING_MARKER = /^\s*(?:[IVXLCDM]{1,4}|\d{1,3})[.)]\s/;

interface TextItem {
  str: string;
  hasEOL: boolean;
  transform: number[];
  fontName?: string;
  width?: number;
}

interface FontStyle {
  fontFamily?: string;
}

interface RawRun {
  text: string;
  fontName?: string;
  boldByName: boolean;
  bold: boolean;
}

interface Line {
  y: number;
  page: number;
  size: number;
  left: number;
  right: number;
  text: string;
  runs: RawRun[];
  breakBefore: boolean;
}

function isTextItem(item: unknown): item is TextItem {
  return typeof (item as TextItem).str === "string";
}

function itemSize(item: TextItem): number {
  const scale = Math.abs(item.transform[0] ?? 0);
  return Math.round(scale * 10) / 10 || 1;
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

function pushRawRun(
  runs: RawRun[],
  text: string,
  fontName: string | undefined,
  boldByName: boolean,
): void {
  if (text.length === 0) {
    return;
  }
  const last = runs[runs.length - 1];
  if (last && last.boldByName === boldByName && last.fontName === fontName) {
    last.text += text;
    return;
  }
  const run: RawRun = { text, boldByName, bold: boldByName };
  if (fontName !== undefined) {
    run.fontName = fontName;
  }
  runs.push(run);
}

function collapseRuns(runs: RawRun[]): RawRun[] {
  const collapsed: RawRun[] = [];
  for (const run of runs) {
    pushRawRun(collapsed, run.text.replace(/[ \t]+/g, " "), run.fontName, run.boldByName);
  }
  if (collapsed.length > 0) {
    collapsed[0]!.text = collapsed[0]!.text.replace(/^ +/, "");
    const last = collapsed[collapsed.length - 1]!;
    last.text = last.text.replace(/ +$/, "");
  }
  return collapsed.filter((run) => run.text.length > 0);
}

function finalizeLine(
  rawRuns: RawRun[],
  sizes: Map<number, number>,
  y: number,
  page: number,
  left: number,
  right: number,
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
  return { y, page, size, left, right, text, runs, breakBefore: false };
}

function pageLines(
  items: unknown[],
  styles: Record<string, FontStyle | undefined>,
  page: number,
): Line[] {
  const lines: Line[] = [];
  let runs: RawRun[] = [];
  let sizes = new Map<number, number>();
  let lineY = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let open = false;
  let prevY: number | null = null;

  const closeLine = (): void => {
    if (open) {
      const line = finalizeLine(
        runs,
        sizes,
        lineY,
        page,
        minX === Infinity ? 0 : minX,
        maxX === -Infinity ? 0 : maxX,
      );
      if (line) {
        lines.push(line);
      }
    }
    runs = [];
    sizes = new Map();
    minX = Infinity;
    maxX = -Infinity;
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
    const x = typeof item.transform[4] === "number" ? item.transform[4] : 0;
    const w = typeof item.width === "number" ? item.width : 0;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x + w);
    pushRawRun(runs, item.str, item.fontName, isBold(item, styles));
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

function bodyBounds(lines: Line[]): { left: number; right: number } {
  let left = Infinity;
  let right = -Infinity;
  for (const line of lines) {
    if (line.right <= line.left) {
      continue;
    }
    left = Math.min(left, line.left);
    right = Math.max(right, line.right);
  }
  return left === Infinity ? { left: 0, right: 0 } : { left, right };
}

// Vietnamese PDFs embed each logical font as several subsets (a base subset plus
// a subset carrying accented glyphs), with generic names and no weight metadata.
// Group subsets into logical fonts by their dominant mid-word gluing partner: for
// each font, pick the single other font it most often glues to inside a word, then
// union those pairs. Cross-links between unrelated fonts stay small and are never a
// font's maximum, so this keeps emphasis and body apart instead of collapsing them.
const GLUE_NOISE_MIN = 3;

function midWordGlues(lines: Line[]): Map<string, Map<string, number>> {
  const counts = new Map<string, Map<string, number>>();
  const bump = (a: string, b: string): void => {
    let partners = counts.get(a);
    if (!partners) {
      partners = new Map();
      counts.set(a, partners);
    }
    partners.set(b, (partners.get(b) ?? 0) + 1);
  };
  for (const line of lines) {
    const runs = line.runs;
    for (let i = 0; i < runs.length - 1; i += 1) {
      const a = runs[i]!;
      const b = runs[i + 1]!;
      if (!a.fontName || !b.fontName || a.fontName === b.fontName) {
        continue;
      }
      if (/\s$/.test(a.text) || /^\s/.test(b.text)) {
        continue;
      }
      bump(a.fontName, b.fontName);
      bump(b.fontName, a.fontName);
    }
  }
  return counts;
}

function dominantPartner(partners: Map<string, number> | undefined): string | undefined {
  if (!partners) {
    return undefined;
  }
  let best: string | undefined;
  let bestCount = 0;
  for (const [font, count] of partners) {
    if (count > bestCount) {
      bestCount = count;
      best = font;
    }
  }
  return bestCount >= GLUE_NOISE_MIN ? best : undefined;
}

function logicalFonts(lines: Line[]): Map<string, string> {
  const parent = new Map<string, string>();
  const add = (x: string): void => {
    if (!parent.has(x)) {
      parent.set(x, x);
    }
  };
  const find = (x: string): string => {
    let root = x;
    while (parent.get(root) !== root) {
      root = parent.get(root)!;
    }
    let cur = x;
    while (cur !== root) {
      const next = parent.get(cur)!;
      parent.set(cur, root);
      cur = next;
    }
    return root;
  };
  const union = (a: string, b: string): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) {
      parent.set(ra, rb);
    }
  };
  for (const line of lines) {
    for (const run of line.runs) {
      if (run.fontName) {
        add(run.fontName);
      }
    }
  }
  const glues = midWordGlues(lines);
  for (const font of [...parent.keys()]) {
    const partner = dominantPartner(glues.get(font));
    if (partner) {
      add(partner);
      union(font, partner);
    }
  }
  const groups = new Map<string, string>();
  for (const font of parent.keys()) {
    groups.set(font, find(font));
  }
  return groups;
}

function bodyLogicalFont(lines: Line[], groups: Map<string, string>): string | undefined {
  const weights = new Map<string, number>();
  for (const line of lines) {
    for (const run of line.runs) {
      const group = run.fontName ? groups.get(run.fontName) : undefined;
      if (!group) {
        continue;
      }
      weights.set(group, (weights.get(group) ?? 0) + run.text.trim().length);
    }
  }
  let body: string | undefined;
  let best = -1;
  for (const [group, weight] of weights) {
    if (weight > best) {
      best = weight;
      body = group;
    }
  }
  return body;
}

function isEmphasis(
  run: RawRun,
  line: Line,
  groups: Map<string, string>,
  bodyGroup: string | undefined,
): boolean {
  if (!run.fontName || !bodyGroup) {
    return false;
  }
  const group = groups.get(run.fontName);
  if (!group || group === bodyGroup) {
    return false;
  }
  const runLen = run.text.trim().length;
  if (runLen === 0) {
    return false;
  }
  return runLen <= EMPHASIS_RUN_MAX || line.text.trim().length <= HEADING_MAX_CHARS;
}

function assignBold(lines: Line[]): void {
  const groups = logicalFonts(lines);
  const bodyGroup = bodyLogicalFont(lines, groups);
  for (const line of lines) {
    for (const run of line.runs) {
      run.bold = run.boldByName || isEmphasis(run, line, groups, bodyGroup);
    }
  }
}

function lineIsBold(line: Line): boolean {
  let bold = 0;
  let total = 0;
  for (const run of line.runs) {
    const len = run.text.trim().length;
    total += len;
    if (run.bold) {
      bold += len;
    }
  }
  return total > 0 && bold / total >= 0.6;
}

function isCentered(line: Line, left: number, right: number): boolean {
  const full = right - left;
  if (full <= 0) {
    return false;
  }
  const leftInset = line.left - left;
  const rightInset = right - line.right;
  if (leftInset <= 0 || rightInset <= 0) {
    return false;
  }
  if (leftInset < full * CENTER_MIN_INSET_RATIO || rightInset < full * CENTER_MIN_INSET_RATIO) {
    return false;
  }
  if (Math.abs(leftInset - rightInset) > full * CENTER_BALANCE_RATIO) {
    return false;
  }
  return line.right - line.left < full * CENTER_MAX_WIDTH_RATIO;
}

function isHeading(line: Line, body: number, bounds: { left: number; right: number }): boolean {
  if (line.text.length > HEADING_MAX_CHARS) {
    return false;
  }
  if (line.size >= body * HEADING_SIZE_THRESHOLD) {
    return true;
  }
  if (!lineIsBold(line)) {
    return false;
  }
  if (isCentered(line, bounds.left, bounds.right)) {
    return true;
  }
  return line.breakBefore && HEADING_MARKER.test(line.text);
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

function pageExtents(lines: Line[]): Map<number, { top: number; bottom: number }> {
  const extents = new Map<number, { top: number; bottom: number }>();
  for (const line of lines) {
    const cur = extents.get(line.page);
    if (!cur) {
      extents.set(line.page, { top: line.y, bottom: line.y });
    } else {
      cur.top = Math.max(cur.top, line.y);
      cur.bottom = Math.min(cur.bottom, line.y);
    }
  }
  return extents;
}

function normalizeHeader(text: string): string {
  return text.toLowerCase().replace(/\d+/g, "").replace(/\s+/g, " ").trim();
}

// Drop lines that repeat in the same top/bottom band across many pages
// (running headers, footers, bare page numbers). Threshold stays conservative
// — appear on >=3 pages or >=half the chapter's pages — to avoid cutting body.
function removeRunningHeaders(lines: Line[], pageCount: number): Line[] {
  if (pageCount < 2 || lines.length === 0) {
    return lines;
  }
  const extents = pageExtents(lines);
  const groups = new Map<string, { lines: Set<Line>; pages: Set<number> }>();
  for (const line of lines) {
    if (line.text.length > HEADER_MAX_CHARS) {
      continue;
    }
    const extent = extents.get(line.page)!;
    let band: string | null = null;
    if (line.y >= extent.top - LINE_Y_THRESHOLD) {
      band = "top";
    } else if (line.y <= extent.bottom + LINE_Y_THRESHOLD) {
      band = "bottom";
    }
    if (!band) {
      continue;
    }
    const key = `${band} ${normalizeHeader(line.text)}`;
    let group = groups.get(key);
    if (!group) {
      group = { lines: new Set(), pages: new Set() };
      groups.set(key, group);
    }
    group.lines.add(line);
    group.pages.add(line.page);
  }
  const drop = new Set<Line>();
  for (const group of groups.values()) {
    const seen = group.pages.size;
    if (seen >= 2 && (seen >= 3 || seen * 2 >= pageCount)) {
      for (const line of group.lines) {
        drop.add(line);
      }
    }
  }
  return drop.size === 0 ? lines : lines.filter((line) => !drop.has(line));
}

function dropPrefix(line: Line, count: number): void {
  let remaining = count;
  while (remaining > 0 && line.runs.length > 0) {
    const first = line.runs[0]!;
    if (first.text.length <= remaining) {
      remaining -= first.text.length;
      line.runs.shift();
    } else {
      first.text = first.text.slice(remaining);
      remaining = 0;
    }
  }
  line.text = line.runs.map((run) => run.text).join("");
}

// A bare page-number token sometimes merges into the first body line of a page.
// Strip a leading number from each page's top-most line when text follows it.
function stripLeadingPageNumbers(lines: Line[]): void {
  const topByPage = new Map<number, Line>();
  for (const line of lines) {
    const cur = topByPage.get(line.page);
    if (!cur || line.y > cur.y) {
      topByPage.set(line.page, line);
    }
  }
  for (const line of topByPage.values()) {
    const match = line.text.match(/^\s*\d{1,4}\s+(?=\p{L})/u);
    if (match) {
      dropPrefix(line, match[0].length);
    }
  }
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

function appendSpace(runs: TextRun[]): void {
  const last = runs[runs.length - 1];
  if (last && !last.text.endsWith(" ")) {
    last.text += " ";
  }
}

function listMarkerLength(text: string): number {
  const bullet = BULLET_MARKER.exec(text);
  if (bullet) {
    return bullet[0].length;
  }
  const ordered = ORDERED_MARKER.exec(text);
  return ordered ? ordered[0].length : -1;
}

function isListIndented(line: Line, left: number, body: number): boolean {
  return line.left - left >= body * LIST_INDENT_FACTOR;
}

function runsAfter(runs: RawRun[], skip: number): TextRun[] {
  const out: TextRun[] = [];
  let remaining = skip;
  for (const run of runs) {
    let text = run.text;
    if (remaining > 0) {
      if (text.length <= remaining) {
        remaining -= text.length;
        continue;
      }
      text = text.slice(remaining);
      remaining = 0;
    }
    pushRun(out, text, run.bold);
  }
  return out;
}

export async function extractChapterBlocks(
  doc: PDFDocumentProxy,
  startPage: number,
  endPage: number,
): Promise<ChapterBlock[]> {
  let lines: Line[] = [];
  for (let p = startPage; p <= endPage; p += 1) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const styles = (content.styles ?? {}) as Record<string, FontStyle | undefined>;
    lines.push(...pageLines(content.items, styles, p));
  }

  lines = removeRunningHeaders(lines, endPage - startPage + 1);
  stripLeadingPageNumbers(lines);
  lines = lines.filter((line) => line.text.trim().length > 0);
  if (lines.length === 0) {
    return [];
  }

  assignBold(lines);
  const body = bodySize(lines);
  const bounds = bodyBounds(lines);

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
  let listItems: TextRun[][] | null = null;
  const flushPara = (): void => {
    if (pending && pending.length > 0) {
      blocks.push({ type: "paragraph", runs: pending });
    }
    pending = null;
  };
  const flushList = (): void => {
    if (listItems && listItems.length > 0) {
      blocks.push({ type: "list", items: listItems });
    }
    listItems = null;
  };

  for (const line of lines) {
    if (isHeading(line, body, bounds)) {
      flushPara();
      flushList();
      blocks.push({
        type: "heading",
        level: headingLevel(line.size, body),
        text: line.text,
      });
      continue;
    }
    const markerLen = listMarkerLength(line.text);
    if (markerLen >= 0) {
      flushPara();
      if (!listItems) {
        listItems = [];
      }
      listItems.push(runsAfter(line.runs, markerLen));
      continue;
    }
    if (listItems && isListIndented(line, bounds.left, body)) {
      const item = listItems[listItems.length - 1]!;
      appendSpace(item);
      for (const run of line.runs) {
        pushRun(item, run.text, run.bold);
      }
      continue;
    }
    flushList();
    if (line.breakBefore) {
      flushPara();
    }
    if (!pending) {
      pending = [];
    } else {
      appendSpace(pending);
    }
    for (const run of line.runs) {
      pushRun(pending, run.text, run.bold);
    }
  }
  flushPara();
  flushList();
  return blocks;
}
