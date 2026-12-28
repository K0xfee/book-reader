import { readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { books } from "./routes/books.ts";

export interface CreateAppOptions {
  serveStaticDist?: boolean;
  distDir?: string;
}

export function createApp(options: CreateAppOptions = {}): Hono {
  const app = new Hono();

  app.get("/api/health", (c) => c.json({ ok: true }));
  app.route("/api/books", books);

  if (options.serveStaticDist && options.distDir) {
    registerStatic(app, options.distDir);
  }

  return app;
}

function registerStatic(app: Hono, distDir: string): void {
  const root = relative(process.cwd(), distDir) || ".";

  app.all("/api/*", (c) => c.json({ error: "not found" }, 404));
  app.use("*", serveStatic({ root }));
  app.get("*", async (c) => {
    const html = await readFile(join(distDir, "index.html"), "utf-8");
    return c.html(html);
  });
}
