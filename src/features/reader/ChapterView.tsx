import { useEffect, useLayoutEffect, useRef } from "react";
import styles from "./reader.module.css";

const PROGRESS_DEBOUNCE_MS = 400;

interface ChapterViewProps {
  text: string;
  fontSize: number;
  initialScrollRatio?: number;
  onProgress?: (scrollRatio: number) => void;
}

function toParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function ChapterView({
  text,
  fontSize,
  initialScrollRatio = 0,
  onProgress,
}: ChapterViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  const paragraphs = toParagraphs(text);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    const max = el.scrollHeight - el.clientHeight;
    el.scrollTop = max > 0 ? initialScrollRatio * max : 0;
  }, [text, initialScrollRatio]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const report = (): void => {
      const max = el.scrollHeight - el.clientHeight;
      const ratio = max > 0 ? el.scrollTop / max : 0;
      onProgressRef.current?.(ratio);
    };
    const handleScroll = (): void => {
      clearTimeout(timer);
      timer = setTimeout(report, PROGRESS_DEBOUNCE_MS);
    };
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      el.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={styles.chapter}
      style={{ fontSize: `${fontSize}px` }}
    >
      {paragraphs.map((paragraph, index) => (
        <p key={index} className={styles.paragraph}>
          {paragraph}
        </p>
      ))}
    </div>
  );
}
