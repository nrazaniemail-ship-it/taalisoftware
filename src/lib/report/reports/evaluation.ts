/** Evaluation project reports: feedback report (PDF / Word) and Excel sheet. */
import { CRITERIA, FUNDAMENTAL_CONCEPTS, KEY_INFO_FIELDS, ORDINALS, RESULT_LETTERS, RESULT_SECTIONS } from "../../legacyModel";
import { CRITERION_DESCRIPTIONS, DECL_STEPS } from "../../legacyReportText";
import { awardText, criterionScore, evaluationCompletion, evaluationScore, getAnswers, getEvaluation, subScore, type EvaluationProject } from "../../legacyEval";
import { toFa } from "../../legacyDecl";
import { listPeople, mutateState, readState, ROLE_LABEL } from "../../legacyPeople";
import { readP } from "../../legacySettings";
import type { Block, ReportDoc } from "../model";
import type { Sheet } from "../xlsx";

const pd = (s: string | number) => toFa(String(s));
export interface ReportField { l: string; x: string }
export interface ReportSub { t: string; side?: boolean; f: [string, string][] }
export interface ReportSection { t: string; desc?: string; subs: ReportSub[] }

/** The feedback-report content (same structure as the old `repModel`). */
export function reportModel(id: string): ReportSection[] {
  const r = getAnswers(id), g = (k: string) => (r[k] ?? "").trim(), out: ReportSection[] = [];
  out.push({ t: "اطلاعات کلیدی", subs: KEY_INFO_FIELDS.map(([n], i) => ({ t: n, side: true, f: [["خلاصه", g(`ki.${i}.s`)], ["موارد ابهام", g(`ki.${i}.q`)]] })) });
  out.push({ t: "نقاط تمرکز ارزیابی", subs: [0, 1, 2].map((i) => ({ t: `نقطه تمرکز ${ORDINALS[i]}: ${g(`fp.${i}.t`)}`, f: [["علت انتخاب موضوع فوق به عنوان نقطه تمرکز", g(`fp.${i}.w`)], ["یافته‌های ارزیابی", g(`fp.${i}.f`)]] })) });
  out.push({ t: "خلاصه مدیریتی", subs: [{ t: "", f: [["", g("ms")]] }] });
  out.push({ t: "نکات کلیدی", subs: FUNDAMENTAL_CONCEPTS.map((n, i) => ({ t: n, f: [["", g(`kp.${i}`)]] })) });
  out.push({ t: "معرفی دو مورد از مفاهیم بنیادین برتر", subs: [0, 1].map((i) => ({ t: `${i + 1}) مفهوم بنیادین ${ORDINALS[i]}: ${g(`cn.${i}.n`)}`, f: [["دلایل", g(`cn.${i}.d`)]] })) });
  CRITERIA.forEach((x, c) => out.push({
    t: `معیار ${pd(c + 1)} : ${x.n}`, desc: CRITERION_DESCRIPTIONS[c],
    subs: x.s.map(([n], i) => {
      let t: string, pf: string;
      if (c < 6) { t = `${pd(`${c + 1}-${i + 1}`)} – ${n}`; pf = `${i + 1}-${c + 1}) `; }
      else {
        let q = i, s = 0; while (s < RESULT_SECTIONS.length - 1 && q >= RESULT_SECTIONS[s]![1].length) { q -= RESULT_SECTIONS[s]![1].length; s++; }
        t = `${pd(`7-${s + 1}`)}- ${RESULT_SECTIONS[s]![0]} ${RESULT_LETTERS[q]}- ${RESULT_SECTIONS[s]![1][q]}`; pf = `${s + 1}-7) ${RESULT_LETTERS[q]}- `;
      }
      const k = `su.${c}.${i}.`;
      return { t, f: [[`${pf}نقاط قوت`, g(`${k}s`)], [`${pf}زمینه‌های قابل بهبود`, g(`${k}a`)], [`${pf}موارد قابل بررسی در بازدید`, g(`${k}v`)]] as [string, string][] };
    }),
  }));
  return out;
}

const personLine = (id: string | undefined) => { const q = id ? listPeople().find((z) => z.id === id) : undefined; return q ? `${q.n} (${ROLE_LABEL[q.r ?? "z"]})` : "—"; };
/** «تقسیم کار» rows, or [] when switched off / nobody is assigned. */
export function assignmentRows(o: { asg?: Record<string, string>; asg4?: Record<string, string> }): string[][] {
  const n = Object.values(o.asg ?? {}).filter(Boolean).length, n4 = Object.keys(o.asg4 ?? {}).length;
  if (readP().hd.asg === 0 || (!n && !n4)) return [];
  const steps = o.asg4 ? [0, 1, 2, 3].map((i) => [`گام ${pd(i + 1)}: ${DECL_STEPS[i]![0]}`, personLine(o.asg4![i])]) : [];
  return [...steps, ...CRITERIA.map((x, c) => [`معیار ${pd(c + 1)}: ${x.n}`, personLine((o.asg ?? {})[c])])];
}

function infoBlocks(p: EvaluationProject): Block[] {
  const m = p.lvl === "m", by = p.by || (readState().p as { ev?: string } | undefined)?.ev || "—";
  const out: Block[] = [{ k: "table", labelCol: false, widths: [1.2, 2, 1.2, 2], rows: [["کد پروژه", p.code, "نام پروژه", p.name], ["ارزیاب", by, "تاریخ ارزیابی", p.date], ["درصد تکمیل", `${pd(evaluationCompletion(p))}٪`, "امتیاز", `${pd(Math.round(evaluationScore(p) * 10) / 10)} ${m ? "از ۱،۰۰۰" : "از ۱۰۰"}`], ["سطح / جایزه", awardText(p), "", ""]] }];
  const a = assignmentRows(p);
  if (a.length) out.push({ k: "h", level: 3, text: "تقسیم کار (انجام‌دهندهٔ هر معیار)" }, { k: "table", rows: a, labelCol: true });
  if (m) out.push({ k: "h", level: 3, text: "امتیاز معیارها" }, { k: "table", rows: CRITERIA.map((x, c) => [x.n, `${pd(Math.round(criterionScore(p.id, c) * 10) / 10)} از ${pd(x.w)}`]), labelCol: true, widths: [2, 1] });
  return out;
}

export function evaluationReport(id: string): ReportDoc | null {
  const p = getEvaluation(id); if (!p) return null;
  const blocks: Block[] = infoBlocks(p), model = reportModel(id);
  blocks.push({ k: "h", level: 2, text: "گزارش بازخورد ارزیابی" });
  model.forEach((s) => {
    blocks.push({ k: "h", level: 2, text: s.t });
    if (s.desc) blocks.push({ k: "p", text: s.desc, muted: true });
    s.subs.forEach((u) => {
      if (u.t) blocks.push({ k: "h", level: 3, text: u.t });
      u.f.forEach(([l, x]) => { if (l) blocks.push({ k: "p", text: l, bold: true }); blocks.push({ k: "p", text: x || "—" }); });
    });
  });
  const m = p.lvl === "m";
  const rows: (string | number)[][] = [["کد پروژه", p.code], ["نام پروژه", p.name], ["ارزیاب", p.by || ""], ["تاریخ ارزیابی", p.date], ["درصد تکمیل", evaluationCompletion(p)], ["امتیاز", Math.round(evaluationScore(p) * 10) / 10], ["جایزه", awardText(p)], [], ["معیار", "زیرمعیار", "وزن", "امتیاز"]];
  if (m) CRITERIA.forEach((x, c) => x.s.forEach(([n, w], i) => rows.push([x.n, n, w, Math.round(subScore(p.id, c, i) * 10) / 10])));
  model.forEach((s) => { rows.push([], [s.t]); s.subs.forEach((u) => { if (u.t) rows.push(["", u.t]); u.f.forEach(([l, x]) => rows.push([l, x])); }); });
  const sheets: Sheet[] = [{ name: "ارزیابی", rows, widths: [34, 44, 30, 20] }];
  return { title: "گزارش ارزیابی تعالی", file: `گزارش ارزیابی-${p.code}`, blocks, sheets };
}

/** Evaluator's booklet (Word): cover page + the same content. */
export function evaluationBooklet(id: string): ReportDoc | null {
  const base = evaluationReport(id), p = getEvaluation(id); if (!base || !p) return null;
  const ev = (readState().p as { ev?: string } | undefined)?.ev;
  const cover: Block = { k: "cover", lines: [
    { text: "دوره آموزشی", size: 18, bold: true }, { text: "تربیت ارزیاب جایزه ملی تعالی سازمانی", size: 18, bold: true, gap: 10 }, { text: "بر اساس مدل تعالی سازمانی ویرایش ۱۴۰۴", size: 14 }, { text: p.date, size: 13 },
    { text: "کتابچه ارزیابی", size: 22, bold: true, color: "1F3A8A", gap: 60 }, { text: `نام و نام خانوادگی: ${ev || "(نام و نام خانوادگی خود را وارد کنید)"}`, size: 13 }, { text: `پروژه ارزیابی: ${p.name} · کد ${p.code}`, size: 11 },
  ] };
  const toc: Block[] = [{ k: "h", level: 1, text: "فهرست مطالب" }, ...["اطلاعات کلیدی", "نقاط تمرکز ارزیابی", "خلاصه مدیریتی", "نکات کلیدی", "ارزیابی معیارهای تعالی سازمانی"].map((t) => ({ k: "p", text: t }) as Block), { k: "pagebreak" }];
  return { ...base, title: "کتابچه ارزیابی", file: `کتابچه ارزیابی-${p.code}`, blocks: [cover, ...toc, ...base.blocks] };
}

/** JSON backup of one project (same format the importer reads). */
export function projectBackup(id: string): { name: string; text: string } | null {
  const p = getEvaluation(id); if (!p) return null;
  const s = readState() as unknown as { d?: Record<string, unknown>; ib?: { ev?: string; id: string }[]; ibd?: Record<string, unknown> };
  const o = { taaliProject: 1, project: p, data: s.d?.[id] ?? {}, ib: (s.ib ?? []).filter((b) => b.ev === id).map((b) => ({ b, d: s.ibd?.[b.id] })) };
  return { name: `Taali-پشتیبان_پروژه-${p.code}.json`, text: JSON.stringify(o) };
}

/** Imports a project backup file (JSON made by `projectBackup`); returns the project's name. */
export function importProjectBackup(text: string): string {
  let o: { taaliProject?: number; project?: EvaluationProject; data?: unknown; ib?: { b: { id: string; ev: string }; d?: unknown }[] };
  try { o = JSON.parse(text); } catch { throw new Error("فایل پشتیبان معتبر نیست."); }
  if (!o || !o.taaliProject || !o.project) throw new Error("فایل پشتیبان معتبر نیست.");
  const p = o.project, nid = "p" + Date.now();
  mutateState((s) => {
    const r = s as unknown as { projects?: EvaluationProject[]; d?: Record<string, unknown>; ib?: unknown[]; ibd?: Record<string, unknown>; cur?: string };
    p.id = nid; p.code = `${p.code}-ورودی`;
    (r.projects = r.projects ?? []).push(p);
    (r.d = r.d ?? {})[nid] = o.data ?? { lv: {}, note: {} };
    r.ib = r.ib ?? []; r.ibd = r.ibd ?? {};
    (o.ib ?? []).forEach((z, k) => { const bid = `b${Date.now()}${k}${Math.floor(Math.random() * 999)}`; z.b.id = bid; z.b.ev = nid; r.ib!.push(z.b); r.ibd![bid] = z.d ?? { prj: [] }; });
    r.cur = nid;
  });
  return p.name;
}
