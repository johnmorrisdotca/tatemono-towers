import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["test/**/*.test.ts"], testTimeout: 60_000, coverage: { include: ["src/**/*.ts"], reporter: ["text-summary"], thresholds: { lines: 98, branches: 92, functions: 98, statements: 98 } } },
});
