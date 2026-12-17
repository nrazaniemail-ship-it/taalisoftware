import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === "true" ? "/taalisoftware/" : "/",
  plugins: [react()],
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0", allowedHosts: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: true,
    restoreMocks: true,
    testTimeout: 15000,
  },
});
