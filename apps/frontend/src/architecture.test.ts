import { describe, expect, it } from "vitest";

// Architecture guard (see docs/architecture/FRONTEND_ARCHITECTURE.md).
// Reads the sources as text so no extra dependencies or Node types are needed.
const files = import.meta.glob<string>(["./**/*.{ts,tsx}", "!./**/*.test.{ts,tsx}"], {
  query: "?raw",
  import: "default",
  eager: true,
});

const entries = Object.entries(files).map(([path, src]) => ({ path: path.replace(/^\.\//, ""), src }));
const inDir = (dir: string) => entries.filter((e) => e.path.startsWith(`${dir}/`));

describe("frontend architecture boundaries", () => {
  it("finds the source files", () => {
    expect(entries.length).toBeGreaterThan(50);
  });

  it("keeps lib/ (domain + data layer) independent of UI folders", () => {
    const bad = inDir("lib").filter((e) =>  /from\s+["'](?:\.\.\/)+(?:pages|components|portal|auth)\b|from\s+["']@\/(?:pages|components)/.test(e.src));
    expect(bad.map((e) => e.path)).toEqual([]);
  });

  it("sends all server calls through the API layer (no raw fetch in UI code)", () => {
    const bad = [...inDir("pages"), ...inDir("components")].filter((e) => /(^|[^.\w])fetch\s*\(/.test(e.src));
    expect(bad.map((e) => e.path)).toEqual([]);
  });

  it("does not let UI code import the demo backend directly", () => {
    const bad = [...inDir("pages"), ...inDir("components")].filter((e) => /from\s+["'][^"']*\/demoApi["']/.test(e.src));
    expect(bad.map((e) => e.path)).toEqual([]);
  });

  it("reaches the API only through module services (no literal /center, /org or /organizations paths)", () => {
    const re = /apiRequest\s*(?:<[^>]*>)?\s*\(\s*[`"']\/(?:center|org|organizations)\b/;
    const bad = [...inDir("pages"), ...inDir("components")].filter((e) => re.test(e.src));
    expect(bad.map((e) => e.path)).toEqual([]);
  });

  it("uses declarations and evaluations through their modules, not lib/legacy files", () => {
    const bad = [...inDir("pages"), ...inDir("components")].filter((e) => /from\s+["'][^"']*\/lib\/(?:legacyDecl\w*|legacyEval|legacyEv360)["']/.test(e.src));
    expect(bad.map((e) => e.path)).toEqual([]);
  });
});
