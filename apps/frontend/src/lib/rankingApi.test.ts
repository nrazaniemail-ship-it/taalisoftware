import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";

interface Card { id: string; name: string; year: number; people: number; ranked: number }
interface Row { userId: string; role: "lead_assessor" | "assessor"; rank: number | null; awardTitle: string; code: string }

describe("center rankings (demo backend)", () => {
  it("has one card per cycle and ranks leads and assessors separately", async () => {
    const cards = await demoRequest<Card[]>("/center/rankings");
    expect(cards.length).toBeGreaterThan(0);
    const withRanks = cards.find((c) => c.ranked > 0)!;
    expect(withRanks).toBeTruthy();
    const d = await demoRequest<{ rows: Row[] }>(`/center/rankings/${withRanks.id}`);
    const leads = d.rows.filter((r) => r.role === "lead_assessor" && r.rank !== null).map((r) => r.rank!);
    const asses = d.rows.filter((r) => r.role === "assessor" && r.rank !== null).map((r) => r.rank!);
    expect(Math.min(...leads)).toBe(1);
    expect(Math.min(...asses)).toBe(1);
    expect(d.rows.every((r) => r.code.length > 0)).toBe(true);
  });
  it("gives every ranked person a latest rank and records the history in the profile", async () => {
    const latest = await demoRequest<Record<string, { rank: number }>>("/center/rankings/latest");
    const ids = Object.keys(latest);
    expect(ids.length).toBeGreaterThan(0);
    const prof = await demoRequest<{ rankHistory: { rank: number | null; cycleName: string }[] }>(`/center/directory/${ids[0]}/profile`);
    expect(prof.rankHistory.length).toBeGreaterThan(0);
    expect(prof.rankHistory.some((h) => h.rank === latest[ids[0]!]!.rank)).toBe(true);
  });
  it("lets a person without any cycle have an empty history", async () => {
    const prof = await demoRequest<{ rankHistory: unknown[] }>("/center/directory/p-6/profile");
    expect(prof.rankHistory).toEqual([]);
  });
});
