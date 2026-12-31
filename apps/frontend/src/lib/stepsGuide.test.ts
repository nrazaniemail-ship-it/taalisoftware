import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import { buildGuideTasks, type GuideCard } from "./taskGuide";
import { stepStates } from "./projectSteps";

interface Proj { id: string; steps: string[]; eval360: { done: number; total: number }; progress: number }
const card = (over: Partial<GuideCard>): GuideCard => ({ projectId: "p", title: "پروژه", status: "assessment_in_progress", myRole: "assessor", open: true, parts: { lead: null, peer: "none", survey: "none" }, ...over });

describe("nine project steps, role label, guide", () => {
  it("projects carry nine steps and the 360° counts", async () => {
    const list = await demoRequest<Proj[]>("/center/projects");
    expect(list.length > 0).toBe(true);
    for (const p of list) { expect(p.steps.length).toBe(10); expect(p.eval360.total >= 0).toBe(true); }
    expect(stepStates("completed", undefined, "finish", "finish").every((x) => x === "finish")).toBe(true);
  });
  it("granting «مسئول تعالی سازمان» gives the default password and a profile of that type too", async () => {
    const made = await demoRequest<{ id: string; roles: string[]; credentialStatus: string }>("/center/directory", { method: "POST", body: { fullName: "مسئول آزمایشی", email: "of@example.test", directoryType: "excellence_officer" } });
    expect(made.roles.includes("excellence_officer")).toBe(true);
    expect(made.credentialStatus).toBe("temporary");
    const p2 = await demoRequest<{ id: string }>("/center/directory", { method: "POST", body: { fullName: "فرد دیگر", email: "ot@example.test", directoryType: "assessor" } });
    const r = await demoRequest<{ roles: string[]; credentialStatus: string }>(`/center/directory/${p2.id}/roles`, { method: "POST", body: { roleCode: "excellence_officer", action: "grant" } });
    expect(r.roles.includes("excellence_officer")).toBe(true);
    expect(r.credentialStatus).toBe("temporary");
  });
  it("builds guide tasks per role and marks the done ones", () => {
    const peer = buildGuideTasks([card({})], { p: { received: true } });
    expect(peer.map((t) => t.label).join()).toBe("ارزیابی,گزارش بازخورد,ارزشیابی همکاران,نظرسنجی جایزه");
    expect(peer.filter((t) => t.done).length).toBe(2);
    const lead = buildGuideTasks([card({ myRole: "lead_assessor", parts: { lead: "done", peer: null, survey: "done" } })], { p: { received: true, evalReceived: false } });
    expect(lead.map((t) => t.label).join()).toBe("ارزیابی,گزارش بازخورد,ارزشیابی ارزیابان,نظرسنجی جایزه,گزارش ارزشیابی");
    expect(lead.filter((t) => t.done).length).toBe(4);
    expect(buildGuideTasks([card({ myRole: "head" })], {}).length).toBe(0);
    expect(buildGuideTasks([card({ open: false })], {}).map((t) => t.label).join()).toBe("ارزیابی,گزارش بازخورد");
  });
});

describe("هدایتگر — سبز شدن «ارزیابی» با درصد تکمیل فرم‌ها", () => {
  it("ارزیابی فقط با ۱۰۰٪ تکمیل سبز می‌شود، نه با دریافت گزارش", () => {
    const at = (pct: number) => buildGuideTasks([card({})], { p: { received: true } }, { p: pct }).find((t) => t.label === "ارزیابی")!.done;
    expect(at(60)).toBe(false);
    expect(at(100)).toBe(true);
    expect(buildGuideTasks([card({})], { p: { received: true } }, { p: 60 }).find((t) => t.label === "گزارش بازخورد")!.done).toBe(true);
  });
});
