import fs from "node:fs";
import { defineConfig } from "@playwright/test";

// Load E2E_* credentials from the gitignored .env.test.local (never committed).
try {
  for (const line of fs.readFileSync(".env.test.local", "utf-8").split(/\r?\n/)) {
    const m = /^\s*(E2E_[A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && process.env[m[1]!] === undefined) {
      process.env[m[1]!] = m[2]!.replace(/^(['"])(.*)\1$/, "$2");
    }
  }
} catch {
  // file absent: credentials must come from the environment
}

// Non-secret random placeholder, only for the local test server.
const TEST_SESSION_SECRET =
  process.env.SESSION_SECRET ?? "e2e-test-only-secret-7f3a9c1d5b8e2a4f6c0d9e1b";

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const CHROME_PATH = process.env.PLAYWRIGHT_CHROME_PATH ?? "/usr/bin/google-chrome";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    acceptDownloads: true,
    storageState: "test-results/.auth/admin.json",
    launchOptions: {
      executablePath: CHROME_PATH,
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
      ],
    },
  },
  projects: [
    {
      name: "desktop-chrome",
      use: {
        browserName: "chromium",
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: "mobile-chrome",
      use: {
        browserName: "chromium",
        viewport: { width: 375, height: 812 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        // Requires `npm run build` first. Real Next server (login + proxy).
        command: "npx next start -H 127.0.0.1 -p 3000",
        url: `${BASE_URL}/login`,
        reuseExistingServer: false,
        timeout: 60_000,
        env: { SESSION_SECRET: TEST_SESSION_SECRET },
      },
});
