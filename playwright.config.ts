import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests run against a live app:
 *   - E2E_BASE_URL set   → that deployment (no local server is started)
 *   - E2E_BASE_URL unset → http://localhost:3000, starting `npm run dev` if nothing is listening
 * They need the seeded demo accounts (`npm run seed`) and Google Chrome installed
 * (we use the system Chrome via `channel: "chrome"`, no Playwright browser download).
 */
const externalBaseUrl = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  // One user flow that shares state across steps; run it in one worker, in order.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  // Neon cold starts and Clerk sign-in can each take several seconds.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: externalBaseUrl ?? "http://localhost:3000",
    channel: "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
  },
  webServer: externalBaseUrl
    ? undefined
    : {
        command: "npm run dev",
        url: "http://localhost:3000/sign-in",
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
