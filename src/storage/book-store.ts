import type { BookMeta } from "../api/books";
import type { ChapterBlock } from "../types";

const DB_NAME = "books";
const DB_VERSION = 2;
const META_STORE = "meta";
const BLOB_STORE = "blob";
const CHAPTER_CACHE_STORE = "chapter_cache";
const CURRENT_CHAPTER_KEY = "current";

interface BlobRecord {
  id: string;
  bytes: ArrayBuffer;
}

interface ChapterCacheRecord {
  id: typeof CURRENT_CHAPTER_KEY;
  bookId: string;
  chapterIdx: number;
  title: string;
  blocks: ChapterBlock[];
}

export interface CachedChapter {
  title: string;
  blocks: ChapterBlock[];
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) {
    return dbPromise;
  }
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(CHAPTER_CACHE_STORE)) {
        db.createObjectStore(CHAPTER_CACHE_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(
        new Error(
          `failed to open IndexedDB "${DB_NAME}": ${req.error?.message ?? "unknown error"}`,
        ),
      );
  });
  return dbPromise;
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error("IndexedDB request failed"));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("transaction failed"));
    tx.onabort = () => reject(tx.error ?? new Error("transaction aborted"));
  });
}

export async function putBook(
  meta: BookMeta,
  bytes: ArrayBuffer,
): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([META_STORE, BLOB_STORE], "readwrite");
  tx.objectStore(META_STORE).put(meta);
  tx.objectStore(BLOB_STORE).put({ id: meta.id, bytes } satisfies BlobRecord);
  await txDone(tx);
}

export async function getMeta(id: string): Promise<BookMeta | null> {
  const db = await openDb();
  const tx = db.transaction(META_STORE, "readonly");
  const result = await request(tx.objectStore(META_STORE).get(id));
  return (result as BookMeta | undefined) ?? null;
}

export async function listMeta(): Promise<BookMeta[]> {
  const db = await openDb();
  const tx = db.transaction(META_STORE, "readonly");
  const metas = (await request(
    tx.objectStore(META_STORE).getAll(),
  )) as BookMeta[];
  metas.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  return metas;
}

export async function getBytes(id: string): Promise<ArrayBuffer | null> {
  const db = await openDb();
  const tx = db.transaction(BLOB_STORE, "readonly");
  const record = (await request(tx.objectStore(BLOB_STORE).get(id))) as
    | BlobRecord
    | undefined;
  return record ? record.bytes : null;
}

export async function deleteBook(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(
    [META_STORE, BLOB_STORE, CHAPTER_CACHE_STORE],
    "readwrite",
  );
  tx.objectStore(META_STORE).delete(id);
  tx.objectStore(BLOB_STORE).delete(id);
  tx.objectStore(CHAPTER_CACHE_STORE).delete(CURRENT_CHAPTER_KEY);
  await txDone(tx);
}

export async function getCachedChapter(
  bookId: string,
  chapterIdx: number,
): Promise<CachedChapter | null> {
  const db = await openDb();
  const tx = db.transaction(CHAPTER_CACHE_STORE, "readonly");
  const record = (await request(
    tx.objectStore(CHAPTER_CACHE_STORE).get(CURRENT_CHAPTER_KEY),
  )) as ChapterCacheRecord | undefined;
  if (!record || record.bookId !== bookId || record.chapterIdx !== chapterIdx) {
    return null;
  }
  return { title: record.title, blocks: record.blocks };
}

export async function putCachedChapter(
  bookId: string,
  chapterIdx: number,
  data: CachedChapter,
): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(CHAPTER_CACHE_STORE, "readwrite");
  tx.objectStore(CHAPTER_CACHE_STORE).put({
    id: CURRENT_CHAPTER_KEY,
    bookId,
    chapterIdx,
    title: data.title,
    blocks: data.blocks,
  } satisfies ChapterCacheRecord);
  await txDone(tx);
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
