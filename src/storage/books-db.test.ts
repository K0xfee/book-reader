import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { addBook, deleteBook, getBook, listBooks } from "./books-db";
import type { Book } from "../types";

function makeBook(id: string): Book {
  return {
    id,
    title: `Title ${id}`,
    fileName: `${id}.pdf`,
    data: new Uint8Array([1, 2, 3]).buffer,
    chapters: [{ title: "Full book", startPage: 1, endPage: 10 }],
    addedAt: 1000,
  };
}

describe("books-db", () => {
  beforeEach(async () => {
    for (const meta of await listBooks()) {
      await deleteBook(meta.id);
    }
  });

  it("stores and retrieves a book with its data", async () => {
    await addBook(makeBook("a"));
    const book = await getBook("a");
    expect(book?.title).toBe("Title a");
    expect(book?.data.byteLength).toBe(3);
  });

  it("lists only metadata without the binary data field", async () => {
    await addBook(makeBook("a"));
    await addBook(makeBook("b"));

    const metas = await listBooks();

    expect(metas).toHaveLength(2);
    for (const meta of metas) {
      expect("data" in meta).toBe(false);
    }
  });

  it("deletes a book", async () => {
    await addBook(makeBook("a"));
    await deleteBook("a");
    expect(await getBook("a")).toBeUndefined();
  });
});
