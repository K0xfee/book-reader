import { Hono } from "hono";
import {
  createBook,
  deleteBook,
  getBook,
  getChapterText,
  listBooks,
} from "../books.ts";
import { PdfParseError } from "../errors.ts";

const MAX_BYTES = 100 * 1024 * 1024;

export const books = new Hono();

books.post("/", async (c) => {
  const body = await c.req.parseBody();
  const file = body["file"];
  if (!(file instanceof File)) {
    return c.json({ error: "missing 'file' field" }, 400);
  }
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return c.json({ error: "only .pdf files are accepted" }, 400);
  }
  if (file.type && file.type !== "application/pdf") {
    return c.json({ error: "content-type must be application/pdf" }, 400);
  }
  if (file.size > MAX_BYTES) {
    return c.json({ error: "file exceeds the 100MB limit" }, 400);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  try {
    const meta = await createBook(file.name, bytes);
    return c.json(meta, 201);
  } catch (err) {
    if (err instanceof PdfParseError) {
      return c.json({ error: err.message }, 400);
    }
    throw err;
  }
});

books.get("/", async (c) => c.json(await listBooks()));

books.get("/:id", async (c) => {
  const meta = await getBook(c.req.param("id"));
  if (!meta) {
    return c.json({ error: "not found" }, 404);
  }
  return c.json(meta);
});

books.get("/:id/chapters/:idx", async (c) => {
  const idx = Number(c.req.param("idx"));
  if (!Number.isInteger(idx) || idx < 0) {
    return c.json({ error: "invalid chapter index" }, 400);
  }
  const result = await getChapterText(c.req.param("id"), idx);
  if (!result.ok) {
    return c.json({ error: "not found" }, 404);
  }
  return c.json({ title: result.title, blocks: result.blocks });
});

books.delete("/:id", async (c) => {
  const removed = await deleteBook(c.req.param("id"));
  if (!removed) {
    return c.json({ error: "not found" }, 404);
  }
  return c.body(null, 204);
});
