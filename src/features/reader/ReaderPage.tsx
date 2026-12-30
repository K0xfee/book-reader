import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { getBook, getChapterText } from "../../api/books";
import type { BookMeta, ChapterBlock } from "../../api/books";
import {
  getFontSize,
  setFontSize as persistFontSize,
} from "../../storage/font-size";
import { getPosition, setPosition } from "../../storage/reading-position";
import {
  getReadingTheme,
  setReadingTheme as persistReadingTheme,
} from "../../storage/reading-theme";
import type { ReadingTheme } from "../../storage/reading-theme";
import type { ReadingPosition } from "../../types";
import { ChapterView } from "./ChapterView";
import { ConfigMenu } from "./ConfigMenu";
import styles from "./reader.module.css";

interface ReaderPageProps {
  bookId: string;
  chapterIdx: number;
  onBack: () => void;
  onChapterChange: (chapterIdx: number) => void;
}

interface LoadedChapter {
  idx: number;
  title: string;
  blocks: ChapterBlock[];
}

type Incoming = LoadedChapter & { direction: "next" | "prev" };

export function ReaderPage({
  bookId,
  chapterIdx,
  onBack,
  onChapterChange,
}: ReaderPageProps) {
  const [book, setBook] = useState<BookMeta | null>(null);
  const [current, setCurrent] = useState<LoadedChapter | null>(null);
  const [incoming, setIncoming] = useState<Incoming | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fontSize, setFontSizeState] = useState(getFontSize);
  const [theme, setThemeState] = useState<ReadingTheme>(getReadingTheme);
  const [indexOpen, setIndexOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(48);
  const [footerHeight, setFooterHeight] = useState(0);

  const headerRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const loadedBookRef = useRef<string | null>(null);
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

  const changeTheme = (next: ReadingTheme): void => {
    persistReadingTheme(next);
    setThemeState(next);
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

  useLayoutEffect(() => {
    const header = headerRef.current;
    const footer = footerRef.current;
    if (!header) {
      return;
    }
    const update = (): void => {
      setHeaderHeight(header.offsetHeight);
      setFooterHeight(footer ? footer.offsetHeight : 0);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [book]);

  useEffect(() => {
    const previous = document.body.dataset.readerTheme;
    document.body.dataset.readerTheme = theme;
    return () => {
      if (previous === undefined) {
        delete document.body.dataset.readerTheme;
      } else {
        document.body.dataset.readerTheme = previous;
      }
    };
  }, [theme]);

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
    if (current && current.idx === chapterIdx && loadedBookRef.current === bookId) {
      return;
    }
    let cancelled = false;
    setError(null);
    setLoading(true);
    void getChapterText(bookId, chapterIdx)
      .then((res) => {
        if (cancelled) {
          return;
        }
        loadedBookRef.current = bookId;
        setLoading(false);
        const loaded: LoadedChapter = {
          idx: chapterIdx,
          title: res.title,
          blocks: res.blocks,
        };
        if (!current || current.idx === chapterIdx) {
          setCurrent(loaded);
          setIncoming(null);
          return;
        }
        setIncoming({
          ...loaded,
          direction: chapterIdx > current.idx ? "next" : "prev",
        });
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        setLoading(false);
        setError(
          err instanceof Error ? err.message : "Failed to load chapter",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapterIdx, current]);

  const commitIncoming = (): void => {
    if (!incoming) {
      return;
    }
    setCurrent({
      idx: incoming.idx,
      title: incoming.title,
      blocks: incoming.blocks,
    });
    setIncoming(null);
  };

  if (!book) {
    return <p>Loading…</p>;
  }

  const total = book.chapters.length;
  const chapter = book.chapters[chapterIdx];

  const goPrev = (): void => {
    if (chapterIdx > 0) {
      onChapterChange(chapterIdx - 1);
    }
  };
  const goNext = (): void => {
    if (chapterIdx < total - 1) {
      onChapterChange(chapterIdx + 1);
    }
  };

  return (
    <div
      className={styles.reader}
      data-theme={theme}
      style={{ paddingTop: headerHeight, paddingBottom: footerHeight }}
    >
      <header className={styles.header} ref={headerRef}>
        <button
          type="button"
          className={styles.headerButton}
          onClick={onBack}
        >
          ← Back
        </button>
        <button
          type="button"
          className={styles.headerButton}
          aria-label="Toggle chapter index"
          onClick={() => setIndexOpen((open) => !open)}
        >
          ☰
        </button>
        <span className={styles.title}>{book.title}</span>
        <button
          type="button"
          className={styles.headerButton}
          aria-label="Toggle reader settings"
          aria-expanded={configOpen}
          onClick={() => setConfigOpen((open) => !open)}
        >
          ⚙
        </button>
        <span className={styles.counter}>
          {chapterIdx + 1} / {total}
        </span>
      </header>

      {configOpen && (
        <ConfigMenu
          offsetTop={headerHeight}
          fontSize={fontSize}
          onFontSizeChange={changeFontSize}
          theme={theme}
          onThemeChange={changeTheme}
        />
      )}

      {indexOpen && (
        <nav className={styles.index} style={{ top: headerHeight }}>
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

      {error && <p className={styles.error}>{error}</p>}

      {current && (
        <ChapterView
          key={current.idx}
          title={current.title}
          blocks={current.blocks}
          fontSize={fontSize}
          initialScrollRatio={initialScrollRef.current}
          onProgress={handleProgress}
          onSwipeNext={goNext}
          onSwipePrev={goPrev}
        />
      )}

      {incoming && (
        <div
          className={styles.incomingLayer}
          style={{ top: headerHeight, bottom: footerHeight }}
        >
          <div
            className={`${styles.incomingSlide} ${
              incoming.direction === "next"
                ? styles.incomingNext
                : styles.incomingPrev
            }`}
            onAnimationEnd={commitIncoming}
          >
            <ChapterView
              freeze
              title={incoming.title}
              blocks={incoming.blocks}
              fontSize={fontSize}
            />
          </div>
        </div>
      )}

      {loading && (
        <div
          className={styles.spinnerOverlay}
          role="status"
          aria-label="Loading chapter"
        >
          <div className={styles.spinner} />
        </div>
      )}

      <footer className={styles.footer} ref={footerRef}>
        <button
          type="button"
          className={styles.navButton}
          disabled={chapterIdx <= 0}
          onClick={goPrev}
        >
          ← Prev
        </button>
        <span className={styles.chapterTitle}>{chapter?.title}</span>
        <button
          type="button"
          className={styles.navButton}
          disabled={chapterIdx >= total - 1}
          onClick={goNext}
        >
          Next →
        </button>
      </footer>
    </div>
  );
}
