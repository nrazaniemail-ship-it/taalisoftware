import { beforeEach, describe, expect, it } from "vitest";
import { readP, setP } from "./legacySettings";
import { DASHBOARD_STYLES, normalizeDashboardStyle } from "./dashboardStyle";

describe("dashboard style setting", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it("offers three styles and falls back to «مسیر تعالی» for anything unknown", () => {
    expect(DASHBOARD_STYLES.map((d) => d.value)).toEqual(["a", "b", "c"]);
    expect(normalizeDashboardStyle(undefined)).toBe("b");
    expect(normalizeDashboardStyle("zzz")).toBe("b");
    expect(normalizeDashboardStyle("c")).toBe("c");
  });
  it("keeps the chosen style with the other appearance preferences", () => {
    expect(normalizeDashboardStyle(readP().dash)).toBe("b");
    setP("dash", "a");
    expect(normalizeDashboardStyle(readP().dash)).toBe("a");
    expect(readP().navw).toBe("r");
  });
});
