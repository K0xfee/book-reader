import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const serverDir = dirname(fileURLToPath(import.meta.url));

export const STORAGE_ROOT = join(serverDir, "..", "storage", "books");

export function bookDir(id: string): string {
  return join(STORAGE_ROOT, id);
}

export async function ensureStorage(): Promise<void> {
  await mkdir(STORAGE_ROOT, { recursive: true });
}

export async function writeJsonAtomic(path: string, obj: unknown): Promise<void> {
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(obj, null, 2), { encoding: "utf-8" });
  await rename(tmp, path);
}
