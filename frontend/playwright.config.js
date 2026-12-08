import { defineConfig } from "@playwright/test";
import { existsSync, mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
const dataDir = mkdtempSync(path.join(os.tmpdir(), "suits-browser-"));
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://localhost:3099",
    headless: true,
    screenshot: "only-on-failure",
    launchOptions: {
      executablePath:
        process.env.CHROME_PATH ||
        (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
      args: ["--no-sandbox"],
    },
  },
  webServer: {
    command: `"${process.execPath}" ../backend/tests/browser-server.js`,
    url: "http://localhost:3099/api/health",
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      PORT: "3099",
      APP_ORIGIN: "http://localhost:3099",
      SUITS_DATA_DIR: dataDir,
      SUITS_ADMIN_TOKEN: "browser-test-admin",
      NODE_ENV: "test",
    },
  },
});
