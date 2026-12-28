const STORAGE_KEY = "books.fontSize";

export const FONT_SIZE_MIN = 14;
export const FONT_SIZE_MAX = 28;
export const FONT_SIZE_STEP = 2;
export const FONT_SIZE_DEFAULT = 18;

export function clampFontSize(size: number): number {
  if (Number.isNaN(size)) {
    return FONT_SIZE_DEFAULT;
  }
  return Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(size)));
}

export function getFontSize(): number {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return FONT_SIZE_DEFAULT;
  }
  return clampFontSize(Number(raw));
}

export function setFontSize(size: number): void {
  localStorage.setItem(STORAGE_KEY, String(clampFontSize(size)));
}
