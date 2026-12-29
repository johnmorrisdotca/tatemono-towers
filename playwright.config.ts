// The demo's own test in a real browser: `pnpm test:freeze` builds the demo and plays it. Port 6601 is this package's test port.
import { SOFTWARE_GL_ARGS } from "@johnmorrisdotca/kazoku-ui/testing";
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.demo.ts",
  workers: 1,
  forbidOnly: true,
  reporter: "list",
  timeout: 180_000,
  use: { baseURL: "http://127.0.0.1:6601", reducedMotion: "no-preference", locale: "en-US" },
  webServer: { command: "node scripts/serve.mjs 6601", url: "http://127.0.0.1:6601/", reuseExistingServer: false },
  projects: [{ name: "chromium-desk", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 }, launchOptions: { args: [...SOFTWARE_GL_ARGS] } } }],
});
