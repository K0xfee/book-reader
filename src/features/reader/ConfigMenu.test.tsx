import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ConfigMenu } from "./ConfigMenu";

afterEach(() => {
  cleanup();
});

describe("ConfigMenu", () => {
  it("renders the font control and the three theme options", () => {
    render(
      <ConfigMenu
        offsetTop={48}
        fontSize={18}
        onFontSizeChange={vi.fn()}
        theme="light"
        onThemeChange={vi.fn()}
      />,
    );

    expect(screen.getByText("18px")).toBeDefined();
    expect(screen.getByRole("button", { name: "Light" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Dark" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Yellow" })).toBeDefined();
  });

  it("marks the active theme with aria-pressed", () => {
    render(
      <ConfigMenu
        offsetTop={48}
        fontSize={18}
        onFontSizeChange={vi.fn()}
        theme="dark"
        onThemeChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Dark" }).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen.getByRole("button", { name: "Light" }).getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("calls onThemeChange when a theme is chosen", () => {
    const onThemeChange = vi.fn();
    render(
      <ConfigMenu
        offsetTop={48}
        fontSize={18}
        onFontSizeChange={vi.fn()}
        theme="light"
        onThemeChange={onThemeChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Yellow" }));
    expect(onThemeChange).toHaveBeenCalledWith("yellow");
  });

  it("calls onFontSizeChange when the increase button is tapped", () => {
    const onFontSizeChange = vi.fn();
    render(
      <ConfigMenu
        offsetTop={48}
        fontSize={18}
        onFontSizeChange={onFontSizeChange}
        theme="light"
        onThemeChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByLabelText("Increase font size"));
    expect(onFontSizeChange).toHaveBeenCalledWith(20);
  });
});
