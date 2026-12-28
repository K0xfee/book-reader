import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { loadPdf } from "../../pdf/loader";
import { renderPage } from "../../pdf/render";
import type { Book } from "../../types";
import styles from "./reader.module.css";

const ROOT_MARGIN = "500px";
const PROGRESS_DEBOUNCE_MS = 500;
const RESTORE_MAX_FRAMES = 60;

interface Progress {
  pageIdx: number;
  scrollRatio: number;
}

interface ChapterViewProps {
  book: Book;
  chapterIdx: number;
  scale: number;
  initialPageIdx?: number;
  initialScrollRatio?: number;
  onProgress?: (progress: Progress) => void;
}

export function ChapterView({
  book,
  chapterIdx,
  scale,
  initialPageIdx = 0,
  initialScrollRatio = 0,
  onProgress,
}: ChapterViewProps) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const canvasRefs = useRef(new Map<number, HTMLCanvasElement>());
  const renderedRef = useRef(new Set<number>());
  const restoreDoneRef = useRef(false);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  useEffect(() => {
    let cancelled = false;
    let loaded: PDFDocumentProxy | null = null;
    void loadPdf(book.data).then((proxy) => {
      if (cancelled) {
        void proxy.loadingTask.destroy();
        return;
      }
      loaded = proxy;
      setDoc(proxy);
    });
    return () => {
      cancelled = true;
      if (loaded) {
        void loaded.loadingTask.destroy();
      }
    };
  }, [book.data]);

  useEffect(() => {
    if (!doc) {
      return;
    }
    restoreDoneRef.current = false;
    if (initialScrollRatio <= 0 && initialPageIdx <= 0) {
      window.scrollTo(0, 0);
      restoreDoneRef.current = true;
      return;
    }
    let frame = 0;
    let attempts = 0;
    const step = (): void => {
      const before = document.documentElement.scrollHeight;
      window.scrollTo(0, initialScrollRatio * before);
      attempts += 1;
      // Pages render lazily as they enter the viewport, so scrollHeight grows
      // while we walk down; keep re-aiming until it stabilises.
      if (attempts < RESTORE_MAX_FRAMES && document.documentElement.scrollHeight !== before) {
        frame = requestAnimationFrame(step);
      } else {
        restoreDoneRef.current = true;
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [doc, book.id, chapterIdx, initialPageIdx, initialScrollRatio]);

  useEffect(() => {
    if (!doc) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const report = (): void => {
      if (!restoreDoneRef.current) {
        return;
      }
      const chapter = book.chapters[chapterIdx];
      if (!chapter) {
        return;
      }
      const scrollHeight = document.documentElement.scrollHeight;
      const scrollRatio = scrollHeight > 0 ? window.scrollY / scrollHeight : 0;
      let pageIdx = 0;
      let topMost = -Infinity;
      for (const [pageNumber, canvas] of canvasRefs.current) {
        const top = canvas.getBoundingClientRect().top;
        if (top <= 1 && top > topMost) {
          topMost = top;
          pageIdx = pageNumber - chapter.startPage;
        }
      }
      onProgressRef.current?.({ pageIdx, scrollRatio });
    };
    const handleScroll = (): void => {
      clearTimeout(timer);
      timer = setTimeout(report, PROGRESS_DEBOUNCE_MS);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [doc, book, chapterIdx]);

  useEffect(() => {
    if (!doc) {
      return;
    }
    renderedRef.current.clear();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }
          const canvas = entry.target as HTMLCanvasElement;
          observer.unobserve(canvas);
          const pageNumber = Number(canvas.dataset.page);
          if (renderedRef.current.has(pageNumber)) {
            continue;
          }
          renderedRef.current.add(pageNumber);
          void renderPage(doc, pageNumber, canvas, scale);
        }
      },
      { rootMargin: ROOT_MARGIN },
    );
    for (const canvas of canvasRefs.current.values()) {
      observer.observe(canvas);
    }
    return () => observer.disconnect();
  }, [doc, chapterIdx, scale]);

  const chapter = book.chapters[chapterIdx];
  if (!chapter) {
    return null;
  }

  const pageNumbers: number[] = [];
  for (let page = chapter.startPage; page <= chapter.endPage; page += 1) {
    pageNumbers.push(page);
  }

  const setCanvasRef =
    (pageNumber: number) => (canvas: HTMLCanvasElement | null) => {
      if (canvas) {
        canvas.dataset.page = String(pageNumber);
        canvasRefs.current.set(pageNumber, canvas);
      } else {
        canvasRefs.current.delete(pageNumber);
      }
    };

  return (
    <div className={styles.chapter}>
      {pageNumbers.map((pageNumber) => (
        <div key={pageNumber} className={styles.pageWrapper}>
          <canvas ref={setCanvasRef(pageNumber)} className={styles.pageCanvas} />
        </div>
      ))}
    </div>
  );
}
