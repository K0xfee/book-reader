import { render, screen } from "@testing-library/react";
import { App } from "./App";

test("renders Hello placeholder", () => {
  render(<App />);
  expect(screen.getByText("Hello")).toBeDefined();
});
