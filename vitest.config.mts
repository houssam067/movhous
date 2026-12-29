import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  resolve: { alias: { "@": at("./src"), "server-only": at("./tests/unit/empty.ts") } },
  test: { include: ["tests/unit/**/*.test.{ts,tsx}"], environment: "node", restoreMocks: true, unstubEnvs: true, unstubGlobals: true },
});
