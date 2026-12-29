import { fillCenterEval360 } from "./sampleEval360";
import type { ReportDoc } from "./report/model";

/** Sample work: one complete assessment cycle for «شرکت ملی فولاد ایران», run through the same API the screens use. */
export type Caller = <T>(path: string, init?: { method?: string; body?: unknown; orgId?: string | null }) => Promise<T>;

export const SAMPLE_ORG = "شرکت ملی فولاد ایران";
export const SAMPLE_LEAD = "نبی‌اله رازانی";
const SAMPLE_PDF = "data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA1OTUgODQyXSAvQ29udGVudHMgNCAwIFIgL1Jlc291cmNlcyA8PCAvRm9udCA8PCAvRjEgNSAwIFIgPj4gPj4gPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0xlbmd0aCAxNDMgPj4Kc3RyZWFtCkJUIC9GMSAyMCBUZiA2MCA3NjAgVGQgKFNhbXBsZSBFeGNlbGxlbmNlIERlY2xhcmF0aW9uKSBUaiAwIC0zMCBUZCAvRjEgMTMgVGYgKEZvdWxhZCBPeGluIEtodXplc3RhbiAtIGRlbW8gZmlsZSBmb3IgdGhlIGFzc2Vzc21lbnQgY3ljbGUpIFRqIEVUCmVuZHN0cmVhbQplbmRvYmoKNSAwIG9iago8PCAvVHlwZSAvRm9udCAvU3VidHlwZSAvVHlwZTEgL0Jhc2VGb250IC9IZWx2ZXRpY2EgPj4KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU4IDAwMDAwIG4gCjAwMDAwMDAxMTUgMDAwMDAgbiAKMDAwMDAwMDI0MSAwMDAwMCBuIAowMDAwMDAwNDM1IDAwMDAwIG4gCnRyYWlsZXIKPDwgL1NpemUgNiAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKNTA1CiUlRU9GCg==";

interface Dir { id: string; userId: string; fullName: string; roles: string[]; isActive: boolean }
interface Proj { id: string; title: string; status: string; result?: { score: number; level: string } }
export interface SampleResult { created: boolean; projectId: string; score?: number; logins: { name: string; role: string; code: string }[] }

const doc = (title: string, lines: string[][]): ReportDoc => ({ title, file: title, blocks: [{ k: "h", level: 1, text: title }, { k: "table", head: ["مورد", "شرح"], rows: lines }] });

/** Creates the organization, its excellence officer, the lead assessor «نبی‌اله رازانی» and the project, then walks it through every step until the final result. Safe to run twice (it stops if the project already exists). */
export async function runSampleCycle(call: Caller, headId: string): Promise<SampleResult> {
  const existing = (await call<Proj[]>("/center/projects")).find((p) => p.title.includes(SAMPLE_ORG));
  if (existing) return { created: false, projectId: existing.id, ...(existing.result ? { score: existing.result.score } : {}), logins: [] };
  const logins: SampleResult["logins"] = [];
  const mk = async (fullName: string, email: string, type: string, roles: string[], roleLabel: string): Promise<Dir> => {
    // a person made earlier (for instance by the multi-year sample) is reused
    const known = (await call<Dir[]>("/center/directory")).find((x) => x.fullName === fullName && x.isActive);
    if (known) {
      for (const roleCode of roles.filter((r) => !known.roles.includes(r))) await call(`/center/directory/${known.id}/roles`, { method: "POST", body: { roleCode, action: "grant" } });
      return { ...known, roles: [...new Set([...known.roles, ...roles])] };
    }
    const p = await call<Dir>("/center/directory", { method: "POST", body: { fullName, email, directoryType: type } });
    for (const roleCode of roles) await call(`/center/directory/${p.id}/roles`, { method: "POST", body: { roleCode, action: "grant" } });
    const c = await call<{ code: string }>(`/center/directory/${p.id}/credentials/issue`, { method: "POST", body: {} });
    logins.push({ name: fullName, role: roleLabel, code: c.code });
    return { ...p, roles };
  };
  const lead = await mk(SAMPLE_LEAD, "nabiollah.razani@example.test", "assessor", ["assessor", "lead_assessor"], "سرارزیاب");
  const officer = await mk(`مسئول تعالی ${SAMPLE_ORG}`, "nisc.officer@example.test", "excellence_officer", ["excellence_officer"], "مسئول تعالی سازمان");
  const dir = await call<Dir[]>("/center/directory");
  const assessors = dir.filter((p) => p.isActive && p.id !== lead.id && p.roles.includes("assessor") && !p.roles.includes("lead_assessor")).slice(0, 3);
  if (assessors.length < 3) throw new Error("برای تیم ارزیابی دست‌کم سه ارزیاب در دایرکتوری لازم است.");

  const org = await call<{ id: string }>("/center/organizations", { method: "POST", body: { displayName: SAMPLE_ORG, code: "ORG-NISC", industry: "فولاد و فلزات", sizeCategory: "large", excellenceOfficerId: officer.userId } });
  const project = await call<{ id: string }>("/center/projects", { method: "POST", body: { organizationId: org.id, title: `ارزیابی تعالی ۱۴۰۵ — ${SAMPLE_ORG}`, leadAssessorId: lead.userId, assessorIds: assessors.map((a) => a.userId) } });

  // 1. the excellence officer uploads the declaration; the Center head accepts it
  const sub = await call<{ id: string }>("/center/submissions/upload", { method: "POST", body: { actorId: officer.id, projectId: project.id, title: `اظهارنامه ${SAMPLE_ORG}`, file: { name: "declaration-nisc.pdf", type: "application/pdf", size: 688, dataUrl: SAMPLE_PDF } } });
  await call(`/center/submissions/${sub.id}/review`, { method: "POST", body: { decision: "accept", actorId: headId } });

  // 2. every member sends the individual-assessment report to the project card
  const scores = [610, 640, 625];
  for (const [i, a] of assessors.entries()) {
    await call(`/center/projects/${project.id}/assessor-reports`, { method: "POST", body: { actorId: a.id, doc: doc(`گزارش ارزیابی — ${a.fullName}`, [["سازمان", SAMPLE_ORG], ["جمع‌بندی", "نقاط قوت و فرصت‌های بهبود بر پایهٔ اظهارنامه"]]), summary: { evalName: SAMPLE_ORG, level: "m", score: scores[i], completion: 100, award: "" } } });
  }
  await call(`/center/projects/${project.id}/assessor-reports`, { method: "POST", body: { actorId: lead.id, doc: doc(`گزارش ارزیابی — ${lead.fullName}`, [["سازمان", SAMPLE_ORG], ["جمع‌بندی", "ارزیابی سرارزیاب"]]), summary: { evalName: SAMPLE_ORG, level: "m", score: 630, completion: 100, award: "" } } });

  // 3. team steps run in parallel
  for (const index of [2, 1, 3, 4, 5, 6]) await call(`/center/projects/${project.id}/steps`, { method: "POST", body: { actorId: lead.id, index, state: "finish" } });

  // 4. the lead assessor evaluates the assessors and sends the evaluation report
  const detail = await call<{ axes: unknown[]; assessors: { userId: string }[] }>(`/center/projects/${project.id}/assessor-eval`);
  const byAssessor = Object.fromEntries(detail.assessors.map((a, i) => [a.userId, { s: detail.axes.map(() => 7 + (i % 3)), ov: 8, note: "همکاری مؤثر و گزارش دقیق" }]));
  await call(`/center/projects/${project.id}/assessor-eval`, { method: "POST", body: { actorId: lead.id, byAssessor, strengths: "تحلیل دقیق شواهد و رعایت زمان‌بندی", submitted: true } });
  await call(`/center/projects/${project.id}/evaluation-report`, { method: "POST", body: { actorId: lead.id, doc: doc(`گزارش ارزشیابی — ${SAMPLE_ORG}`, [["سرارزیاب", lead.fullName], ["نتیجه", "ارزیابان معیارها را مؤثر به‌کار بستند"]]) } });

  await fillCenterEval360(call, project.id, [lead.id, ...assessors.map((a) => a.id)]);

  // 5. the Center head records the final result: the project completes and its award level is known
  const done = await call<{ result: { score: number } }>(`/center/projects/${project.id}/result`, { method: "POST", body: { level: "m", enablers: 360, results: 290, kpPct: 50 } });
  return { created: true, projectId: project.id, score: done.result.score, logins };
}
