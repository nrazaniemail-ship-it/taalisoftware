import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import { runClubSample } from "./clubSampleCycle";
import { completion, listDeclarations } from "./legacyDecl";
import { listEvaluations } from "./legacyEval";
import { projectResults } from "./legacyProjEv360";
import { listBaskets, listProjects } from "./legacyBasket";
import { evaluatorCards, writerCards } from "./legacyPerf";
import { listPeople, readState } from "./legacyPeople";

const call = <T,>(path: string, init?: { method?: string; body?: unknown; orgId?: string | null }) => demoRequest<T>(path, init);

describe("Club sample cycle for «شرکت ملی فولاد ایران»", () => {
  it("does declaration, evaluation, report cards, improvement projects and sends the declaration, all as «نبی‌اله رازانی»", async () => {
    const subsBefore = (await call<{ id: string }[]>("/center/submissions?actorId=p-head")).length;
    const r = await runClubSample();
    expect(r.created).toBe(true);
    const lead = listPeople().find((x) => x.n === "نبی‌اله رازانی")!;
    expect(lead.r).toBe("h");
    const decl = listDeclarations().find((d) => d.id === r.declarationId)!;
    expect(decl.own).toBe(lead.id);
    expect(completion(decl)).toBe(100);
    const evals = listEvaluations();
    expect(evals).toHaveLength(2);
    expect(evals.every((e) => e.own === lead.id)).toBe(true);
    expect(r.score!).toBeGreaterThan(r.previousScore!);
    expect(r.completion).toBe(100);
    const cur = evals.find((e) => !e.name.includes("خودارزیابی قبلی"))!;
    const fr = projectResults(cur);
    expect(fr.rows.length).toBe(6);
    expect(fr.form2.length).toBe(3);
    const baskets = listBaskets();
    expect(baskets).toHaveLength(1);
    expect(listProjects(baskets[0]!.id)).toHaveLength(3);
    expect(listProjects(baskets[0]!.id).every((p) => p.code && p.sub)).toBe(true);
    expect(evaluatorCards().some((c) => c.name === "آزاده سلطانی" && c.final !== null)).toBe(true);
    expect(writerCards().some((c) => c.name === "کامبیز نیک‌زاد")).toBe(true);
    expect(((readState().p ?? {}) as { me?: string }).me ?? "").toBe("");
    // independent of the Center: no organization was made there and nothing was sent
    const orgs = await call<{ displayName?: string; legalName: string }[]>("/organizations");
    expect(orgs.some((o) => (o.displayName ?? o.legalName).includes("فولاد ایران"))).toBe(false);
    expect((await call<{ id: string }[]>("/center/submissions?actorId=p-head")).length).toBe(subsBefore);
    expect((await runClubSample()).created).toBe(false);
  });
});
