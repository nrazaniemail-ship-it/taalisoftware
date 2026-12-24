import { describe, expect, it } from "vitest";
import { jalaliMonthLength, jalaliMonthStartColumn, toGregorian, toJalali } from "./jalali";

describe("Jalali calendar", () => {
  it("converts known dates in both directions", () => {
    expect(toJalali(2026, 12, 24)).toEqual([1405, 10, 3]);
    expect(toJalali(2026, 3, 21)).toEqual([1405, 1, 1]);
    expect(toJalali(2024, 3, 20)).toEqual([1403, 1, 1]);
    expect(toGregorian(1405, 10, 3)).toEqual([2026, 12, 24]);
  });

  it("round-trips every week from 2000 to 2040", () => {
    for (let t = Date.UTC(2000, 0, 1); t < Date.UTC(2040, 0, 1); t += 7 * 86_400_000) {
      const d = new Date(t);
      const [jy, jm, jd] = toJalali(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
      expect(toGregorian(jy, jm, jd)).toEqual([d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]);
    }
  });

  it("knows month lengths, including leap Esfand", () => {
    expect(jalaliMonthLength(1405, 1)).toBe(31);
    expect(jalaliMonthLength(1405, 7)).toBe(30);
    expect(jalaliMonthLength(1403, 12)).toBe(30);
    expect(jalaliMonthLength(1404, 12)).toBe(29);
  });

  it("places 1 Farvardin 1405 (a Saturday) in the first column of a Saturday-first grid", () => {
    expect(jalaliMonthStartColumn(1405, 1)).toBe(0);
  });
});
