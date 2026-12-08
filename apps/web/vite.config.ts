import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const API_TARGET = process.env.CHANIKYA_API_URL || "http://127.0.0.1:8000";

const PROXY_PATHS = [
  "/search",
  "/suggest",
  "/businesses",
  "/xray",
  "/omni",
  "/api",
  "/pulse",
  "/categories",
  "/submissions",
  "/showcase",
  "/jobs",
  "/blocking",
  "/export",
  "/embed",
  "/stream",
  "/health",
  "/system",
  "/brand",
  "/media",
  "/sabha",
  "/varta",
  "/admin",
];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(process.env.CHANIKYA_WEB_PORT || 5173),
    proxy: {
      ...Object.fromEntries(PROXY_PATHS.map((p) => [p, API_TARGET])),
      "/ws": { target: API_TARGET, ws: true },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
  },
});
