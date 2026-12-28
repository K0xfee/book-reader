import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { ChapterBlock } from "../../api/books";
import { ChapterView } from "./ChapterView";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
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

  it("applies the font size to the scroll container", () => {
    const { container } = render(
      <ChapterView title="T" blocks={[paragraph("Body.")]} fontSize={22} />,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.style.fontSize).toBe("22px");
  });

  it("emits a debounced scroll ratio via onProgress", () => {
    vi.useFakeTimers();
    const onProgress = vi.fn();
    const { container } = render(
      <ChapterView
        title="T"
        blocks={[paragraph("Body.")]}
        fontSize={18}
        onProgress={onProgress}
      />,
    );
    const root = container.firstElementChild as HTMLElement;
    Object.defineProperty(root, "scrollHeight", { value: 1000, configurable: true });
    Object.defineProperty(root, "clientHeight", { value: 200, configurable: true });
    root.scrollTop = 400;

    fireEvent.scroll(root);
    expect(onProgress).not.toHaveBeenCalled();
    vi.advanceTimersByTime(400);
    expect(onProgress).toHaveBeenCalledWith(0.5);
  });
});
