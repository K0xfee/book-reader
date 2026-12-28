import { useEffect, useState } from "react";
import { deleteBook, listBooks, type BookListItem } from "../../api/books";
import { clearPosition } from "../../storage/reading-position";
import { ImportButton } from "./ImportButton";
import { IntroGuide } from "./IntroGuide";
import styles from "./book-list.module.css";

interface BookListPageProps {
  onSelect: (bookId: string) => void;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString();
}

export function BookListPage({ onSelect }: BookListPageProps) {
  const [books, setBooks] = useState<BookListItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function refresh(): Promise<void> {
    setLoading(true);
    try {
      setBooks(await listBooks());
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không tải được danh sách sách.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleDelete(book: BookListItem): Promise<void> {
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
      {loading && !busy && <p className={styles.busy}>Đang tải…</p>}
      {books.length === 0 && !busy && !loading ? (
        <>
          <p className={styles.empty}>
            Chưa có sách. Nhấn Import PDF để bắt đầu.
          </p>
          <IntroGuide collapsible={false} />
        </>
      ) : (
        <>
          {!loading && <IntroGuide collapsible />}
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
                  {book.chapterCount} chương · {formatDate(book.addedAt)}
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
        </>
      )}
    </main>
  );
}
