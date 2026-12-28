import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const serverDir = dirname(fileURLToPath(import.meta.url));
const defaultRoot = join(serverDir, "..", "storage", "books");

export function storageRoot(): string {
  return process.env.STORAGE_ROOT ?? defaultRoot;
}

export function bookDir(id: string): string {
  return join(storageRoot(), id);
}

export async function ensureStorage(): Promise<void> {
  await mkdir(storageRoot(), { recursive: true });
}

export async function writeJsonAtomic(path: string, obj: unknown): Promise<void> {
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(obj, null, 2), { encoding: "utf-8" });
  await rename(tmp, path);
}
