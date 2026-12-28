import { defineConfig } from "@playwright/test";

const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL },
  webServer: [
    {
      command: "cd backend && go run ./cmd/server",
      url: "http://localhost:8080/healthz",
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
    },
    {
      command: "npm run build && npm run start -- -p 3100",
      port: 3100,
      env: {
        BACKEND_URL: "http://localhost:8080",
        REA_ALLOW_MOCK_LOGIN: "1",
      },
      reuseExistingServer: !process.env.CI,
      timeout: 240000,
    },
  ],
  projects: [
    {
      name: "desktop",
      testIgnore: /\.mobile\.spec\.ts/,
      use: {
        browserName: "chromium",
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: "mobile",
      testMatch: /\.mobile\.spec\.ts/,
      use: {
        browserName: "chromium",
        viewport: { width: 360, height: 800 },
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
});
