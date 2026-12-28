import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.ts";

const INDEX_HTML = "<!doctype html><title>books</title><div id=\"root\"></div>";

describe("createApp production serve", () => {
  let distDir: string;

  beforeEach(async () => {
    distDir = await mkdtemp(join(tmpdir(), "books-dist-"));
    await mkdir(join(distDir, "assets"), { recursive: true });
    await writeFile(join(distDir, "index.html"), INDEX_HTML, "utf-8");
    await writeFile(join(distDir, "assets", "app.js"), "export const x = 1;\n", "utf-8");
  });

  afterEach(async () => {
    await rm(distDir, { recursive: true, force: true });
  });

  it("serves the API health endpoint", async () => {
    const app = createApp({ serveStaticDist: true, distDir });
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("serves a real static asset from dist", async () => {
    const app = createApp({ serveStaticDist: true, distDir });
    const res = await app.request("/assets/app.js");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("export const x = 1;");
  });

  it("falls back to index.html for a deep SPA route", async () => {
    const app = createApp({ serveStaticDist: true, distDir });
    const res = await app.request("/book/abc/0");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(await res.text()).toContain("<div id=\"root\">");
  });

  it("serves index.html at the root", async () => {
    const app = createApp({ serveStaticDist: true, distDir });
    const res = await app.request("/");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
  });

  it("does not fall back to HTML for an unknown API path", async () => {
    const app = createApp({ serveStaticDist: true, distDir });
    const res = await app.request("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).not.toContain("text/html");
    expect(await res.json()).toEqual({ error: "not found" });
  });
});
