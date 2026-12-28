import type { ReadingPosition } from "../types";

const COOKIE_NAME = "books.positions";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export const MAX_BOOKS = 20;
export const MAX_BYTES = 3500;

type PositionMap = Record<string, ReadingPosition>;

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function readMap(): PositionMap {
  const prefix = `${COOKIE_NAME}=`;
  const entry = document.cookie
    .split("; ")
    .find((part) => part.startsWith(prefix));
  if (!entry) {
    return {};
  }
  try {
    const parsed = JSON.parse(
      decodeURIComponent(entry.slice(prefix.length)),
    ) as unknown;
    if (parsed && typeof parsed === "object") {
      return parsed as PositionMap;
    }
  } catch {
    return {};
  }
  return {};
}

function writeMap(map: PositionMap): void {
  const value = encodeURIComponent(JSON.stringify(map));
  document.cookie = `${COOKIE_NAME}=${value}; path=/; SameSite=Lax; max-age=${MAX_AGE_SECONDS}`;
}

function evictToFit(map: PositionMap): PositionMap {
  const entries = Object.entries(map).sort(
    (a, b) => a[1].updatedAt - b[1].updatedAt,
  );
  while (entries.length > MAX_BOOKS) {
    entries.shift();
  }
  while (
    entries.length > 1 &&
    byteLength(JSON.stringify(Object.fromEntries(entries))) > MAX_BYTES
  ) {
    entries.shift();
  }
  return Object.fromEntries(entries);
}

export function getPosition(bookId: string): ReadingPosition | null {
  return readMap()[bookId] ?? null;
}

export function setPosition(bookId: string, pos: ReadingPosition): void {
  const map = readMap();
  map[bookId] = pos;
  writeMap(evictToFit(map));
}

export function clearPosition(bookId: string): void {
  const map = readMap();
  if (!(bookId in map)) {
    return;
  }
  delete map[bookId];
  writeMap(map);
}
