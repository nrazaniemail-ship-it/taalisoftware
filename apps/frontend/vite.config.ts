import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";

const visualReview = process.env.VISUAL_REVIEW === "true";
const base = visualReview ? "/" : process.env.GITHUB_ACTIONS === "true" ? "/taalisoftware/" : "/";
console.info(`[vite-config] VISUAL_REVIEW=${process.env.VISUAL_REVIEW ?? "<unset>"} GITHUB_ACTIONS=${process.env.GITHUB_ACTIONS ?? "<unset>"} base=${base}`);

export default defineConfig({
  base,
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
