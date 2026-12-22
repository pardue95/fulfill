import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Test files share one database server, so run them one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
    globalSetup: ["./test/global-setup.ts"],
  },
});
