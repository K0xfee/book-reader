import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { ensureStorage } from "./storage.ts";

const serverDir = dirname(fileURLToPath(import.meta.url));
const distDir = join(serverDir, "..", "dist");
const production = process.env.NODE_ENV === "production";

const app = createApp({ serveStaticDist: production, distDir });

const port = Number(process.env.PORT ?? 3017);

process.on("unhandledRejection", (reason) => {
  console.error("unhandledRejection:", reason);
  process.exit(1);
});

async function main(): Promise<void> {
  await ensureStorage();
  if (production) {
    console.log(`serving static from ${distDir}`);
  }
  serve({ fetch: app.fetch, port }, (info) => {
    console.log(`backend listening on http://127.0.0.1:${info.port}`);
  });
}

main().catch((err: unknown) => {
  console.error("fatal:", err);
  process.exit(1);
});
