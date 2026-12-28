import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { books } from "./routes/books.ts";
import { ensureStorage } from "./storage.ts";

const app = new Hono();

app.get("/api/health", (c) => c.json({ ok: true }));
app.route("/api/books", books);

const port = Number(process.env.PORT ?? 3017);

process.on("unhandledRejection", (reason) => {
  console.error("unhandledRejection:", reason);
  process.exit(1);
});

async function main(): Promise<void> {
  await ensureStorage();
  serve({ fetch: app.fetch, port }, (info) => {
    console.log(`backend listening on http://127.0.0.1:${info.port}`);
  });
}

main().catch((err: unknown) => {
  console.error("fatal:", err);
  process.exit(1);
});
