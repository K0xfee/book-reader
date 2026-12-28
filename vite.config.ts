/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3007,
    strictPort: true,
    allowedHosts: ["3007.luchao.vn"],
  },
  test: {
    globals: true,
    environment: "jsdom",
  },
});
