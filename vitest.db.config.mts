import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** The tests that need the database container (npm run db:up). They use a separate database, rideau_test. */
export default defineConfig({
  resolve: { alias: { "@": at("./src"), "server-only": at("./tests/unit/empty.ts") } },
  test: { include: ["tests/db/**/*.test.ts"], globalSetup: ["tests/db/setup.ts"], environment: "node", fileParallelism: false, testTimeout: 30_000, restoreMocks: true, unstubEnvs: true },
});
