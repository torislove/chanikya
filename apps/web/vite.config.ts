import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/search": "http://127.0.0.1:8000",
      "/businesses": "http://127.0.0.1:8000",
      "/xray": "http://127.0.0.1:8000",
      "/api": "http://127.0.0.1:8000",
      "/markets": "http://127.0.0.1:8000",
      "/news": "http://127.0.0.1:8000",
      "/pulse": "http://127.0.0.1:8000",
      "/categories": "http://127.0.0.1:8000",
      "/submissions": "http://127.0.0.1:8000",
      "/showcase": "http://127.0.0.1:8000",
      "/sources": "http://127.0.0.1:8000",
      "/gurukul": "http://127.0.0.1:8000",
      "/jobs": "http://127.0.0.1:8000",
      "/blocking": "http://127.0.0.1:8000",
      "/export": "http://127.0.0.1:8000",
      "/stream": "http://127.0.0.1:8000",
      "/health": "http://127.0.0.1:8000",
      "/system": "http://127.0.0.1:8000",
      "/brand": "http://127.0.0.1:8000",
      "/media": "http://127.0.0.1:8000",
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
  },
});
