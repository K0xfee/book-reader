import { useEffect, useState, type ChangeEvent } from "react";
import { loadPdf } from "./pdf/loader";
import { extractChapters } from "./pdf/outline";
import { addBook, listBooks } from "./storage/books-db";
import { getPosition } from "./storage/reading-position";
import { ReaderPage } from "./features/reader/ReaderPage";
import type { BookMeta } from "./types";

type View =
  | { name: "list" }
  | { name: "reader"; bookId: string; chapterIdx: number };

export function App() {
  const [books, setBooks] = useState<BookMeta[]>([]);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>({ name: "list" });

  useEffect(() => {
    void refresh();
  }, []);

  async function refresh(): Promise<void> {
    setBooks(await listBooks());
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    setBusy(true);
    try {
      const data = await file.arrayBuffer();
      const doc = await loadPdf(data);
      const chapters = await extractChapters(doc);
      await addBook({
        id: crypto.randomUUID(),
        title: file.name.replace(/\.pdf$/i, ""),
        fileName: file.name,
        data,
        chapters,
        addedAt: Date.now(),
      });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  function handleSelect(id: string): void {
    const chapterIdx = getPosition(id)?.chapterIdx ?? 0;
    setView({ name: "reader", bookId: id, chapterIdx });
  }

  if (view.name === "reader") {
    return (
      <ReaderPage
        bookId={view.bookId}
        chapterIdx={view.chapterIdx}
        onBack={() => setView({ name: "list" })}
        onChapterChange={(chapterIdx) =>
          setView({ name: "reader", bookId: view.bookId, chapterIdx })
        }
      />
    );
  }

  return (
    <main>
      <h1>Books</h1>
      <label>
        Import PDF
        <input
          type="file"
          accept="application/pdf"
          disabled={busy}
          onChange={(event) => void handleImport(event)}
        />
      </label>
      {busy && <p>Importing…</p>}
      <ul>
        {books.map((book) => (
          <li key={book.id}>
            <button type="button" onClick={() => handleSelect(book.id)}>
              {book.title} — {book.chapters.length} chapters
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
