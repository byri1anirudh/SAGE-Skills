import { defineConfig } from "@playwright/test";

const chrome = process.env.CHROME_PATH;

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "http://127.0.0.1:4317",
    headless: true,
    launchOptions: chrome
      ? { executablePath: chrome, args: ["--no-sandbox", "--disable-dev-shm-usage"] }
      : { args: ["--no-sandbox", "--disable-dev-shm-usage"] },
  },
  webServer: {
    command: "pnpm exec next dev --turbopack -p 4317 -H 127.0.0.1",
    url: "http://127.0.0.1:4317",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      DATABASE_URL: process.env.DATABASE_URL ?? "file:./dev.db",
      JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET ?? "ci-secret-at-least-32-characters-long",
    },
  },
});
