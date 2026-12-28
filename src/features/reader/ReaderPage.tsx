import { useCallback, useEffect, useRef, useState } from "react";
import { getBook, getChapterText } from "../../api/books";
import type { BookMeta, ChapterBlock } from "../../api/books";
import {
  getFontSize,
  setFontSize as persistFontSize,
} from "../../storage/font-size";
import { getPosition, setPosition } from "../../storage/reading-position";
import type { ReadingPosition } from "../../types";
import { ChapterView } from "./ChapterView";
import { FontSizeControl } from "./FontSizeControl";
import styles from "./reader.module.css";

interface ReaderPageProps {
  bookId: string;
  chapterIdx: number;
  onBack: () => void;
  onChapterChange: (chapterIdx: number) => void;
}

type ChapterState =
  | { status: "loading" }
  | { status: "ready"; title: string; blocks: ChapterBlock[] }
  | { status: "error"; message: string };

export function ReaderPage({
  bookId,
  chapterIdx,
  onBack,
  onChapterChange,
}: ReaderPageProps) {
  const [book, setBook] = useState<BookMeta | null>(null);
  const [chapterState, setChapterState] = useState<ChapterState>({
    status: "loading",
  });
  const [fontSize, setFontSizeState] = useState(getFontSize);
  const [indexOpen, setIndexOpen] = useState(false);

  const restoreRef = useRef<ReadingPosition | null>(null);
  const restoreBookRef = useRef<string | null>(null);
  const shownChapterRef = useRef<number | null>(null);
  const initialScrollRef = useRef(0);

  if (restoreBookRef.current !== bookId) {
    restoreBookRef.current = bookId;
    restoreRef.current = getPosition(bookId);
    shownChapterRef.current = null;
  }

  if (shownChapterRef.current !== chapterIdx) {
    shownChapterRef.current = chapterIdx;
    const saved = restoreRef.current;
    if (saved && saved.chapterIdx === chapterIdx) {
      initialScrollRef.current = saved.scrollRatio;
      restoreRef.current = null;
    } else {
      initialScrollRef.current = 0;
    }
  }

  const changeFontSize = (next: number): void => {
    persistFontSize(next);
    setFontSizeState(getFontSize());
  };

  const handleProgress = useCallback(
    (scrollRatio: number) => {
      setPosition(bookId, { chapterIdx, scrollRatio, updatedAt: Date.now() });
    },
    [bookId, chapterIdx],
  );

  const selectChapter = (idx: number): void => {
    setIndexOpen(false);
    if (idx !== chapterIdx) {
      onChapterChange(idx);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void getBook(bookId)
      .then((meta) => {
        if (!cancelled) {
          setBook(meta);
        }
      })
      .catch(() => {
        if (!cancelled) {
          onBack();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, onBack]);

  useEffect(() => {
    let cancelled = false;
    setChapterState({ status: "loading" });
    void getChapterText(bookId, chapterIdx)
      .then((res) => {
        if (!cancelled) {
          setChapterState({
            status: "ready",
            title: res.title,
            blocks: res.blocks,
          });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setChapterState({
            status: "error",
            message:
              err instanceof Error ? err.message : "Failed to load chapter",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapterIdx]);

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
        <button
          type="button"
          className={styles.menuButton}
          aria-label="Toggle chapter index"
          onClick={() => setIndexOpen((open) => !open)}
        >
          ☰
        </button>
        <span className={styles.title}>{book.title}</span>
        <FontSizeControl fontSize={fontSize} onChange={changeFontSize} />
        <span className={styles.counter}>
          {chapterIdx + 1} / {total}
        </span>
      </header>

      {indexOpen && (
        <nav className={styles.index}>
          <ul className={styles.indexList}>
            {book.chapters.map((ch, idx) => (
              <li key={idx}>
                <button
                  type="button"
                  className={
                    idx === chapterIdx
                      ? `${styles.indexItem} ${styles.indexItemActive}`
                      : styles.indexItem
                  }
                  style={{
                    paddingLeft: `${1 + (ch.level ?? 0) * 1.25}rem`,
                  }}
                  onClick={() => selectChapter(idx)}
                >
                  <span className={styles.indexNumber}>{idx + 1}</span>
                  <span className={styles.indexTitle}>{ch.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {chapterState.status === "loading" && (
        <p className={styles.notice}>Loading chapter…</p>
      )}
      {chapterState.status === "error" && (
        <p className={styles.error}>{chapterState.message}</p>
      )}
      {chapterState.status === "ready" && (
        <ChapterView
          title={chapterState.title}
          blocks={chapterState.blocks}
          fontSize={fontSize}
          initialScrollRatio={initialScrollRef.current}
          onProgress={handleProgress}
        />
      )}

      <footer className={styles.footer}>
        <button
          type="button"
          className={styles.navButton}
          disabled={chapterIdx <= 0}
          onClick={() => onChapterChange(chapterIdx - 1)}
        >
          ← Prev
        </button>
        <span className={styles.chapterTitle}>{chapter?.title}</span>
        <button
          type="button"
          className={styles.navButton}
          disabled={chapterIdx >= total - 1}
          onClick={() => onChapterChange(chapterIdx + 1)}
        >
          Next →
        </button>
      </footer>
    </div>
  );
}
