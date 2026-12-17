import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: process.env.VISUAL_REVIEW === "true" ? "/" : process.env.GITHUB_ACTIONS === "true" ? "/taalisoftware/" : "/",
  plugins: [react()],
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0", allowedHosts: true },
  test: {
    environment: "jsdom",
    setupFiles: [fileURLToPath(new URL("./src/test/setup.ts", import.meta.url))],
    css: true,
    restoreMocks: true,
    testTimeout: 15000,
  },
});
