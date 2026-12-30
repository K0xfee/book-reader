const STORAGE_KEY = "books.readingTheme";

export type ReadingTheme = "light" | "dark" | "yellow";

export const READING_THEMES: readonly ReadingTheme[] = ["light", "dark", "yellow"];
export const READING_THEME_DEFAULT: ReadingTheme = "light";

export function clampReadingTheme(value: string | null): ReadingTheme {
  return READING_THEMES.includes(value as ReadingTheme)
    ? (value as ReadingTheme)
    : READING_THEME_DEFAULT;
}

export function getReadingTheme(): ReadingTheme {
  return clampReadingTheme(localStorage.getItem(STORAGE_KEY));
}

export function setReadingTheme(theme: ReadingTheme): void {
  localStorage.setItem(STORAGE_KEY, clampReadingTheme(theme));
}
