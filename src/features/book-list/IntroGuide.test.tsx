import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IntroGuide } from "./IntroGuide";

afterEach(() => {
  cleanup();
});

describe("IntroGuide", () => {
  it("shows the full guide when not collapsible", () => {
    render(<IntroGuide collapsible={false} />);
    expect(
      screen.getByText("Welcome to your offline PDF reader"),
    ).toBeDefined();
    expect(screen.getByText(/stored\s+locally on this device/)).toBeDefined();
    expect(screen.getByText(/Tap Import PDF to add/)).toBeDefined();
  });

  it("hides the body behind a toggle when collapsible", () => {
    render(<IntroGuide collapsible />);
    const toggle = screen.getByRole("button", { name: "How to use" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText(/Tap Import PDF to add/)).toBeNull();

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(/Tap Import PDF to add/)).toBeDefined();
  });
});
