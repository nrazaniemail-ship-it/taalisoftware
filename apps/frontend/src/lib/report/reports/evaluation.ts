/** Evaluation project reports: feedback report (PDF / Word) and Excel sheet. */
import { CRITERIA, FUNDAMENTAL_CONCEPTS, KEY_INFO_FIELDS, ORDINALS, RESULT_LETTERS, RESULT_SECTIONS } from "../../legacyModel";
import { CRITERION_DESCRIPTIONS, DECL_STEPS } from "../../legacyReportText";
import { awardText, criterionScore, evaluationCompletion, evaluationScore, getAnswers, getEvaluation, getFeedback, getNote, listScoreSets, setSubScore, subCode, subScore, type EvaluationProject } from "../../legacyEval";
import { listBaskets, listManagers, listProjects, subLabel } from "../../legacyBasket";
import { listDeclarations } from "../../legacyDecl";
import * as V from "../../legacyEv360";
import { canSeeProjectResults, projectLead, projectResults, projectTeam } from "../../legacyProjEv360";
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
  const extra = fullProjectContent(p);
  blocks.push(...extra.blocks); sheets.push(...extra.sheets);
  return { title: "گزارش ارزیابی تعالی", file: `گزارش ارزیابی-${p.code}`, blocks, sheets };
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const f2 = (v: number) => (v > 0 ? pd(Math.round(v * 100) / 100) : "—");
/** Everything else the project holds: score sets, evidence, feedback lists, improvement projects, the evaluation (ارزشیابی) and its history. */
function fullProjectContent(p: EvaluationProject): { blocks: Block[]; sheets: Sheet[] } {
  const blocks: Block[] = [], sheets: Sheet[] = [];
  const sets = listScoreSets(p.id), m = p.lvl === "m";
  const decl = p.dz ? listDeclarations().find((d) => d.id === p.dz) : undefined;
  if (decl) blocks.push({ k: "p", text: `اظهارنامهٔ مبنا: ${(decl as { name?: string }).name ?? p.dz}`, muted: true });

  if (m) {
    blocks.push({ k: "h", level: 2, text: "امتیاز تفصیلی زیرمعیارها" });
    const head = ["زیرمعیار", "وزن", ...sets.map((x) => x.name)];
    const rowsT: string[][] = [], rowsX: (string | number)[][] = [head];
    CRITERIA.forEach((x, c) => x.s.forEach(([n, w], i) => {
      rowsT.push([`${pd(subCode(c, i))} ${n}`, pd(w), ...sets.map((z) => pd(r1(setSubScore(p.id, z.key, c, i))))]);
      rowsX.push([`${subCode(c, i)} ${n}`, w, ...sets.map((z) => r1(setSubScore(p.id, z.key, c, i)))]);
    }));
    blocks.push({ k: "table", head, rows: rowsT });
    sheets.push({ name: "امتیاز تفصیلی", rows: rowsX, widths: [50, 8, ...sets.map(() => 18)] });
    const ev: string[][] = [];
    CRITERIA.forEach((x, c) => x.s.forEach(([n], i) => { const t = getNote(p.id, `${c}.${i}`).trim(); if (t) ev.push([`${pd(subCode(c, i))} ${n}`, t]); }));
    if (ev.length) { blocks.push({ k: "h", level: 2, text: "شواهد ثبت‌شده برای زیرمعیارها" }, { k: "table", head: ["زیرمعیار", "شواهد"], rows: ev, widths: [1, 2] }); sheets.push({ name: "شواهد", rows: [["زیرمعیار", "شواهد"], ...ev], widths: [50, 80] }); }
  }

  const fb = getFeedback(p.id);
  if (fb.s.length || fb.a.length) {
    blocks.push({ k: "h", level: 2, text: "نقاط قوت و زمینه‌های قابل بهبود" });
    const rowsF = [...fb.s.map((x) => ["نقطه قوت", x.t, x.k ? subLabel(x.k) || x.k : "—"]), ...fb.a.map((x) => ["زمینه بهبود", x.t, x.k ? subLabel(x.k) || x.k : "—"])];
    blocks.push({ k: "table", head: ["نوع", "شرح", "زیرمعیار مرتبط"], rows: rowsF, widths: [1, 4, 2] });
    sheets.push({ name: "نقاط قوت و بهبود", rows: [["نوع", "شرح", "زیرمعیار مرتبط"], ...rowsF], widths: [14, 70, 40] });
  }

  const mgr = (id: string) => listManagers().find((x) => x.id === id)?.name ?? "—";
  const baskets = listBaskets().filter((b) => b.ev === p.id);
  if (baskets.length) {
    blocks.push({ k: "h", level: 2, text: "سبد پروژه‌های بهبود" });
    const rowsB: (string | number)[][] = [["سبد", "کد پروژه", "نام پروژه بهبود", "زیرمعیار", "متولی", "هدف", "شروع", "پایان", "پیشرفت برنامه‌ای", "پیشرفت فیزیکی", "فعالیت‌ها"]];
    baskets.forEach((b) => {
      blocks.push({ k: "h", level: 3, text: `${b.name} (${b.code})` });
      const l = listProjects(b.id);
      blocks.push({ k: "table", head: ["کد", "نام", "زیرمعیار", "متولی", "بازهٔ اجرا", "پیشرفت برنامه‌ای / فیزیکی"], rows: l.map((x) => [x.code, x.name, subLabel(x.sub) || "—", mgr(x.mgr), `${x.start || "—"} تا ${x.end || "—"}`, `${pd(+x.pp || 0)}٪ / ${pd(+x.pf || 0)}٪`]) });
      l.forEach((x) => { if (x.goal) blocks.push({ k: "p", text: `${x.code}: ${x.goal}`, muted: true }); rowsB.push([b.name, x.code, x.name, subLabel(x.sub), mgr(x.mgr), x.goal ?? "", x.start ?? "", x.end ?? "", +x.pp || 0, +x.pf || 0, (x.acts ?? []).map((a) => `${a.t} (${a.w}%)`).join("؛ ")]); });
    });
    sheets.push({ name: "پروژه‌های بهبود", rows: rowsB, widths: [24, 16, 36, 30, 20, 40, 12, 12, 12, 12, 60] });
  }

  // ارزشیابی (360° forms and the survey) of the team of this project
  const team = projectTeam(p), me = V.currentMember();
  if (team.length) {
    blocks.push({ k: "h", level: 2, text: "ارزشیابی تیم پروژه" });
    blocks.push({ k: "table", head: ["عضو تیم", "نقش", "فرم ۱", "فرم ۲ (نظرسنجی)"], rows: team.map((x) => [x.n, x.id === projectLead(p)?.id ? "سرارزیاب" : ROLE_LABEL[x.r], V.submittedAt(p.id, x.n, "f1") ? "ثبت نهایی" : "—", V.submittedAt(p.id, x.n, "f2") ? "ثبت نهایی" : "—"]) });
    if (canSeeProjectResults(me)) {
      const res = projectResults(p), T = V.axes();
      if (res.aggregate.length) {
        blocks.push({ k: "table", head: ["ارزیاب", "تعداد فرم", ...T.map((_, k) => `محور ${pd(k + 1)}`), "میانگین", "جمع‌بندی", "ارشدی"], rows: res.aggregate.map((a) => [a.en, pd(a.n), ...a.s.map(f2), f2(a.avg), f2(a.ov), f2(a.sr)]) });
        sheets.push({ name: "ارزشیابی", rows: [["تکمیل‌کننده", "ارزیابی‌شونده", ...T.map((x) => x.t), "میانگین", "جمع‌بندی", "ارشدی", "رضایت", "نظر کلی"], ...res.rows.map((r) => [r.fl, r.en, ...r.s, +r.avg.toFixed(2), r.ov, r.sr, +r.m2.toFixed(2), r.o2])], widths: [22, 22, ...T.map(() => 14), 12, 12, 12, 12, 12] });
      }
      if (res.form2.length) blocks.push({ k: "table", head: ["پاسخ‌دهنده", "میانگین رضایت", "نظر کلی", "پیشنهادها", "ارزش افزوده"], rows: res.form2.map((x) => [x.fl, f2(x.m2), f2(x.o2), x.g.t11 || "—", x.g.t15 || "—"]) });
    }
    const log = V.getLog(p.id);
    if (log.length) {
      blocks.push({ k: "h", level: 3, text: "سوابق ارزشیابی" }, { k: "table", head: ["زمان", "فرد", "عملیات"], rows: log.map((x) => [new Date(x.at).toLocaleString("fa-IR"), x.name, x.text]) });
      sheets.push({ name: "سوابق ارزشیابی", rows: [["زمان", "فرد", "عملیات"], ...log.map((x) => [new Date(x.at).toLocaleString("fa-IR"), x.name, x.text])], widths: [24, 24, 70] });
    }
  }
  return { blocks, sheets };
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
  const e3 = (s as unknown as { ev3?: { fm?: Record<string, unknown>; log?: Record<string, unknown> } }).ev3;
  const o = { taaliProject: 1, project: p, data: s.d?.[id] ?? {}, ev360: { fm: e3?.fm?.[id] ?? {}, log: e3?.log?.[id] ?? [] }, ib: (s.ib ?? []).filter((b) => b.ev === id).map((b) => ({ b, d: s.ibd?.[b.id] })) };
  return { name: `Taali-پشتیبان_پروژه-${p.code}.json`, text: JSON.stringify(o) };
}

/** Imports a project backup file (JSON made by `projectBackup`); returns the project's name. */
export function importProjectBackup(text: string): string {
  let o: { taaliProject?: number; project?: EvaluationProject; data?: unknown; ev360?: { fm?: unknown; log?: unknown }; ib?: { b: { id: string; ev: string }; d?: unknown }[] };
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
    const x = s as unknown as { ev3?: { list: unknown[]; seq: number; fm: Record<string, unknown>; log?: Record<string, unknown> } };
    if (o.ev360 && (o.ev360.fm && Object.keys(o.ev360.fm as object).length || (o.ev360.log as unknown[] | undefined)?.length)) {
      x.ev3 = x.ev3 ?? { list: [], seq: 0, fm: {} };
      x.ev3.fm[nid] = o.ev360.fm ?? {}; (x.ev3.log = x.ev3.log ?? {})[nid] = (o.ev360.log as unknown[]) ?? [];
    }
  });
  return p.name;
}
