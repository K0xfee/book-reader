/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      workbox: {
        globPatterns: ["**/*.{js,mjs,css,html,ico,png,svg,woff,woff2,wasm}"],
        navigateFallback: "/index.html",
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
      manifest: {
        name: "books — PDF reader",
        short_name: "books",
        description: "Offline PDF reader: import, lưu trong máy và đọc sách PDF.",
        theme_color: "#16213e",
        background_color: "#16213e",
        display: "standalone",
        start_url: "/",
        orientation: "portrait",
        icons: [
          { src: "/pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "/pwa-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "/pwa-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
  server: {
    host: true,
    port: 3007,
    strictPort: true,
    allowedHosts: ["3007.luchao.vn"],
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["fake-indexeddb/auto"],
  },
});
