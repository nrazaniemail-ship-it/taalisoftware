import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import { runMultiYearSample, SAMPLE_COMPANIES, SAMPLE_YEARS } from "./multiYearSample";
import { listDeclarations } from "./legacyDecl";
import { listEvaluations } from "./legacyEval";
import { readState } from "./legacyPeople";

const call = <T,>(path: string, init?: { method?: string; body?: unknown; orgId?: string | null }) => demoRequest<T>(path, init);

describe("multi-year sample for five steel companies", () => {
  it("does every cycle in the Club, then in the Center with the declarations sent from the Club", async () => {
    const r = await runMultiYearSample(call, "p-head");
    const total = SAMPLE_COMPANIES.length * SAMPLE_YEARS.length;
    expect(r.clubCycles).toBe(total);
    expect(r.centerCycles).toBe(total);
    expect(listDeclarations()).toHaveLength(total);
    expect(listEvaluations()).toHaveLength(total);
    expect(r.rows.every((x) => x.completed && x.sent && x.score > 0)).toBe(true);
    const projects = await call<{ code: string; title: string; status: string; organizationName: string; result?: { score: number } }[]>("/center/projects");
    const mine = projects.filter((p) => SAMPLE_COMPANIES.some((c) => p.organizationName === c.name));
    expect(mine).toHaveLength(total);
    expect(mine.every((p) => p.status === "completed" && !!p.result)).toBe(true);
    for (const y of SAMPLE_YEARS) expect(mine.filter((p) => p.code.startsWith(`PRJ-${y}-`))).toHaveLength(SAMPLE_COMPANIES.length);
    const subs = await call<{ kind: string; status: string }[]>("/center/submissions");
    expect(subs.filter((s) => s.kind === "statement" && s.status === "accepted").length).toBeGreaterThanOrEqual(total);
    expect(subs.filter((s) => s.kind === "assessment" && s.status === "accepted").length).toBeGreaterThanOrEqual(total);
    // the Club's current user is restored
    expect(((readState().p ?? {}) as { me?: string }).me ?? "").toBe("");
    const again = await runMultiYearSample(call, "p-head");
    expect(again.clubCycles).toBe(0);
    expect(again.centerCycles).toBe(0);
    expect(again.skipped).toBe(total);
  });
});
