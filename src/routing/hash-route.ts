export type View =
  | { name: "list" }
  | { name: "reader"; bookId: string; chapterIdx: number };

export function parseHashToView(hash: string): View {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const parts = raw.split("/").filter((part) => part.length > 0);
  const [prefix, rawBookId, rawChapter] = parts;
  if (prefix === "book" && rawBookId && rawChapter !== undefined) {
    const bookId = decodeURIComponent(rawBookId);
    const chapterIdx = Number(rawChapter);
    if (bookId && Number.isInteger(chapterIdx) && chapterIdx >= 0) {
      return { name: "reader", bookId, chapterIdx };
    }
  }
  return { name: "list" };
}

export function viewToHash(view: View): string {
  if (view.name === "reader") {
    return `#/book/${encodeURIComponent(view.bookId)}/${view.chapterIdx}`;
  }
  return "#/";
}
