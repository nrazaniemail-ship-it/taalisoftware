import { beforeEach, describe, expect, it } from "vitest";
import { readP, setP } from "./legacySettings";
import { DASHBOARD_STYLES, dashboardLayout, normalizeDashboardStyle } from "./dashboardStyle";

describe("dashboard style setting", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it("offers six styles and falls back to «مسیر تعالی» for anything unknown", () => {
    expect(DASHBOARD_STYLES.map((d) => d.value)).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(normalizeDashboardStyle(undefined)).toBe("b");
    expect(normalizeDashboardStyle("zzz")).toBe("b");
    expect(normalizeDashboardStyle("c")).toBe("c");
  });
  it("maps the modern skins onto the three layouts", () => {
    expect(["a", "b", "c", "d", "e", "f"].map((v) => dashboardLayout(normalizeDashboardStyle(v)))).toEqual(["a", "b", "c", "b", "c", "a"]);
  });
  it("keeps the chosen style with the other appearance preferences", () => {
    expect(normalizeDashboardStyle(readP().dash)).toBe("b");
    setP("dash", "a");
    expect(normalizeDashboardStyle(readP().dash)).toBe("a");
    expect(readP().navw).toBe("r");
  });
});
