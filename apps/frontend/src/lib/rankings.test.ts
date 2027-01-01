import { describe, expect, it } from "vitest";
import { latestRanks, rankCycle, recommendTeam, type RankEntry } from "./rankings";

const e = (userId: string, role: RankEntry["role"], award: RankEntry["award"], score: number, project = "p1"): RankEntry =>
  ({ userId, fullName: userId, role, projectId: project, projectTitle: project, organizationName: "o", award, score });

describe("cycle ranking", () => {
  it("orders by award level first, then by evaluation score, with separate ranks per role", () => {
    const rows = rankCycle([
      e("a1", "assessor", "silver", 9), e("a2", "assessor", "gold", 6), e("a3", "assessor", "gold", 8), e("l1", "lead_assessor", "silver", 7), e("l2", "lead_assessor", "gold", 5),
    ]);
    const rankOf = (u: string) => rows.find((r) => r.userId === u)!.rank;
    expect(rankOf("a3")).toBe(1); expect(rankOf("a2")).toBe(2); expect(rankOf("a1")).toBe(3);
    expect(rankOf("l2")).toBe(1); expect(rankOf("l1")).toBe(2);
    expect(rows.map((r) => r.userId).slice(0, 2)).toEqual(["a3", "a2"]);
  });
  it("gives equal level and score the same rank and leaves projects without result unranked", () => {
    const rows = rankCycle([e("a", "assessor", "gold", 7), e("b", "assessor", "gold", 7), e("c", "assessor", "crystal", 9), e("d", "assessor", null, 10)]);
    const rankOf = (u: string) => rows.find((r) => r.userId === u)!.rank;
    expect([rankOf("a"), rankOf("b"), rankOf("c"), rankOf("d")]).toEqual([1, 1, 3, null]);
  });
  it("keeps one entry per person and role: the best project of the cycle", () => {
    const rows = rankCycle([e("a", "assessor", "crystal", 9, "p1"), e("a", "assessor", "gold", 3, "p2")]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.projectId).toBe("p2");
  });
});

describe("latest rank", () => {
  it("takes the most recent cycle with a rank; unranked people are absent (shown as 0)", () => {
    const old = { year: 1404, rows: rankCycle([e("a", "assessor", "gold", 5), e("b", "assessor", "silver", 5)]) };
    const recent = { year: 1405, rows: rankCycle([e("b", "assessor", "gold", 5), e("c", "assessor", null, 0)]) };
    const m = latestRanks([old, recent]);
    expect(m.a?.rank).toBe(1); expect(m.a?.year).toBe(1404);
    expect(m.b?.rank).toBe(1); expect(m.b?.year).toBe(1405);
    expect(m.c).toBe(undefined);
  });
});

describe("team recommendation", () => {
  const leads = ["L1", "L2", "L3"].map((userId, i) => ({ userId, rank: i + 1 }));
  const assessors = ["A1", "A2", "A3", "A4", "A5", "A6", "A7"].map((userId, i) => ({ userId, rank: i + 1 }));
  it("suggests the top-ranked people to an organization with the top award", () => {
    const r = recommendTeam({ orgId: "o", orgAward: "gold", leads, assessors });
    expect(r.leadId).toBe("L1");
    expect(r.assessorIds).toEqual(["A1", "A2", "A3"]);
  });
  it("suggests lower-ranked people to an organization with a lower award", () => {
    const r = recommendTeam({ orgId: "o", orgAward: "none", leads, assessors });
    expect(r.leadId).toBe("L3");
    expect(r.assessorIds).toEqual(["A5", "A6", "A7"]);
  });
  it("never suggests the organization's own people nor the same person twice, and handles a thin roster", () => {
    const r = recommendTeam({ orgId: "o", orgAward: "gold", leads: [{ userId: "X", rank: 1, organizationId: "o" }, { userId: "L", rank: 2 }], assessors: [{ userId: "L", rank: 1 }, { userId: "A", rank: 2 }] });
    expect(r.leadId).toBe("L");
    expect(r.assessorIds).toEqual(["A"]);
  });
  it("treats people without a rank as the lowest tier", () => {
    const r = recommendTeam({ orgId: "o", orgAward: "gold", leads: [{ userId: "N" }, { userId: "R", rank: 4 }], assessors: [] });
    expect(r.leadId).toBe("R");
  });
});
