import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Book, BookMeta } from "../types";

interface BooksDBSchema extends DBSchema {
  books: {
    key: string;
    value: Book;
  };
}

const DB_NAME = "books";
const DB_VERSION = 1;
const STORE = "books";

let dbPromise: Promise<IDBPDatabase<BooksDBSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<BooksDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<BooksDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore(STORE, { keyPath: "id" });
      },
    });
  }
  return dbPromise;
}

export async function addBook(book: Book): Promise<void> {
  const db = await getDb();
  await db.put(STORE, book);
}

export async function getBook(id: string): Promise<Book | undefined> {
  const db = await getDb();
  return db.get(STORE, id);
}

export async function listBooks(): Promise<BookMeta[]> {
  const db = await getDb();
  const books = await db.getAll(STORE);
  return books.map((book) => ({
    id: book.id,
    title: book.title,
    fileName: book.fileName,
    chapters: book.chapters,
    addedAt: book.addedAt,
  }));
}

export async function deleteBook(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE, id);
}
