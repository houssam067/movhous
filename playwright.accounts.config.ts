import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const PORT = 3101;
const FIXTURE_PORT = 4010;

/** Tests with the database container (npm run db:up). They only ever touch the separate database rideau_test. */
if (!process.env.DATABASE_URL && existsSync(".env.development.local")) process.loadEnvFile(".env.development.local");
if (!process.env.DATABASE_URL) throw new Error("Run npm run db:up first.");
const url = new URL(process.env.DATABASE_URL);
url.pathname = "/rideau_test";
process.env.DATABASE_URL = url.href;

const [fixtures, site] = base.webServer as { command: string; port: number; env: Record<string, string>; reuseExistingServer: boolean }[];

export default defineConfig({
  ...base,
  testDir: "tests/accounts",
  globalSetup: "./tests/accounts/setup.mjs",
  use: { ...base.use, baseURL: `http://localhost:${PORT}` },
  webServer: [fixtures, { ...site, command: `npx next start -p ${PORT}`, port: PORT, env: { ...site.env, TMDB_API_BASE_URL: `http://localhost:${FIXTURE_PORT}`, DATABASE_URL: url.href } }],
});
