import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { ChapterBlock } from "../../api/books";
import { ChapterView } from "./ChapterView";

function setScrollMetrics(scrollHeight: number, innerHeight: number): void {
  Object.defineProperty(document.documentElement, "scrollHeight", {
    value: scrollHeight,
    configurable: true,
  });
  Object.defineProperty(window, "innerHeight", {
    value: innerHeight,
    configurable: true,
  });
}

function setScrollY(value: number): void {
  Object.defineProperty(window, "scrollY", { value, configurable: true });
}

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const paragraph = (text: string): ChapterBlock => ({
  type: "paragraph",
  runs: [{ text }],
});

describe("ChapterView", () => {
  it("renders the chapter title as an h1", () => {
    const { container } = render(
      <ChapterView title="Intro" blocks={[paragraph("Body.")]} fontSize={18} />,
    );
    const h1 = container.querySelector("h1");
    expect(h1?.textContent).toBe("Intro");
  });

  it("renders a paragraph block per paragraph", () => {
    const { container } = render(
      <ChapterView
        title="T"
        blocks={[paragraph("First block."), paragraph("Second block.")]}
        fontSize={18}
      />,
    );
    const paragraphs = container.querySelectorAll("p");
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0]?.textContent).toBe("First block.");
  });

  it("renders a heading block as a heading tag by level", () => {
    const { container } = render(
      <ChapterView
        title="T"
        blocks={[
          { type: "heading", level: 1, text: "Big" },
          { type: "heading", level: 2, text: "Smaller" },
        ]}
        fontSize={18}
      />,
    );
    expect(container.querySelector("h2")?.textContent).toBe("Big");
    expect(container.querySelector("h3")?.textContent).toBe("Smaller");
  });

  it("renders bold runs as <strong>", () => {
    const { container } = render(
      <ChapterView
        title="T"
        blocks={[
          {
            type: "paragraph",
            runs: [{ text: "plain " }, { text: "bold", bold: true }],
          },
        ]}
        fontSize={18}
      />,
    );
    const strong = container.querySelector("strong");
    expect(strong?.textContent).toBe("bold");
    expect(container.querySelector("p")?.textContent).toBe("plain bold");
  });

  it("renders a list block as <ul>/<li> with bold runs", () => {
    const { container } = render(
      <ChapterView
        title="T"
        blocks={[
          {
            type: "list",
            items: [[{ text: "plain " }, { text: "key", bold: true }], [{ text: "second" }]],
          },
        ]}
        fontSize={18}
      />,
    );
    expect(container.querySelector("ul")).not.toBeNull();
    const items = container.querySelectorAll("li");
    expect(items).toHaveLength(2);
    expect(items[0]?.querySelector("strong")?.textContent).toBe("key");
    expect(items[0]?.textContent).toBe("plain key");
  });

  it("applies the font size to the chapter container", () => {
    const { container } = render(
      <ChapterView title="T" blocks={[paragraph("Body.")]} fontSize={22} />,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.style.fontSize).toBe("22px");
  });

  it("emits a debounced window scroll ratio via onProgress", () => {
    vi.useFakeTimers();
    const onProgress = vi.fn();
    render(
      <ChapterView
        title="T"
        blocks={[paragraph("Body.")]}
        fontSize={18}
        onProgress={onProgress}
      />,
    );
    setScrollMetrics(1000, 200);
    setScrollY(400);

    fireEvent.scroll(window);
    expect(onProgress).not.toHaveBeenCalled();
    vi.advanceTimersByTime(400);
    expect(onProgress).toHaveBeenCalledWith(0.5);
  });

  it("restores the initial scroll ratio via window.scrollTo", () => {
    setScrollMetrics(1000, 200);
    render(
      <ChapterView
        title="T"
        blocks={[paragraph("Body.")]}
        fontSize={18}
        initialScrollRatio={0.25}
      />,
    );
    expect(window.scrollTo).toHaveBeenCalledWith(0, 200);
  });

  function renderWithSwipe(): {
    root: HTMLElement;
    onSwipeNext: ReturnType<typeof vi.fn>;
    onSwipePrev: ReturnType<typeof vi.fn>;
  } {
    const onSwipeNext = vi.fn();
    const onSwipePrev = vi.fn();
    const { container } = render(
      <ChapterView
        title="T"
        blocks={[paragraph("Body.")]}
        fontSize={18}
        onSwipeNext={onSwipeNext}
        onSwipePrev={onSwipePrev}
      />,
    );
    return {
      root: container.firstElementChild as HTMLElement,
      onSwipeNext,
      onSwipePrev,
    };
  }

  function swipe(
    root: HTMLElement,
    from: { x: number; y: number },
    to: { x: number; y: number },
  ): void {
    fireEvent.touchStart(root, {
      touches: [{ clientX: from.x, clientY: from.y }],
    });
    fireEvent.touchEnd(root, {
      changedTouches: [{ clientX: to.x, clientY: to.y }],
    });
  }

  it("calls onSwipeNext on a leftward horizontal swipe", () => {
    const { root, onSwipeNext, onSwipePrev } = renderWithSwipe();
    swipe(root, { x: 200, y: 100 }, { x: 100, y: 110 });
    expect(onSwipeNext).toHaveBeenCalledTimes(1);
    expect(onSwipePrev).not.toHaveBeenCalled();
  });

  it("calls onSwipePrev on a rightward horizontal swipe", () => {
    const { root, onSwipeNext, onSwipePrev } = renderWithSwipe();
    swipe(root, { x: 100, y: 100 }, { x: 200, y: 110 });
    expect(onSwipePrev).toHaveBeenCalledTimes(1);
    expect(onSwipeNext).not.toHaveBeenCalled();
  });

  it("ignores a swipe below the horizontal threshold", () => {
    const { root, onSwipeNext, onSwipePrev } = renderWithSwipe();
    swipe(root, { x: 100, y: 100 }, { x: 140, y: 100 });
    expect(onSwipeNext).not.toHaveBeenCalled();
    expect(onSwipePrev).not.toHaveBeenCalled();
  });

  it("ignores a mostly-vertical swipe (scroll gesture)", () => {
    const { root, onSwipeNext, onSwipePrev } = renderWithSwipe();
    swipe(root, { x: 100, y: 100 }, { x: 180, y: 300 });
    expect(onSwipeNext).not.toHaveBeenCalled();
    expect(onSwipePrev).not.toHaveBeenCalled();
  });

  it("ignores multi-touch gestures", () => {
    const { root, onSwipeNext, onSwipePrev } = renderWithSwipe();
    fireEvent.touchStart(root, {
      touches: [
        { clientX: 200, clientY: 100 },
        { clientX: 220, clientY: 120 },
      ],
    });
    fireEvent.touchEnd(root, {
      changedTouches: [{ clientX: 100, clientY: 100 }],
    });
    expect(onSwipeNext).not.toHaveBeenCalled();
    expect(onSwipePrev).not.toHaveBeenCalled();
  });
});
