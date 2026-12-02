// Synthetic-data screenshots for reports (AGI-BATCH-001). Same disposable environment as the browser suite, with the
// opt-in synthetic dataset. Run: AGI_SEED_SYNTHETIC=1 pnpm exec playwright test -c playwright.screens.config.ts
import { defineConfig, devices } from "@playwright/test";
import { E2E_PORT } from "./playwright.config";

export default defineConfig({
  testDir: "e2e-screens",
  workers: 1,
  retries: 0,
  timeout: 120_000,
  reporter: [["list"]],
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: { baseURL: `http://127.0.0.1:${E2E_PORT}`, trace: "off", screenshot: "off", video: "off", storageState: "e2e/.auth/chromium.json" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
