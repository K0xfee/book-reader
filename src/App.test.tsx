import "fake-indexeddb/auto";
import { render, screen } from "@testing-library/react";
import { App } from "./App";

test("renders the import control", () => {
  render(<App />);
  expect(screen.getByText("Import PDF")).toBeDefined();
});
