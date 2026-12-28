export interface Chapter {
  title: string;
  startPage: number;
  endPage: number;
  level?: number;
}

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

export interface TextRun {
  text: string;
  bold?: boolean;
}

export type ChapterBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; runs: TextRun[] }
  | { type: "list"; items: TextRun[][] };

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

const BASE = "/api/books";

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: unknown };
    if (body && typeof body.error === "string") {
      return body.error;
    }
  } catch {
    // fall through to status-based message
  }
  return `HTTP ${res.status}`;
}

async function send(url: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    throw new ApiError(err instanceof Error ? err.message : "network error");
  }
  if (!res.ok) {
    throw new ApiError(await errorMessage(res), res.status);
  }
  return res;
}

export async function listBooks(): Promise<BookListItem[]> {
  const res = await send(BASE);
  return (await res.json()) as BookListItem[];
}

export async function getBook(id: string): Promise<BookMeta> {
  const res = await send(`${BASE}/${encodeURIComponent(id)}`);
  return (await res.json()) as BookMeta;
}

export async function getChapterText(
  id: string,
  idx: number,
): Promise<ChapterText> {
  const res = await send(
    `${BASE}/${encodeURIComponent(id)}/chapters/${idx}`,
  );
  return (await res.json()) as ChapterText;
}

export async function uploadBook(file: File): Promise<BookMeta> {
  const form = new FormData();
  form.append("file", file);
  const res = await send(BASE, { method: "POST", body: form });
  return (await res.json()) as BookMeta;
}

export async function deleteBook(id: string): Promise<void> {
  await send(`${BASE}/${encodeURIComponent(id)}`, { method: "DELETE" });
}
