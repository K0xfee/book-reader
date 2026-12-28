import { useCallback, useEffect, useRef, useState } from "react";
import { getScale, setScale as persistScale } from "../../storage/font-size";
import { getPosition, setPosition } from "../../storage/reading-position";
import type { Book, ReadingPosition } from "../../types";
import { ChapterView } from "./ChapterView";
import { FontSizeControl } from "./FontSizeControl";
import styles from "./reader.module.css";

interface ReaderPageProps {
  bookId: string;
  chapterIdx: number;
  onBack: () => void;
  onChapterChange: (chapterIdx: number) => void;
}

// Temporary stub: IndexedDB source removed in T-010; reader is rewired to the
// API server in T-011. Returns null so the app builds and shows "Loading…".
async function getBook(): Promise<Book | null> {
  return null;
}

export function ReaderPage({
  bookId,
  chapterIdx,
  onBack,
  onChapterChange,
}: ReaderPageProps) {
  const [book, setBook] = useState<Book | null>(null);
  const [scale, setScale] = useState(getScale);
  const restoreRef = useRef<ReadingPosition | null>(null);
  const restoreBookRef = useRef<string | null>(null);
  const shownChapterRef = useRef<number | null>(null);
  const initialRef = useRef({ pageIdx: 0, scrollRatio: 0 });

  if (restoreBookRef.current !== bookId) {
    restoreBookRef.current = bookId;
    restoreRef.current = getPosition(bookId);
    shownChapterRef.current = null;
  }

  if (shownChapterRef.current !== chapterIdx) {
    shownChapterRef.current = chapterIdx;
    const saved = restoreRef.current;
    if (saved && saved.chapterIdx === chapterIdx) {
      initialRef.current = {
        pageIdx: saved.pageIdx,
        scrollRatio: saved.scrollRatio,
      };
      restoreRef.current = null;
    } else {
      initialRef.current = { pageIdx: 0, scrollRatio: 0 };
    }
  }

  const changeScale = (next: number) => {
    persistScale(next);
    setScale(getScale());
  };

  const handleProgress = useCallback(
    ({ pageIdx, scrollRatio }: { pageIdx: number; scrollRatio: number }) => {
      setPosition(bookId, {
        chapterIdx,
        pageIdx,
        scrollRatio,
        updatedAt: Date.now(),
      });
    },
    [bookId, chapterIdx],
  );

  useEffect(() => {
    let cancelled = false;
    void getBook().then((found) => {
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
  const initial = initialRef.current;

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
      <ChapterView
        book={book}
        chapterIdx={chapterIdx}
        scale={scale}
        initialPageIdx={initial.pageIdx}
        initialScrollRatio={initial.scrollRatio}
        onProgress={handleProgress}
      />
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
