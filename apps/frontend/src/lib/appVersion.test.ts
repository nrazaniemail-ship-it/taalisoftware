import { describe, expect, it } from "vitest";
import { APP_VERSION } from "./appVersion";

// Read as text (no Node types needed), like architecture.test.ts.
const pkgs = import.meta.glob<string>(["../../package.json", "../../../../package.json", "../../../api/package.json"], { query: "?raw", import: "default", eager: true });

describe("app version", () => {
  it("equals the version of every package.json", () => {
    const list = Object.values(pkgs);
    expect(list.length).toBe(3);
    for (const raw of list) expect((JSON.parse(raw) as { version: string }).version).toBe(APP_VERSION);
  });
});
