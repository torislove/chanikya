import { defineConfig } from "@playwright/test";

export default defineConfig({
  timeout: 15000,
  testDir: "./tests",
  use: {
    baseURL: "http://127.0.0.1:5191",
    channel: "msedge",
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5191 --strictPort",
    url: "http://127.0.0.1:5191",
    reuseExistingServer: !process.env.CI,
  },
});
