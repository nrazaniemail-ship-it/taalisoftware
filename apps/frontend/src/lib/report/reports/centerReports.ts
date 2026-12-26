import type { Block, ReportDoc } from "../model";
import { toFa } from "../../legacyDecl";

const MAX_ROWS = 400;
const clip = (v: unknown): string => { const t = typeof v === "string" ? v : JSON.stringify(v); return t.length > 400 ? `${t.slice(0, 400)}…` : t; };

/** A readable PDF/print version of a submitted declaration file (its JSON content flattened to «field – value» rows). */
export function payloadReport(title: string, payload: unknown): ReportDoc {
  const rows: string[][] = [];
  const walk = (v: unknown, path: string): void => {
    if (rows.length >= MAX_ROWS) return;
    if (v === null || v === undefined || v === "") return;
    if (Array.isArray(v)) { if (!v.length) return; if (v.every((x) => x === null || typeof x !== "object")) { rows.push([path, clip(v.join("، "))]); return; } v.forEach((x, i) => walk(x, `${path} ${toFa(i + 1)}`)); return; }
    if (typeof v === "object") { for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(x, path ? `${path} › ${k}` : k); return; }
    rows.push([path, clip(v)]);
  };
  walk(payload, "");
  const blocks: Block[] = [{ k: "h", level: 2, text: title }];
  blocks.push(rows.length ? { k: "table", head: ["بخش", "محتوا"], rows, widths: [1, 2] } : { k: "p", text: "محتوایی برای نمایش وجود ندارد.", muted: true });
  if (rows.length >= MAX_ROWS) blocks.push({ k: "p", text: "فهرست کوتاه شده است؛ برای متن کامل فایل JSON را دریافت کنید.", muted: true });
  return { title, file: "declaration", blocks };
}

export interface AssessorEvalDetail {
  title: string; code: string; organizationName: string; leadName: string; updatedAt: string | null;
  axes: { t: string; i: string[] }[];
  assessors: { userId: string; fullName: string }[];
  eval: { byAssessor: Record<string, { s: (number | null)[]; ov: number | null; note: string }>; strengths: string };
}

/** The lead assessor's evaluation of the assessors (axis scores, overall, notes), as a printable report. */
export function assessorEvaluationReport(d: AssessorEvalDetail): ReportDoc {
  const sc = (v: number | null | undefined) => (v === null || v === undefined ? "—" : toFa(v));
  const blocks: Block[] = [
    { k: "table", labelCol: true, widths: [1, 3], rows: [["پروژه", `${d.title} (${d.code})`], ["سازمان", d.organizationName], ["سرارزیاب", d.leadName], ["مقیاس", "۱ (خیلی ضعیف) تا ۱۰ (عالی)"]] },
    { k: "band", text: "امتیاز هر ارزیاب در محورهای ارزشیابی" },
    { k: "table", head: ["محور", ...d.assessors.map((a) => a.fullName)], rows: [
      ...d.axes.map((ax, k) => [`${toFa(k + 1)}. ${ax.t}`, ...d.assessors.map((a) => sc(d.eval.byAssessor[a.userId]?.s[k]))]),
      ["جمع‌بندی نهایی", ...d.assessors.map((a) => sc(d.eval.byAssessor[a.userId]?.ov))],
    ] },
    { k: "band", text: "توضیحات دربارهٔ هر ارزیاب" },
    { k: "table", labelCol: true, widths: [1, 3], rows: d.assessors.map((a) => [a.fullName, d.eval.byAssessor[a.userId]?.note.trim() || "—"]) },
    { k: "band", text: "نقاط قوت و زمینه‌های قابل بهبود تیم ارزیابی" },
    { k: "p", text: d.eval.strengths.trim() || "—" },
  ];
  return { title: `گزارش ارزشیابی ارزیابان — ${d.title}`, file: `evaluation-${d.code}`, blocks, landscape: d.assessors.length > 3 };
}
