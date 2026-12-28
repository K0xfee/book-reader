import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { ChapterView } from "./ChapterView";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("ChapterView", () => {
  it("renders one paragraph per double-newline block", () => {
    const { container } = render(
      <ChapterView text={"First block.\n\nSecond block.\n\nThird."} fontSize={18} />,
    );
    const paragraphs = container.querySelectorAll("p");
    expect(paragraphs).toHaveLength(3);
    expect(paragraphs[0]?.textContent).toBe("First block.");
    expect(paragraphs[2]?.textContent).toBe("Third.");
  });

  it("ignores empty blocks from extra blank lines", () => {
    const { container } = render(
      <ChapterView text={"A.\n\n\n\nB."} fontSize={18} />,
    );
    expect(container.querySelectorAll("p")).toHaveLength(2);
  });

  it("applies the font size to the scroll container", () => {
    const { container } = render(
      <ChapterView text="Body." fontSize={22} />,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.style.fontSize).toBe("22px");
  });

  it("emits a debounced scroll ratio via onProgress", () => {
    vi.useFakeTimers();
    const onProgress = vi.fn();
    const { container } = render(
      <ChapterView text="Body." fontSize={18} onProgress={onProgress} />,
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
