import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_VERSION } from "./appVersion";

describe("app version", () => {
  it("equals the version of every package.json", () => {
    for (const rel of ["package.json", "../../package.json", "../api/package.json"]) {
      const pkg = JSON.parse(readFileSync(resolve(process.cwd(), rel), "utf8")) as { version: string };
      expect(pkg.version).toBe(APP_VERSION);
    }
  });
});
