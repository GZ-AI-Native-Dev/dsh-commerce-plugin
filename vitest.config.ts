import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    // exclude node_modules, build artifacts (.next/standalone copies e2e in), the Playwright e2e directory,
    // and the deepseek-harness plugin (its tests are node:test suites, run with `node --test`, not vitest)
    exclude: ["**/node_modules/**", "**/.next/**", "**/dist/**", "**/e2e/**", "**/integrations/**"],
  },
});
