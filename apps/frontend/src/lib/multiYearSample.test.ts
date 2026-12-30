import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import { ALL_COMPANIES, clearCenterSample, clearClubSample, runMultiYearSample, yearsFor } from "./multiYearSample";
import { listDeclarations } from "./legacyDecl";
import { runClubSample } from "./clubSampleCycle";
import { runSampleCycle, SAMPLE_ORG } from "./sampleCycle";
import { evaluationCompletion, getEvaluation, listEvaluations } from "./legacyEval";
import { mutateState, readState } from "./legacyPeople";

const call = <T,>(path: string, init?: { method?: string; body?: unknown; orgId?: string | null }) => demoRequest<T>(path, init);
type Proj = { code: string; title: string; status: string; organizationName: string; result?: { score: number } };

// A reduced run (one year, two companies) keeps the test light; the full 3 × 5 run uses the same code.
const club = { yearCount: 1, companyCount: 2, env: "club" as const };
const center = { yearCount: 1, companyCount: 2, env: "center" as const };
const names = ALL_COMPANIES.slice(0, 2).map((c) => c.name);

describe("multi-year sample: the Club and the Center are independent", () => {
  it("Club: does only the Club's cycles, sends nothing and touches nothing in the Center", async () => {
    expect(yearsFor(3)).toEqual([1403, 1404, 1405]);
    const orgsBefore = (await call<unknown[]>("/organizations")).length;
    const projectsBefore = (await call<unknown[]>("/center/projects")).length;
    const r = await runMultiYearSample(call, undefined, undefined, club);
    expect(r.clubCycles).toBe(2);
    expect(r.centerCycles).toBe(0);
    expect(listDeclarations()).toHaveLength(2);
    expect(listEvaluations()).toHaveLength(2);
    expect(listDeclarations().some((d) => d.name.includes(SAMPLE_ORG))).toBe(false);
    expect((await call<unknown[]>("/organizations")).length).toBe(orgsBefore);
    expect((await call<unknown[]>("/center/projects")).length).toBe(projectsBefore);
    expect(((readState().p ?? {}) as { me?: string }).me ?? "").toBe("");
    const again = await runMultiYearSample(call, undefined, undefined, club);
    expect(again.clubCycles).toBe(0);
    expect(again.skipped).toBe(2);
    const c = clearClubSample();
    expect(c.declarations).toBe(2);
    expect(c.evaluations).toBe(2);
    expect(listDeclarations()).toHaveLength(0);
    expect(listEvaluations()).toHaveLength(0);
    expect((await runMultiYearSample(call, undefined, undefined, club)).clubCycles).toBe(2);
    clearClubSample();
  }, 120000);

  it("Center: does only the Center's cycles with its own declarations, and can be cleared and rebuilt", async () => {
    const r = await runMultiYearSample(call, undefined, undefined, center);
    expect(r.centerCycles).toBe(2);
    expect(r.clubCycles).toBe(0);
    expect(listDeclarations()).toHaveLength(0);
    expect(listEvaluations()).toHaveLength(0);
    expect(r.rows.every((x) => x.completed && x.sent && x.score > 0)).toBe(true);
    const mine = (await call<Proj[]>("/center/projects")).filter((p) => names.includes(p.organizationName));
    expect(mine).toHaveLength(2);
    expect(mine.every((p) => p.status === "completed" && !!p.result && p.code.startsWith("PRJ-1405-"))).toBe(true);
    const again = await runMultiYearSample(call, undefined, undefined, center);
    expect(again.centerCycles).toBe(0);
    expect(again.skipped).toBe(2);
    const gone = await clearCenterSample(call);
    expect(gone.organizations).toBe(2);
    expect(gone.projects).toBe(2);
    expect((await call<Proj[]>("/center/projects")).filter((p) => names.includes(p.organizationName))).toHaveLength(0);
    const dir = await call<{ id: string }[]>("/center/directory");
    expect(dir.some((p) => p.id === "p-head")).toBe(true);
    expect((await runMultiYearSample(call, undefined, undefined, center)).centerCycles).toBe(2);
    await clearCenterSample(call);
  }, 120000);

  it("rebuilds a Club cycle an interrupted run left half-done; neither multi-year run starts the single-company sample, and the singles do not touch each other", async () => {
    clearClubSample(); await clearCenterSample(call);
    const r = await runMultiYearSample(call, undefined, undefined, { ...club, companyCount: 1 });
    expect(r.clubCycles).toBe(1);
    const [ev] = listEvaluations();
    expect(evaluationCompletion(getEvaluation(ev!.id)!)).toBe(100);
    mutateState((s) => { const d = (s as unknown as { d: Record<string, { rp?: Record<string, string> }> }).d; d[ev!.id]!.rp = {}; });
    expect(evaluationCompletion(getEvaluation(ev!.id)!) < 100).toBe(true);
    const again = await runMultiYearSample(call, undefined, undefined, { ...club, companyCount: 1 });
    expect(again.clubCycles).toBe(1);
    expect(listEvaluations()).toHaveLength(1);
    expect(evaluationCompletion(getEvaluation(listEvaluations()[0]!.id)!)).toBe(100);

    // the multi-year runs never start the single-company sample, in either environment
    await runMultiYearSample(call, undefined, undefined, { ...center, companyCount: 1 });
    expect(listDeclarations().some((d) => d.name.includes(SAMPLE_ORG))).toBe(false);
    expect((await call<Proj[]>("/center/projects")).some((p) => p.title.includes(SAMPLE_ORG))).toBe(false);

    // the single samples run on their own, each in its own environment
    const decls = listDeclarations().map((d) => d.id).sort();
    const centerOnly = await runSampleCycle(call, "p-head");
    expect(centerOnly.created).toBe(true);
    expect(listDeclarations().map((d) => d.id).sort()).toEqual(decls);
    const single = await runClubSample();
    expect(single.created).toBe(true);
    expect(listDeclarations().some((d) => d.name === `اظهارنامه ${SAMPLE_ORG} ۱۴۰۵`)).toBe(true);
    const projects = await call<Proj[]>("/center/projects");
    expect(projects.filter((p) => p.title.includes(SAMPLE_ORG))).toHaveLength(1);
    // running the multi-year Club sample again does not touch the single-company declaration
    await runMultiYearSample(call, undefined, undefined, { ...club, companyCount: 1 });
    expect(listDeclarations().filter((d) => d.name.includes(SAMPLE_ORG))).toHaveLength(1);
  }, 180000);
});
