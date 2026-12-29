/** Sample work: every member of a Center project hands in the evaluation forms (form 1 for assessors, the award survey for all). */
import type { Caller } from "./sampleCycle";

interface Detail { axes: unknown[]; questions: unknown[]; targets: { userId: string }[]; isLead: boolean }

export async function fillCenterEval360(call: Caller, projectId: string, memberIds: string[], salt = 0): Promise<void> {
  for (const [i, id] of memberIds.entries()) {
    const d = await call<Detail>(`/center/projects/${projectId}/eval360?actorId=${id}`);
    if (!d.isLead) {
      const sc = Object.fromEntries(d.targets.map((t, j) => [t.userId, { s: d.axes.map((_, k) => 6 + ((i + j + k + salt) % 4)), ov: 7 + ((i + j + salt) % 3), sr: 6 + ((i + j + salt) % 4), note: "" }]));
      await call(`/center/projects/${projectId}/eval360/peer`, { method: "POST", body: { actorId: id, sc, cm: [], gen: "تیم هماهنگ و دقیق عمل کرد؛ مستندسازی شواهد قابل بهبود است.", eth: "", submitted: true } });
    }
    const s = d.questions.map((_, k) => 6 + ((i + k + salt) % 5));
    await call(`/center/projects/${projectId}/eval360/survey`, { method: "POST", body: { actorId: id, s, t11: "کوتاه‌تر شدن چرخهٔ بازخورد به سازمان‌ها", y12: "yes", y13: "yes", y14: i % 2 ? "no" : "yes", t15: "آشنایی عمیق‌تر با رویه‌های ارزیابی ملی", nt: "", submitted: true } });
  }
}
