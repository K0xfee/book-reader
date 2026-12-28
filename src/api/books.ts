import type { PDFDocumentProxy } from "pdfjs-dist";
import { loadPdf } from "../pdf/loader";
import { extractChapters } from "../pdf/outline";
import { extractChapterBlocks } from "../pdf/text";
import {
  deleteBook as removeBook,
  getBytes,
  getCachedChapter,
  getMeta,
  listMeta,
  putBook,
  putCachedChapter,
  requestPersistentStorage,
} from "../storage/book-store";
import type { Chapter, ChapterBlock, TextRun } from "../types";

export type { Chapter, ChapterBlock, TextRun };

export interface BookMeta {
  id: string;
  title: string;
  fileName: string;
  chapters: Chapter[];
  addedAt: string;
}

export interface BookListItem {
  id: string;
  title: string;
  fileName: string;
  chapterCount: number;
  addedAt: string;
}

export interface ChapterText {
  title: string;
  blocks: ChapterBlock[];
}

export class ApiError extends Error {
  readonly status: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

let persistRequested = false;
let openDoc: { id: string; doc: PDFDocumentProxy } | null = null;

async function ensurePersistent(): Promise<void> {
  if (persistRequested) {
    return;
  }
  persistRequested = true;
  await requestPersistentStorage();
}

function closeOpenDoc(id?: string): void {
  if (openDoc && (id === undefined || openDoc.id === id)) {
    void openDoc.doc.loadingTask.destroy();
    openDoc = null;
  }
}

async function openBookDoc(id: string): Promise<PDFDocumentProxy> {
  if (openDoc && openDoc.id === id) {
    return openDoc.doc;
  }
  closeOpenDoc();
  const bytes = await getBytes(id);
  if (!bytes) {
    throw new ApiError("not found", 404);
  }
  const doc = await loadPdf(new Uint8Array(bytes));
  openDoc = { id, doc };
  return doc;
}

function titleFromFileName(fileName: string): string {
  return fileName.replace(/\.pdf$/i, "");
}

export async function listBooks(): Promise<BookListItem[]> {
  const metas = await listMeta();
  return metas.map((meta) => ({
    id: meta.id,
    title: meta.title,
    fileName: meta.fileName,
    chapterCount: meta.chapters.length,
    addedAt: meta.addedAt,
  }));
}

export async function getBook(id: string): Promise<BookMeta> {
  const meta = await getMeta(id);
  if (!meta) {
    throw new ApiError("not found", 404);
  }
  return meta;
}

export async function getChapterText(
  id: string,
  idx: number,
): Promise<ChapterText> {
  const meta = await getMeta(id);
  if (!meta) {
    throw new ApiError("not found", 404);
  }
  if (!Number.isInteger(idx) || idx < 0 || idx >= meta.chapters.length) {
    throw new ApiError("not found", 404);
  }
  const cached = await getCachedChapter(id, idx);
  if (cached) {
    return cached;
  }
  const chapter = meta.chapters[idx]!;
  const doc = await openBookDoc(id);
  const blocks = await extractChapterBlocks(
    doc,
    chapter.startPage,
    chapter.endPage,
  );
  const result: ChapterText = { title: chapter.title, blocks };
  await putCachedChapter(id, idx, result);
  return result;
}

export async function uploadBook(file: File): Promise<BookMeta> {
  await ensurePersistent();
  const buffer = await file.arrayBuffer();

  let chapters: Chapter[];
  try {
    const doc = await loadPdf(new Uint8Array(buffer));
    chapters = await extractChapters(doc);
    void doc.loadingTask.destroy();
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new ApiError(`failed to parse PDF: ${reason}`);
  }

  const meta: BookMeta = {
    id: crypto.randomUUID(),
    title: titleFromFileName(file.name),
    fileName: file.name,
    chapters,
    addedAt: new Date().toISOString(),
  };
  await putBook(meta, buffer);
  return meta;
}

export async function deleteBook(id: string): Promise<void> {
  closeOpenDoc(id);
  await removeBook(id);
}
