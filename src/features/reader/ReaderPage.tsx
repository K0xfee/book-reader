import { useEffect, useState } from "react";
import { getBook } from "../../storage/books-db";
import { getScale, setScale as persistScale } from "../../storage/font-size";
import type { Book } from "../../types";
import { ChapterView } from "./ChapterView";
import { FontSizeControl } from "./FontSizeControl";
import styles from "./reader.module.css";

interface ReaderPageProps {
  bookId: string;
  chapterIdx: number;
  onBack: () => void;
  onChapterChange: (chapterIdx: number) => void;
}

export function ReaderPage({
  bookId,
  chapterIdx,
  onBack,
  onChapterChange,
}: ReaderPageProps) {
  const [book, setBook] = useState<Book | null>(null);
  const [scale, setScale] = useState(getScale);

  const changeScale = (next: number) => {
    persistScale(next);
    setScale(getScale());
  };

  useEffect(() => {
    let cancelled = false;
    void getBook(bookId).then((found) => {
      if (!cancelled) {
        setBook(found ?? null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  if (!book) {
    return <p>Loading…</p>;
  }

  const total = book.chapters.length;
  const chapter = book.chapters[chapterIdx];

  return (
    <div className={styles.reader}>
      <header className={styles.header}>
        <button type="button" onClick={onBack}>
          ← Back
        </button>
        <span className={styles.title}>{book.title}</span>
        <FontSizeControl scale={scale} onChange={changeScale} />
        <span className={styles.counter}>
          {chapterIdx + 1} / {total}
        </span>
      </header>
      <ChapterView book={book} chapterIdx={chapterIdx} scale={scale} />
      <footer className={styles.footer}>
        <button
          type="button"
          disabled={chapterIdx <= 0}
          onClick={() => onChapterChange(chapterIdx - 1)}
        >
          ← Prev
        </button>
        <span className={styles.chapterTitle}>{chapter?.title}</span>
        <button
          type="button"
          disabled={chapterIdx >= total - 1}
          onClick={() => onChapterChange(chapterIdx + 1)}
        >
          Next →
        </button>
      </footer>
    </div>
  );
}
