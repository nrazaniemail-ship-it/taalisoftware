import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import { ALL_COMPANIES, clearCenterSample, clearClubSample, runMultiYearSample, yearsFor } from "./multiYearSample";
import { listDeclarations } from "./legacyDecl";
import { listEvaluations } from "./legacyEval";
import { readState } from "./legacyPeople";

const call = <T,>(path: string, init?: { method?: string; body?: unknown; orgId?: string | null }) => demoRequest<T>(path, init);
type Proj = { code: string; title: string; status: string; organizationName: string; result?: { score: number } };

// A reduced run (one year, two companies) keeps the test light; the full 3 × 5 run uses the same code.
const options = { yearCount: 1, companyCount: 2 };
const names = ALL_COMPANIES.slice(0, 2).map((c) => c.name);

describe("multi-year sample", () => {
  it("does the cycle in the Club, sends declarations to the Center, and can be cleared again", async () => {
    expect(yearsFor(3)).toEqual([1403, 1404, 1405]);
    const r = await runMultiYearSample(call, undefined, undefined, options);
    expect(r.clubCycles).toBe(2);
    expect(r.centerCycles).toBe(2);
    expect(listDeclarations()).toHaveLength(2);
    expect(listEvaluations()).toHaveLength(2);
    expect(r.rows.every((x) => x.completed && x.sent && x.score > 0)).toBe(true);
    const mine = (await call<Proj[]>("/center/projects")).filter((p) => names.includes(p.organizationName));
    expect(mine).toHaveLength(2);
    expect(mine.every((p) => p.status === "completed" && !!p.result && p.code.startsWith("PRJ-1405-"))).toBe(true);
    expect(((readState().p ?? {}) as { me?: string }).me ?? "").toBe("");
    const again = await runMultiYearSample(call, undefined, undefined, options);
    expect(again.clubCycles + again.centerCycles).toBe(0);
    expect(again.skipped).toBe(2);

    const club = clearClubSample();
    expect(club.declarations).toBe(2);
    expect(club.evaluations).toBe(2);
    expect(listDeclarations()).toHaveLength(0);
    expect(listEvaluations()).toHaveLength(0);
    const center = await clearCenterSample(call);
    expect(center.organizations).toBe(2);
    expect(center.projects).toBe(2);
    expect((await call<Proj[]>("/center/projects")).filter((p) => names.includes(p.organizationName))).toHaveLength(0);
    const orgs = await call<{ displayName?: string; legalName: string }[]>("/organizations");
    expect(orgs.some((o) => names.includes(o.displayName ?? o.legalName))).toBe(false);
    // the Center head and the seeded directory stay
    const dir = await call<{ id: string }[]>("/center/directory");
    expect(dir.some((p) => p.id === "p-head")).toBe(true);
    // it can be built again after clearing
    const third = await runMultiYearSample(call, undefined, undefined, options);
    expect(third.clubCycles + third.centerCycles).toBe(4);
  });
});
