import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PdfParseError } from "./errors.ts";
import { loadPdf } from "./pdf/loader.ts";
import { extractChapters } from "./pdf/outline.ts";
import { extractChapterBlocks } from "./pdf/text.ts";
import { bookDir, storageRoot, writeJsonAtomic } from "./storage.ts";
import type { BookListItem, BookMeta, ChapterBlock } from "./types.ts";

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidId(id: string): boolean {
  return ID_PATTERN.test(id);
}

function titleFromFileName(fileName: string): string {
  return fileName.replace(/\.pdf$/i, "");
}

function isEnoent(err: unknown): boolean {
  return (err as NodeJS.ErrnoException).code === "ENOENT";
}

async function readMeta(id: string): Promise<BookMeta | null> {
  if (!isValidId(id)) {
    return null;
  }
  try {
    const raw = await readFile(join(bookDir(id), "meta.json"), "utf-8");
    return JSON.parse(raw) as BookMeta;
  } catch (err) {
    if (isEnoent(err)) {
      return null;
    }
    throw err;
  }
}

export async function createBook(fileName: string, bytes: Buffer): Promise<BookMeta> {
  const id = randomUUID();
  const dir = bookDir(id);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "book.pdf"), bytes);

  let chapters;
  try {
    const doc = await loadPdf(bytes);
    chapters = await extractChapters(doc);
  } catch (err) {
    await rm(dir, { recursive: true, force: true });
    const reason = err instanceof Error ? err.message : String(err);
    throw new PdfParseError(`failed to parse PDF: ${reason}`);
  }

  const meta: BookMeta = {
    id,
    title: titleFromFileName(fileName),
    fileName,
    chapters,
    addedAt: new Date().toISOString(),
  };
  await writeJsonAtomic(join(dir, "meta.json"), meta);
  return meta;
}

export async function listBooks(): Promise<BookListItem[]> {
  let entries;
  try {
    entries = await readdir(storageRoot(), { withFileTypes: true });
  } catch (err) {
    if (isEnoent(err)) {
      return [];
    }
    throw err;
  }

  const metas: BookMeta[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const meta = await readMeta(entry.name);
    if (meta) {
      metas.push(meta);
    }
  }

  metas.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  return metas.map((meta) => ({
    id: meta.id,
    title: meta.title,
    fileName: meta.fileName,
    chapterCount: meta.chapters.length,
    addedAt: meta.addedAt,
  }));
}

export async function getBook(id: string): Promise<BookMeta | null> {
  return readMeta(id);
}

export type ChapterTextResult =
  | { ok: true; title: string; blocks: ChapterBlock[] }
  | { ok: false; reason: "book-not-found" | "chapter-not-found" };

export async function getChapterText(id: string, idx: number): Promise<ChapterTextResult> {
  const meta = await readMeta(id);
  if (!meta) {
    return { ok: false, reason: "book-not-found" };
  }
  if (!Number.isInteger(idx) || idx < 0 || idx >= meta.chapters.length) {
    return { ok: false, reason: "chapter-not-found" };
  }
  const chapter = meta.chapters[idx]!;
  const bytes = await readFile(join(bookDir(id), "book.pdf"));
  const doc = await loadPdf(bytes);
  const blocks = await extractChapterBlocks(doc, chapter.startPage, chapter.endPage);
  return { ok: true, title: chapter.title, blocks };
}

export async function deleteBook(id: string): Promise<boolean> {
  if (!isValidId(id)) {
    return false;
  }
  const dir = bookDir(id);
  try {
    await stat(dir);
  } catch (err) {
    if (isEnoent(err)) {
      return false;
    }
    throw err;
  }
  await rm(dir, { recursive: true, force: true });
  return true;
}
