import { describe, expect, it } from "vitest";
import { awardKey, awardOf, balanceOf } from "./excellenceRules";

const m = (score: number, enablers: number, results: number, kpPct: number) => awardOf({ level: "m", score, enablers, results, kpPct });

describe("excellence rules", () => {
  it("measures the balance between enablers and results (gap ≤ 20% of the total)", () => {
    expect(balanceOf(330, 325).ok).toBe(true);
    expect(balanceOf(400, 200).ok).toBe(false);
    expect(balanceOf(300, 200).ok).toBe(true); // gap 100 = 20% of 500
  });
  it("awards statues by score with the key-results share", () => {
    expect(awardKey(m(742, 380, 362, 58))).toBe("gold");
    expect(awardKey(m(655, 330, 325, 46))).toBe("silver");
    expect(awardKey(m(548, 280, 268, 44))).toBe("crystal");
  });
  it("lowers gold to silver when the key-results share is 41–50%, and drops it below 41%", () => {
    const a = m(742, 380, 362, 47);
    expect(a.group).toBe("silver");
    expect(a.note).toBeTruthy();
    expect(awardOf({ level: "m", score: 742, enablers: 380, results: 362, kpPct: 30 }).group).toBe("star");
    expect(m(560, 280, 280, 38).group).toBe("star");
  });
  it("refuses statues when enablers and results are unbalanced", () => {
    const a = m(720, 560, 160, 60);
    expect(a.group).toBe("star");
    expect(a.stars).toBe(5);
    expect(a.note).toContain("عدم تعادل");
  });
  it("gives 1–5 star appreciation certificates from 251", () => {
    expect(awardOf({ level: "m", score: 250 }).group).toBe("none");
    expect(awardOf({ level: "m", score: 251 }).stars).toBe(1);
    expect(awardOf({ level: "m", score: 300 }).stars).toBe(1);
    expect(awardOf({ level: "m", score: 301 }).stars).toBe(2);
    expect(awardOf({ level: "m", score: 451 }).stars).toBe(5);
    expect(awardKey(awardOf({ level: "m", score: 462 }))).toBe("star5");
  });
  it("handles the commitment certificate level", () => {
    expect(awardOf({ level: "c", score: 72 }).group).toBe("commitment");
    expect(awardOf({ level: "c", score: 40 }).group).toBe("none");
  });
});
