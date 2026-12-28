import { useEffect, useLayoutEffect, useRef } from "react";
import type { ChapterBlock } from "../../api/books";
import styles from "./reader.module.css";

const PROGRESS_DEBOUNCE_MS = 400;

interface ChapterViewProps {
  title: string;
  blocks: ChapterBlock[];
  fontSize: number;
  initialScrollRatio?: number;
  onProgress?: (scrollRatio: number) => void;
}

const HEADING_TAGS: Record<number, "h2" | "h3" | "h4"> = {
  1: "h2",
  2: "h3",
  3: "h4",
};

export function ChapterView({
  title,
  blocks,
  fontSize,
  initialScrollRatio = 0,
  onProgress,
}: ChapterViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    const max = el.scrollHeight - el.clientHeight;
    el.scrollTop = max > 0 ? initialScrollRatio * max : 0;
  }, [blocks, initialScrollRatio]);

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
      <h1 className={styles.chapterHeading}>{title}</h1>
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          const Tag = HEADING_TAGS[block.level] ?? "h4";
          return (
            <Tag key={index} className={styles.heading}>
              {block.text}
            </Tag>
          );
        }
        if (block.type === "list") {
          return (
            <ul key={index} className={styles.list}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className={styles.listItem}>
                  {item.map((run, runIndex) =>
                    run.bold ? (
                      <strong key={runIndex}>{run.text}</strong>
                    ) : (
                      <span key={runIndex}>{run.text}</span>
                    ),
                  )}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index} className={styles.paragraph}>
            {block.runs.map((run, runIndex) =>
              run.bold ? (
                <strong key={runIndex}>{run.text}</strong>
              ) : (
                <span key={runIndex}>{run.text}</span>
              ),
            )}
          </p>
        );
      })}
    </div>
  );
}
