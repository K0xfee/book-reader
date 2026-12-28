import { useEffect, useState } from "react";
import { deleteBook, listBooks } from "../../storage/books-db";
import { clearPosition } from "../../storage/reading-position";
import type { BookMeta } from "../../types";
import { ImportButton } from "./ImportButton";
import styles from "./book-list.module.css";

interface BookListPageProps {
  onSelect: (bookId: string) => void;
}

function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString();
}

export function BookListPage({ onSelect }: BookListPageProps) {
  const [books, setBooks] = useState<BookMeta[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh(): Promise<void> {
    setBooks(await listBooks());
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleDelete(book: BookMeta): Promise<void> {
    const ok = window.confirm(
      `Xóa "${book.title}"? Vị trí đọc cũng sẽ bị xóa.`,
    );
    if (!ok) {
      return;
    }
    await deleteBook(book.id);
    clearPosition(book.id);
    await refresh();
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Sách của tôi</h1>
        <ImportButton
          disabled={busy}
          onBusyChange={setBusy}
          onImported={refresh}
          onError={setError}
        />
      </header>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {busy && <p className={styles.busy}>Đang import…</p>}
      {books.length === 0 && !busy ? (
        <p className={styles.empty}>Chưa có sách. Nhấn Import PDF để bắt đầu.</p>
      ) : (
        <ul className={styles.list}>
          {books.map((book) => (
            <li key={book.id} className={styles.item}>
              <button
                type="button"
                className={styles.select}
                onClick={() => onSelect(book.id)}
              >
                <span className={styles.bookTitle}>{book.title}</span>
                <span className={styles.meta}>
                  {book.chapters.length} chương · {formatDate(book.addedAt)}
                </span>
              </button>
              <button
                type="button"
                className={styles.delete}
                aria-label={`Xóa ${book.title}`}
                onClick={() => void handleDelete(book)}
              >
                Xóa
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
