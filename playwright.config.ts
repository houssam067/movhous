import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const FIXTURE_PORT = 4010;

/** The production build runs against tests/fixtures/tmdb-server.mjs, so no credentials or network are needed. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"]],
  timeout: 30_000,
  // The tests answer for the film hosts themselves, which a service worker would hide from them.
  // PLAYWRIGHT_CHANNEL=chrome uses the installed Chrome instead of the downloaded browser.
  use: { serviceWorkers: "block", channel: process.env.PLAYWRIGHT_CHANNEL, baseURL: `http://localhost:${PORT}`, locale: "en-US", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    { command: "node tests/fixtures/tmdb-server.mjs", port: FIXTURE_PORT, env: { FIXTURE_PORT: String(FIXTURE_PORT) }, reuseExistingServer: !process.env.CI },
    {
      command: `npx next start -p ${PORT}`,
      port: PORT,
      reuseExistingServer: !process.env.CI,
      env: { TMDB_API_BASE_URL: `http://localhost:${FIXTURE_PORT}`, TMDB_IMAGE_BASE_URL: `http://localhost:${FIXTURE_PORT}/pictures`, TMDB_ACCESS_TOKEN: "fixture-token", TMDB_API_KEY: "", SITE_URL: "https://rideau.example" },
    },
  ],
});
