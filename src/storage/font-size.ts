const STORAGE_KEY = "books.scale";

export const SCALE_MIN = 0.75;
export const SCALE_MAX = 3.0;
export const SCALE_STEP = 0.25;
export const SCALE_DEFAULT = 1.5;

export function clampScale(scale: number): number {
  if (Number.isNaN(scale)) {
    return SCALE_DEFAULT;
  }
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, scale));
}

export function getScale(): number {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return SCALE_DEFAULT;
  }
  return clampScale(Number(raw));
}

export function setScale(scale: number): void {
  localStorage.setItem(STORAGE_KEY, String(clampScale(scale)));
}
