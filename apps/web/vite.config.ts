import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const API_TARGET = process.env.CHANIKYA_API_URL || "http://127.0.0.1:8000";

const PROXY_PATHS = [
  "/search",
  "/businesses",
  "/xray",
  "/omni",
  "/buddhi",
  "/api",
  "/markets",
  "/news",
  "/pulse",
  "/categories",
  "/submissions",
  "/showcase",
  "/sources",
  "/gurukul",
  "/jobs",
  "/blocking",
  "/export",
  "/stream",
  "/health",
  "/system",
  "/brand",
  "/media",
  "/llms.txt",
];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(process.env.CHANIKYA_WEB_PORT || 5173),
    proxy: Object.fromEntries(PROXY_PATHS.map((p) => [p, API_TARGET])),
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
  },
});
