/** Everything a Center project card holds, as one printable report: the file, team, steps, result, received documents with their contents, reports, evaluations and history. */
import { toFa } from "../../legacyDecl";
import { PROJECT_STEP_TITLES, STEP_STATE_LABEL, type StepState } from "../../projectSteps";
import { awardOf } from "../../excellenceRules";
import type { Block, ReportDoc } from "../model";
import { assessorEvaluationReport, payloadReport, type AssessorEvalDetail } from "./centerReports";

export interface ProjectBundle {
  project: {
    id: string; code: string; title: string; status: string; organizationName: string; modelTitle: string; modelVersion: string;
    team: { userId: string; fullName: string; role: string }[]; officer?: { userId: string; fullName: string } | null;
    steps?: StepState[]; progress?: number; result?: { level: "m" | "c"; score: number; enablers?: number; results?: number; kpPct?: number };
  };
  statusLabel: string;
  docs: { id: string; kind: string; title: string; status: string; submittedAt: string; submittedByName: string; reviewNote: string | null; payload: unknown }[];
  reports: { fullName: string; role: string; received: boolean; sentAt: string | null; summary: { evalName?: string; level?: string; score?: number; completion?: number; award?: string } | null }[];
  assessorEval: AssessorEvalDetail | null;
  eval360: {
    axes: { t: string }[]; questions?: string[]; targets: { userId?: string; fullName?: string }[];
    peer?: { sc: Record<string, { s: (number | null)[]; ov: number | null; sr: number | null }>; gen?: string } | null;
    survey?: { s: (number | null)[]; t11?: string; t15?: string; nt?: string } | null;
    results: { rows: { filler: string; target: string; s: (number | null)[]; avg: number; ov: number; sr: number; m2: number; o2: number }[]; targets: { target: string; n: number; s: number[]; avg: number; ov: number; sr: number }[]; surveys: { fullName: string; s?: (number | null)[]; m2: number; o2: number; t11: string; y12?: string; y13?: string; y14?: string; t15: string; nt: string }[]; surveyMean: number; surveyOverall: number } | null;
  } | null;
  log: { at: string; fullName: string; text: string }[];
}

const KIND: Record<string, string> = { statement: "اظهارنامه", assessment: "گزارش ارزیابی میدانی" };
const DOC_STATUS: Record<string, string> = { pending: "در انتظار بررسی", accepted: "پذیرفته‌شده", returned: "برگشت‌خورده" };
const ROLE: Record<string, string> = { lead_assessor: "سرارزیاب", assessor: "ارزیاب" };
const fa = (n: number | string) => toFa(String(n));
const f2 = (v: number) => (v > 0 ? fa(Math.round(v * 100) / 100) : "—");
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleString("fa-IR") : "—");

export function centerProjectFullReport(b: ProjectBundle, scope: "all" | "evaluation" = "all"): ReportDoc {
  if (scope === "evaluation") return evaluationOnly(b);
  const p = b.project, steps = p.steps ?? PROJECT_STEP_TITLES.map(() => "wait" as StepState);
  const lead = p.team.filter((m) => m.role === "lead_assessor").map((m) => m.fullName).join("، ") || "—";
  const blocks: Block[] = [
    { k: "h", level: 2, text: `پرونده کامل پروژه — ${p.title}` },
    { k: "table", labelCol: true, widths: [1, 3], rows: [
      ["کد پروژه", p.code], ["عنوان", p.title], ["سازمان", p.organizationName], ["مدل", `${p.modelTitle} (${p.modelVersion})`], ["وضعیت", b.statusLabel],
      ["پیشرفت", `${fa(p.progress ?? 0)}٪`], ["مسئول تعالی سازمان", p.officer?.fullName ?? "—"], ["سرارزیاب", lead],
      ["ارزیابان", p.team.filter((m) => m.role === "assessor").map((m) => m.fullName).join("، ") || "—"],
    ] },
    { k: "h", level: 3, text: "گام‌های پروژه" },
    { k: "table", head: ["گام", "وضعیت"], rows: PROJECT_STEP_TITLES.map((t, i) => [`${fa(i + 1)}. ${t}`, STEP_STATE_LABEL[steps[i] ?? "wait"]]), widths: [3, 1] },
  ];
  if (p.result) {
    const aw = awardOf(p.result);
    blocks.push({ k: "h", level: 3, text: "نتیجهٔ نهایی" }, { k: "table", labelCol: true, widths: [1, 3], rows: [["سطح", p.result.level === "c" ? "گواهی" : "جایزه"], ["امتیاز", `${fa(p.result.score)} از ${p.result.level === "c" ? "۱۰۰" : "۱۰۰۰"}`], ["نتیجه", aw.label],
      ...(p.result.level === "m" ? [["توانمندسازها", fa(p.result.enablers ?? 0)], ["نتایج", fa(p.result.results ?? 0)], ["درصد نکات کلیدی", `${fa(p.result.kpPct ?? 0)}٪`]] : [])] });
  }

  blocks.push({ k: "h", level: 2, text: "اسناد دریافتی" });
  if (!b.docs.length) blocks.push({ k: "p", text: "سندی دریافت نشده است.", muted: true });
  else blocks.push({ k: "table", head: ["نوع", "عنوان", "وضعیت", "ارسال‌کننده", "زمان ارسال", "توضیح"], rows: b.docs.map((d) => [KIND[d.kind] ?? d.kind, d.title, DOC_STATUS[d.status] ?? d.status, d.submittedByName, date(d.submittedAt), d.reviewNote || "—"]) });
  for (const d of b.docs) {
    if (d.payload === null || d.payload === undefined) continue;
    blocks.push({ k: "h", level: 3, text: `محتوای ${KIND[d.kind] ?? d.kind}: ${d.title}` });
    blocks.push(...payloadReport(d.title, d.payload).blocks.filter((x) => x.k !== "h"));
  }

  blocks.push({ k: "h", level: 2, text: "گزارش‌های ارزیابی اعضای تیم" });
  blocks.push({ k: "table", head: ["عضو تیم", "نقش", "دریافت", "زمان", "امتیاز", "تکمیل", "نتیجه"], rows: b.reports.map((r) => [r.fullName, ROLE[r.role] ?? r.role, r.received ? "دریافت شد" : "—", date(r.sentAt), r.summary?.score ? fa(r.summary.score) : "—", r.summary ? `${fa(r.summary.completion ?? 0)}٪` : "—", r.summary?.award || "—"]) });

  if (b.assessorEval) blocks.push({ k: "h", level: 2, text: "ارزشیابی ارزیابان توسط سرارزیاب" }, ...assessorEvaluationReport(b.assessorEval).blocks);

  if (b.eval360?.results) {
    const r = b.eval360.results, T = b.eval360.axes;
    blocks.push({ k: "h", level: 2, text: "نتایج کلی ارزشیابی ۳۶۰ و نظرسنجی جایزه" });
    if (r.targets.length) blocks.push({ k: "table", head: ["ارزیاب", "تعداد فرم", ...T.map((_, k) => `محور ${fa(k + 1)}`), "میانگین", "جمع‌بندی", "ارشدی"], rows: r.targets.map((t) => [t.target, fa(t.n), ...t.s.map(f2), f2(t.avg), f2(t.ov), f2(t.sr)]) });
    if (r.rows.length) blocks.push({ k: "table", head: ["تکمیل‌کننده", "ارزیابی‌شونده", "میانگین", "جمع‌بندی", "ارشدی"], rows: r.rows.map((x) => [x.filler, x.target, f2(x.avg), f2(x.ov), f2(x.sr)]) });
    if (r.surveys.length) {
      blocks.push({ k: "p", text: `نظرسنجی جایزه — میانگین رضایت ${f2(r.surveyMean)} · رضایت کلی ${f2(r.surveyOverall)}`, bold: true });
      blocks.push({ k: "table", head: ["پاسخ‌دهنده", "میانگین رضایت", "نظر کلی", "پیشنهادها", "ارزش افزوده", "نظرات"], rows: r.surveys.map((x) => [x.fullName, f2(x.m2), f2(x.o2), x.t11 || "—", x.t15 || "—", x.nt || "—"]) });
    }
  }
  if (b.log.length) blocks.push({ k: "h", level: 2, text: "سوابق ارزشیابی" }, { k: "table", head: ["زمان", "فرد", "عملیات"], rows: b.log.map((x) => [date(x.at), x.fullName, x.text]) });
  return { title: `پرونده کامل پروژه ${p.code}`, file: `پرونده-پروژه-${p.code}`, blocks, landscape: true };
}

/** The evaluation (ارزشیابی) space of one project: the person's own forms, the lead's evaluation, the overall results (head) and the history. */
function evaluationOnly(b: ProjectBundle): ReportDoc {
  const p = b.project;
  const blocks: Block[] = [
    { k: "h", level: 2, text: `ارزشیابی پروژه — ${p.title}` },
    { k: "table", labelCol: true, widths: [1, 3], rows: [["کد پروژه", p.code], ["سازمان", p.organizationName], ["وضعیت", b.statusLabel], ["سرارزیاب", p.team.filter((m) => m.role === "lead_assessor").map((m) => m.fullName).join("، ") || "—"], ["ارزیابان", p.team.filter((m) => m.role === "assessor").map((m) => m.fullName).join("، ") || "—"]] },
  ];
  const e = b.eval360;
  if (e?.peer && Object.keys(e.peer.sc).length) {
    const name = (id: string) => e.targets.find((t) => t.userId === id)?.fullName ?? id;
    blocks.push({ k: "h", level: 3, text: "فرم ۱ — ارزشیابی همکاران (فرم من)" });
    blocks.push({ k: "table", head: ["ارزیابی‌شونده", ...e.axes.map((_, k) => `محور ${fa(k + 1)}`), "جمع‌بندی", "ارشدی"], rows: Object.entries(e.peer.sc).map(([id, x]) => [name(id), ...e.axes.map((_, k) => x.s[k] ? fa(x.s[k]!) : "—"), x.ov ? fa(x.ov) : "—", x.sr ? fa(x.sr) : "—"]) });
    blocks.push({ k: "p", muted: true, text: e.axes.map((a, k) => `${fa(k + 1)}- ${a.t}`).join(" · ") });
    if (e.peer.gen) blocks.push({ k: "p", text: `نظرات تکمیلی: ${e.peer.gen}` });
  }
  if (e?.survey && e.questions) {
    const q = e.questions, sv = e.survey;
    blocks.push({ k: "h", level: 3, text: "فرم ۲ — نظرسنجی جایزه (فرم من)" });
    blocks.push({ k: "table", head: ["پرسش", "امتیاز"], widths: [5, 1], rows: q.map((t, i) => [`${fa(i + 1)}- ${t}`, sv.s[i] ? fa(sv.s[i]!) : "—"]) });
    if (sv.t11) blocks.push({ k: "p", text: `پیشنهادها: ${sv.t11}` });
    if (sv.t15) blocks.push({ k: "p", text: `ارزش افزوده: ${sv.t15}` });
  }
  if (b.assessorEval) blocks.push({ k: "h", level: 3, text: "ارزشیابی ارزیابان توسط سرارزیاب" }, ...assessorEvaluationReport(b.assessorEval).blocks);
  const full = centerProjectFullReport(b, "all").blocks, from = full.findIndex((x) => x.k === "h" && x.text.startsWith("نتایج کلی ارزشیابی"));
  if (from >= 0) blocks.push(...full.slice(from));
  else if (b.log.length) blocks.push({ k: "h", level: 3, text: "سوابق ارزشیابی" }, { k: "table", head: ["زمان", "فرد", "عملیات"], rows: b.log.map((x) => [date(x.at), x.fullName, x.text]) });
  return { title: `ارزشیابی پروژه ${p.code}`, file: `ارزشیابی-${p.code}`, blocks, landscape: true };
}
