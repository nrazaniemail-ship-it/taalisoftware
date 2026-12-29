import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import { runSampleCycle } from "./sampleCycle";
import { runClubSample } from "./clubSampleCycle";
import { completion, listDeclarations } from "./legacyDecl";
import { listEvaluations } from "./legacyEval";
import { projectResults } from "./legacyProjEv360";
import { listBaskets, listProjects } from "./legacyBasket";
import { evaluatorCards, writerCards } from "./legacyPerf";
import { listPeople, readState } from "./legacyPeople";

const call = <T,>(path: string, init?: { method?: string; body?: unknown; orgId?: string | null }) => demoRequest<T>(path, init);

describe("Club sample cycle for «شرکت ملی فولاد ایران»", () => {
  it("needs the Center sample first", async () => {
    await expect(runClubSample(call)).rejects.toThrow("نمونه‌کار");
  });

  it("does declaration, evaluation, report cards, improvement projects and sends the declaration, all as «نبی‌اله رازانی»", async () => {
    const center = await runSampleCycle(call, "p-head");
    expect(center.created).toBe(true);
    const r = await runClubSample(call);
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
    // the Club's only output reached the Center (or was refused because the Center already accepted its own copy)
    expect(r.sent || /پذیرفته شده|ارسال مجدد/.test(r.sentNote ?? "")).toBe(true);
    expect((await runClubSample(call)).created).toBe(false);
  });
});
