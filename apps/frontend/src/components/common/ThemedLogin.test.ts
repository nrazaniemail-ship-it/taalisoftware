import { describe, expect, it } from "vitest";
import { LOGIN_THEME_NAMES, LOGIN_THEME_RATIOS, loginThemeIndex } from "./ThemedLogin";

describe("weekday login themes", () => {
  it("starts the week on Saturday (index 0) and ends on Friday (index 6)", () => {
    expect(loginThemeIndex(new Date(2026, 11, 19))).toBe(0); // Saturday
    expect(loginThemeIndex(new Date(2026, 11, 20))).toBe(1); // Sunday
    expect(loginThemeIndex(new Date(2026, 11, 24))).toBe(5); // Thursday
    expect(loginThemeIndex(new Date(2026, 11, 25))).toBe(6); // Friday
  });

  it("has a name for every one of the seven days", () => {
    expect(LOGIN_THEME_NAMES).toHaveLength(7);
    expect(LOGIN_THEME_RATIOS).toHaveLength(7);
  });
});
