import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { loadPdf } from "../../pdf/loader";
import { renderPage } from "../../pdf/render";
import type { Book } from "../../types";
import styles from "./reader.module.css";

const ROOT_MARGIN = "500px";

interface ChapterViewProps {
  book: Book;
  chapterIdx: number;
  scale: number;
}

export function ChapterView({ book, chapterIdx, scale }: ChapterViewProps) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const canvasRefs = useRef(new Map<number, HTMLCanvasElement>());
  const renderedRef = useRef(new Set<number>());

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
    window.scrollTo(0, 0);
  }, [book.id, chapterIdx]);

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
