// Browser tests against the LOCAL production build + LOCAL Supabase with synthetic founders (see e2e/global-setup.ts).
// No traces, screenshots or videos are recorded by default: CI logs of this public repository are world-readable.
import { defineConfig, devices } from "@playwright/test";

export const E2E_PORT = 3201;
const baseURL = `http://127.0.0.1:${E2E_PORT}`;
const chromiumFounder = "e2e/.auth/chromium.json";
const firefoxFounder = "e2e/.auth/firefox.json";

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 2,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"]],
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: { baseURL, trace: "off", screenshot: "off", video: "off" },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, storageState: chromiumFounder } },
    { name: "chromium-tablet", use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 }, storageState: chromiumFounder } },
    { name: "chromium-mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: chromiumFounder } },
    { name: "firefox-desktop", use: { ...devices["Desktop Firefox"], viewport: { width: 1280, height: 900 }, storageState: firefoxFounder } },
  ],
});
