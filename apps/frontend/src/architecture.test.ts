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
  // ---- rules added with the enterprise-architecture review (docs/architecture/NAJAT_ARCHITECTURE_ASSESSMENT_2026-12.md) ----
  // lib/ files that are allowed to touch React / Ant Design / the router (hooks, providers, report rendering).
  const UI_BOUND_LIB = /^lib\/(use\w+\.ts|\w+Provider\.tsx|report\/(run|svg)\.ts)$/;
  const UI_IMPORT = /from\s+["'](?:react|react-dom|antd|@ant-design\/[^"']+|react-router|@refinedev\/[^"']+)["']/;

  it("keeps the domain/data code in lib/ free of React, Ant Design and the router (only hooks and providers may use them)", () => {
    const bad = inDir("lib").filter((e) => !UI_BOUND_LIB.test(e.path) && UI_IMPORT.test(e.src));
    expect(bad.map((e) => e.path)).toEqual([]);
  });

  it("keeps module services (modules/) independent of UI folders", () => {
    const bad = inDir("modules").filter((e) => /from\s+["'](?:\.\.\/)+(?:pages|components|portal)\b/.test(e.src));
    expect(bad.map((e) => e.path)).toEqual([]);
  });

  it("lets only the context/gate code touch browser storage directly from components and pages", () => {
    const allowed = /^(components\/layout\/(CenterContext|CenterGate)\.tsx|components\/common\/\w+\.tsx)$/;
    const bad = [...inDir("pages"), ...inDir("components")].filter((e) => !allowed.test(e.path) && /\b(?:local|session)Storage\b/.test(e.src));
    expect(bad.map((e) => e.path)).toEqual([]);
  });

  it("never ships secrets or key material in the frontend source", () => {
    const re = /ghp_[A-Za-z0-9]{20,}|github_pat_\w{20,}|sk-[A-Za-z0-9]{20,}|BEGIN (?:RSA |EC )?PRIVATE KEY|MFA_ENCRYPTION_KEY\s*=|SMTP_PASS(?:WORD)?\s*=/;
    expect(entries.filter((e) => re.test(e.src)).map((e) => e.path)).toEqual([]);
  });

  it("never stores a raw password for «ورود خودکار» (only a device token)", () => {
    const bad = entries.filter((e) => e.path === "lib/rememberDevice.ts" && /password/i.test(e.src.replace(/\/\*[\s\S]*?\*\//g, "")));
    expect(bad.map((e) => e.path)).toEqual([]);
  });
});
