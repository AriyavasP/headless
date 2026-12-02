import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".",
  testMatch: /qa\.live-design\.spec\.ts/,
  use: { baseURL: "http://localhost:3100", browserName: "chromium", viewport: { width: 1280, height: 800 } },
});
