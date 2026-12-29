import { describe, expect, it } from "vitest";
import { loadProjectBundle } from "../../../modules/projects";
import { demoRequest } from "../../demoApi";
import { centerProjectFullReport } from "./centerProjectFull";
import { runSampleCycle } from "../../sampleCycle";
import { runClubSample } from "../../clubSampleCycle";
import { listEvaluations } from "../../legacyEval";
import { evaluationReport, projectBackup } from "./evaluation";
import { clubProjectEvReport } from "./clubProjectEv";

const text = (blocks: { k: string }[]) => JSON.stringify(blocks);

describe("full project exports", () => {
  it("Center: the card export holds documents with their content, reports, evaluations and the history", async () => {
    const call = <T,>(path: string, init?: { method?: string; body?: unknown; orgId?: string | null }) => demoRequest<T>(path, init);
    const heads = await demoRequest<{ id: string; roles: string[] }[]>("/center/directory");
    const head = heads.find((x) => x.roles.includes("center_head"))!;
    const res = await runSampleCycle(call, head.id);
    const only = centerProjectFullReport(await loadProjectBundle(null, res.projectId, head.id, "تکمیل‌شده"), "evaluation");
    expect(text(only.blocks).includes("نتایج کلی ارزشیابی ۳۶۰")).toBe(true);
    expect(text(only.blocks).includes("اسناد دریافتی")).toBe(false);
    const doc = centerProjectFullReport(await loadProjectBundle(null, res.projectId, head.id, "تکمیل‌شده"));
    const t = text(doc.blocks);
    for (const needle of ["اسناد دریافتی", "گزارش‌های ارزیابی اعضای تیم", "ارزشیابی ارزیابان توسط سرارزیاب", "نتایج کلی ارزشیابی ۳۶۰", "سوابق ارزشیابی", "نتیجهٔ نهایی", "گام‌های پروژه"]) expect(t.includes(needle)).toBe(true);
    // the Club stage: the full export of the evaluation project carries the extra parts
    const club = await runClubSample(call);
    expect(club.created).toBe(true);
    const ev = listEvaluations().find((e) => !e.name.includes("خودارزیابی قبلی"))!;
    const full = evaluationReport(ev.id)!;
    const ct = text(full.blocks);
    for (const needle of ["امتیاز تفصیلی زیرمعیارها", "نقاط قوت و زمینه‌های قابل بهبود", "سبد پروژه‌های بهبود", "ارزشیابی تیم پروژه"]) expect(ct.includes(needle)).toBe(true);
    expect((full.sheets ?? []).some((s) => s.name === "امتیاز تفصیلی")).toBe(true);
    expect(text(clubProjectEvReport(ev.id)!.blocks).includes("سوابق ارزشیابی")).toBe(true);
    const backup = JSON.parse(projectBackup(ev.id)!.text) as { ev360: { fm: Record<string, unknown>; log: unknown[] } };
    expect(Object.keys(backup.ev360.fm).length).toBe(3);
    expect(backup.ev360.log.length > 0).toBe(true);
  });
});
