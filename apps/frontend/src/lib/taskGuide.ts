/** Tasks shown by the «هدایتگر» box, built from the person's evaluation cards and the reports already received. Pure, so it can be tested. */
export interface GuideCard {
  projectId: string; kind?: string; title: string; status: string; myRole: "head" | "lead_assessor" | "assessor"; open: boolean;
  parts: { lead: "none" | "draft" | "done" | null; peer: "none" | "draft" | "done" | null; survey: "none" | "draft" | "done" | null };
}
export interface GuideReport { received: boolean; evalApplies?: boolean; evalReceived?: boolean }
export interface GuideTask { key: string; projectId: string; projectTitle: string; roleLabel: string; label: string; to: string; done: boolean }
export const GUIDE_TASK_TOTAL = (t: GuideTask[]): number => t.length;

/** `completion` = percent of the assessor's evaluation forms filled per project: «ارزیابی» turns green at 100٪. One task per duty: ارزیابی and گزارش بازخورد for everybody; ارزشیابی ارزیابان (lead) or ارزشیابی همکاران (assessor); نظرسنجی جایزه; and, for the lead, گزارش ارزشیابی. */
export function buildGuideTasks(cards: GuideCard[], reports: Record<string, GuideReport | undefined>, completion?: Record<string, number>): GuideTask[] {
  const out: GuideTask[] = [];
  for (const c of cards) {
    if (c.myRole === "head") continue;
    const lead = c.myRole === "lead_assessor", r = reports[c.projectId], base = { projectId: c.projectId, projectTitle: c.title, roleLabel: lead ? "سرارزیاب" : "ارزیاب" };
    out.push({ ...base, key: `${c.projectId}-assess`, label: "ارزیابی", to: `/assess/${c.projectId}`, done: completion ? (completion[c.projectId] ?? 0) >= 100 : !!r?.received });
    out.push({ ...base, key: `${c.projectId}-feedback`, label: "گزارش بازخورد", to: `/assess/${c.projectId}`, done: !!r?.received });
    if (c.open) {
      if (lead) out.push({ ...base, key: `${c.projectId}-lead`, label: "ارزشیابی ارزیابان", to: `/evaluation/${c.projectId}`, done: c.parts.lead === "done" });
      else out.push({ ...base, key: `${c.projectId}-peer`, label: "ارزشیابی همکاران", to: `/evaluation/${c.projectId}`, done: c.parts.peer === "done" });
      out.push({ ...base, key: `${c.projectId}-survey`, label: "نظرسنجی جایزه", to: `/evaluation/${c.projectId}`, done: c.parts.survey === "done" });
      if (lead) out.push({ ...base, key: `${c.projectId}-evreport`, label: "گزارش ارزشیابی", to: `/evaluation/${c.projectId}`, done: !!r?.evalReceived });
    }
  }
  return out;
}
