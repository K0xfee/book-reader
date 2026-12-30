import { useEffect, useLayoutEffect, useRef } from "react";
import type { TouchEvent } from "react";
import type { ChapterBlock } from "../../api/books";
import styles from "./reader.module.css";

const PROGRESS_DEBOUNCE_MS = 400;
const SWIPE_THRESHOLD_PX = 60;

interface ChapterViewProps {
  title: string;
  blocks: ChapterBlock[];
  fontSize: number;
  initialScrollRatio?: number;
  onProgress?: (scrollRatio: number) => void;
  onSwipeNext?: () => void;
  onSwipePrev?: () => void;
  freeze?: boolean;
}

const HEADING_TAGS: Record<number, "h2" | "h3" | "h4"> = {
  1: "h2",
  2: "h3",
  3: "h4",
};

function scrollMax(): number {
  return document.documentElement.scrollHeight - window.innerHeight;
}

export function ChapterView({
  title,
  blocks,
  fontSize,
  initialScrollRatio = 0,
  onProgress,
  onSwipeNext,
  onSwipePrev,
  freeze = false,
}: ChapterViewProps) {
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (event: TouchEvent): void => {
    const touch = event.touches.length === 1 ? event.touches[0] : undefined;
    if (!touch) {
      touchStartRef.current = null;
      return;
    }
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent): void => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch =
      event.changedTouches.length === 1 ? event.changedTouches[0] : undefined;
    if (!start || !touch) {
      return;
    }
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) <= Math.abs(dy)) {
      return;
    }
    if (dx < 0) {
      onSwipeNext?.();
    } else {
      onSwipePrev?.();
    }
  };

  useLayoutEffect(() => {
    if (freeze) {
      return;
    }
    const max = scrollMax();
    window.scrollTo(0, max > 0 ? initialScrollRatio * max : 0);
  }, [blocks, initialScrollRatio, freeze]);

  useEffect(() => {
    if (freeze) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const report = (): void => {
      const max = scrollMax();
      const ratio = max > 0 ? window.scrollY / max : 0;
      onProgressRef.current?.(ratio);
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
  }, [freeze]);

  return (
    <div
      className={styles.chapter}
      style={{ fontSize: `${fontSize}px` }}
      onTouchStart={freeze ? undefined : handleTouchStart}
      onTouchEnd={freeze ? undefined : handleTouchEnd}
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
