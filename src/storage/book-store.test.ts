import { beforeEach, describe, expect, it } from "vitest";
import type { BookMeta } from "../api/books";
import {
  deleteBook,
  getBytes,
  getMeta,
  listMeta,
  putBook,
  requestPersistentStorage,
} from "./book-store";

function makeMeta(id: string, addedAt: string): BookMeta {
  return {
    id,
    title: `Book ${id}`,
    fileName: `${id}.pdf`,
    chapters: [{ title: "Ch 1", startPage: 1, endPage: 3 }],
    addedAt,
  };
}

function bytesFrom(values: number[]): ArrayBuffer {
  return new Uint8Array(values).buffer;
}

beforeEach(async () => {
  const metas = await listMeta();
  for (const meta of metas) {
    await deleteBook(meta.id);
  }
});

describe("book-store", () => {
  it("round-trips meta and bytes", async () => {
    const meta = makeMeta("a", "2026-01-01T00:00:00.000Z");
    const bytes = bytesFrom([1, 2, 3, 4]);
    await putBook(meta, bytes);

    expect(await getMeta("a")).toEqual(meta);
    expect(new Uint8Array((await getBytes("a"))!)).toEqual(
      new Uint8Array(bytes),
    );
  });

  it("lists meta sorted by addedAt desc", async () => {
    await putBook(makeMeta("old", "2026-01-01T00:00:00.000Z"), bytesFrom([0]));
    await putBook(makeMeta("new", "2026-03-01T00:00:00.000Z"), bytesFrom([1]));
    await putBook(makeMeta("mid", "2026-02-01T00:00:00.000Z"), bytesFrom([2]));

    const ids = (await listMeta()).map((m) => m.id);
    expect(ids).toEqual(["new", "mid", "old"]);
  });

  it("deletes both meta and blob", async () => {
    await putBook(makeMeta("x", "2026-01-01T00:00:00.000Z"), bytesFrom([9]));
    await deleteBook("x");

    expect(await getMeta("x")).toBeNull();
    expect(await getBytes("x")).toBeNull();
  });

  it("returns null for missing meta and bytes", async () => {
    expect(await getMeta("missing")).toBeNull();
    expect(await getBytes("missing")).toBeNull();
  });

  it("resolves persistent storage request safely when API is absent", async () => {
    expect(await requestPersistentStorage()).toBe(false);
  });
});
