import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development the API runs separately; in production it serves this app itself.
    proxy: { "/graphql": "http://localhost:3001", "/healthz": "http://localhost:3001" },
  },
  build: { outDir: "dist", sourcemap: true },
  test: { environment: "jsdom", setupFiles: ["./src/test-setup.ts"] },
});
