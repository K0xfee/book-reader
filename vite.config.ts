/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3007,
    strictPort: true,
    allowedHosts: ["3007.luchao.vn"],
    proxy: {
      "/api": { target: "http://127.0.0.1:3017", changeOrigin: true },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["fake-indexeddb/auto"],
  },
});
