import { parseHashToView, viewToHash, type View } from "../routing/hash-route";

const COOKIE_NAME = "books.view";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  const entry = document.cookie
    .split("; ")
    .find((part) => part.startsWith(prefix));
  return entry ? decodeURIComponent(entry.slice(prefix.length)) : null;
}

export function getCurrentView(): View | null {
  const raw = readCookie(COOKIE_NAME);
  if (!raw) {
    return null;
  }
  return parseHashToView(raw);
}

export function setCurrentView(view: View): void {
  const value = encodeURIComponent(viewToHash(view));
  document.cookie = `${COOKIE_NAME}=${value}; path=/; SameSite=Lax; max-age=${MAX_AGE_SECONDS}`;
}

export function clearCurrentView(): void {
  document.cookie = `${COOKIE_NAME}=; path=/; SameSite=Lax; max-age=0`;
}
