/**
 * Evaluation projects (پروژه‌های ارزیابی) of the old app: registration, scoring and progress.
 * Same «taali2» storage as the old app; the scoring rules are a port of its `tot/eqx/aw/stp/comp`.
 */
import { CRITERIA } from "./legacyModel";
import { listPeople, mutateState, readState } from "./legacyPeople";
import { myLevel, persianDate } from "./legacyDecl";

export type EvalLevel = "m" | "c";
export interface EvaluationProject {
  id: string; code: string; name: string; date: string; by?: string; lvl: EvalLevel; cs?: number; open?: number; s1?: number;
  own?: string; ol?: number; asg?: Record<string, string>; asg4?: Record<string, string>; dz?: string;
}
interface EvalData { lv?: Record<string, number[]>; rp?: Record<string, string>; note?: Record<string, string> }
type Raw = Record<string, unknown> & { projects?: EvaluationProject[]; d?: Record<string, EvalData>; cur?: string; seq?: number; p?: { me?: string } };
type MutState = Parameters<Parameters<typeof mutateState>[0]>[0];

const ROLE_LEVEL: Record<string, number> = { z: 1, e: 2, h: 3 };
const LV = [0, 25, 50, 75, 100];
const raw = () => readState() as Raw;
const rawOf = (s: MutState) => s as unknown as Raw;
const year = () => new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", { year: "numeric" }).format(new Date()).replace(/\D/g, "");
const elementCount = (c: number) => (c === 6 ? 2 : 3);

/* ---------- list / CRUD ---------- */
const me = () => listPeople().find((x) => x.id === raw().p?.me) ?? null;
/** Evaluation projects the signed-in person may see (same rule as the old `vis`). */
export function listEvaluations(): EvaluationProject[] {
  const all = (raw().projects ?? []).filter((x) => x && typeof x === "object");
  const m = me();
  if (!m || myLevel() >= 3) return all;
  const mine = (o?: Record<string, string>) => Object.values(o ?? {}).includes(m.id);
  return all.filter((x) => !x.own || x.own === m.id || (x.ol ?? 0) < myLevel() || mine(x.asg) || mine(x.asg4));
}
export const getEvaluation = (id: string): EvaluationProject | null => listEvaluations().find((p) => p.id === id) ?? null;
export function currentEvaluation(): EvaluationProject | null { const r = raw(); return (r.projects ?? []).find((p) => p.id === r.cur) ?? null; }
export const selectEvaluation = (id: string): void => mutateState((s) => { rawOf(s).cur = id; });

export function createEvaluation(input: { name: string; by: string }): string {
  const name = input.name.trim();
  if (!name) throw new Error("نام پروژه ارزیابی را وارد کنید.");
  let id = "";
  mutateState((s) => {
    const r = rawOf(s), m = s.people.find((x) => x.id === s.p.me);
    const lvl = s.people.some((x) => x.r === "h") ? (m ? ROLE_LEVEL[m.r] ?? 1 : 0) : 3;
    const asg: Record<string, string> = {}, asg4: Record<string, string> = {};
    if (m && lvl < 3) { for (let c = 0; c < 7; c++) asg[c] = m.id; for (let c = 0; c < 4; c++) asg4[c] = m.id; }
    r.projects = r.projects ?? [];
    r.seq = (Number(r.seq) || 0) + 1;
    id = "p" + Date.now() + Math.floor(Math.random() * 1000).toString(36);
    r.projects.push({ id, ...(m ? { own: m.id, ol: ROLE_LEVEL[m.r] ?? 1 } : {}), asg, asg4, code: `EP-${year()}-${String(r.seq).padStart(3, "0")}`, name, by: input.by.trim(), date: persianDate(), open: 1, lvl: "m", cs: 0, file: null, focus: [] } as EvaluationProject);
    r.cur = id;
  });
  return id;
}
export function updateEvaluation(id: string, patch: { name?: string; date?: string; by?: string; lvl?: EvalLevel }): void {
  mutateState((s) => {
    const p = (rawOf(s).projects ?? []).find((x) => x.id === id);
    if (!p) return;
    if (patch.name?.trim()) p.name = patch.name.trim();
    if (patch.date?.trim()) p.date = patch.date.trim();
    if (patch.by !== undefined) p.by = patch.by.trim();
    if (patch.lvl === "m" || patch.lvl === "c") p.lvl = patch.lvl;
  });
}
export const toggleEvaluationOpen = (id: string): void => mutateState((s) => { const p = (rawOf(s).projects ?? []).find((x) => x.id === id); if (p) p.open = p.open === 0 ? 1 : 0; });
export function removeEvaluation(id: string): void {
  mutateState((s) => {
    const r = rawOf(s);
    r.projects = (r.projects ?? []).filter((x) => x.id !== id);
    if (r.d) delete r.d[id];
    r.cur = r.projects[0]?.id ?? "";
  });
}
export function setCommitmentScore(id: string, v: number): void {
  mutateState((s) => { const p = (rawOf(s).projects ?? []).find((x) => x.id === id); if (p) p.cs = Math.min(100, Math.max(0, Number(v) || 0)); });
}
/** which = "asg4" (steps 1-4) or "asg" (the 7 criteria of step 5). personId "" clears. */
export function setEvalAssignee(id: string, which: "asg" | "asg4", index: number, personId: string): void {
  mutateState((s) => {
    const p = (rawOf(s).projects ?? []).find((x) => x.id === id);
    if (!p) return;
    const m = (p[which] = p[which] ?? {});
    if (personId) m[index] = personId; else delete m[index];
  });
}
export function canWorkOnStep(p: EvaluationProject, i: number): boolean {
  if (myLevel() >= 3) return true;
  const m = me();
  return !!m && (p.asg4 ?? {})[i] === m.id;
}
export function canWorkOnAnyCriterion(p: EvaluationProject): boolean {
  if (myLevel() >= 3) return true;
  const m = me();
  return !!m && Object.values(p.asg ?? {}).includes(m.id);
}

/* ---------- scoring (model of 1000 points) ---------- */
const levels = (id: string, c: number, i: number) => (raw().d?.[id]?.lv?.[`${c}.${i}`] ?? [0, 0, 0]).slice(0, elementCount(c));
export function subScore(id: string, c: number, i: number): number {
  const a = levels(id, c, i);
  return (a.reduce((x, y) => x + (LV[y] ?? 0), 0) / a.length / 100) * CRITERIA[c]!.s[i]![1];
}
export const criterionScore = (id: string, c: number): number => CRITERIA[c]!.s.reduce((t, _, i) => t + subScore(id, c, i), 0);
export const totalScore = (id: string): number => CRITERIA.reduce((t, _, c) => t + criterionScore(id, c), 0);
/** [scored subcriteria, all subcriteria] */
export function scoringProgress(id: string): [number, number] {
  let d = 0, a = 0;
  CRITERIA.forEach((x, c) => x.s.forEach((_, i) => { a++; if (levels(id, c, i).some((v) => v > 0)) d++; }));
  return [d, a];
}
export const evaluationScore = (p: EvaluationProject): number => (p.lvl === "c" ? p.cs || 0 : totalScore(p.id));

export interface Balance { E: number; R: number; T: number; diff: number; lim: number; ok: boolean; kp: number; mx: number; pct: number }
export function balance(id: string): Balance {
  const sc = (c: number, i: number) => subScore(id, c, i), cs = (c: number) => criterionScore(id, c);
  const E = [0, 1, 2, 3, 4, 5].reduce((t, c) => t + cs(c), 0), R = cs(6), T = E + R, diff = Math.abs(E - R), lim = T * 0.2;
  const kp = cs(5) + sc(6, 0) + sc(6, 1) + sc(6, 9) + sc(6, 10);
  const mx = CRITERIA[5]!.w + CRITERIA[6]!.s[0]![1] + CRITERIA[6]!.s[1]![1] + CRITERIA[6]!.s[9]![1] + CRITERIA[6]!.s[10]![1];
  return { E, R, T, diff, lim, ok: diff <= lim + 1e-9, kp, mx, pct: (kp / mx) * 100 };
}
const faD = (n: number) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);
/** Award text, same decision rules as the old `aw`. */
export function awardText(p: EvaluationProject): string {
  const s = evaluationScore(p), k = Math.min(5, Math.floor((s - 201) / 50));
  if (p.lvl === "c") return s >= 60 ? "🎖️ گواهی تعهد به تعالی" : "📄 گواهی حضور";
  const stars = Math.max(1, Math.min(5, k));
  const st = `${"⭐".repeat(stars)} تقدیرنامه ${faD(stars)} ستاره`;
  let l = s >= 701 ? 3 : s >= 601 ? 2 : s >= 501 ? 1 : 0;
  if (l) {
    const q = balance(p.id);
    if (!q.ok) return `${st} (عدم تعادل: تندیس تعلق نمی‌گیرد)`;
    if (l === 3 && q.pct < 51) l = q.pct >= 41 ? 2 : 0; else if (l < 3 && q.pct < 41) l = 0;
    if (!l) return `${st} (امتیاز فرایندها و نتایج مشتری و کلیدی کمتر از ۴۱٪)`;
    if (l !== (s >= 701 ? 3 : s >= 601 ? 2 : 1)) return `${l === 2 ? "🥈 تندیس سیمین" : "💎 تندیس بلورین"} (تعدیل‌شده: امتیاز فرایندها و نتایج مشتری و کلیدی)`;
  }
  return l === 3 ? "🥇 تندیس زرین*" : l === 2 ? "🥈 تندیس سیمین" : l === 1 ? "💎 تندیس بلورین" : s >= 251 ? st : "کمتر از حد نصاب تقدیرنامه (۲۵۱)";
}

/* ---------- progress of the 5 steps ---------- */
export function stepProgress(p: EvaluationProject): number[] {
  const rp = raw().d?.[p.id]?.rp ?? {};
  const g = (k: string) => String(rp[k] ?? "").trim();
  let a = 0, m = 0;
  for (let i = 0; i < 6; i++) if (g(`ki.${i}.s`)) a++;
  for (let i = 0; i < 10; i++) if (g(`kp.${i}`)) m++;
  [0, 1].forEach((i) => { if (g(`cn.${i}.n`)) m++; });
  const b = [0, 1, 2].filter((i) => g(`fp.${i}.w`)).length / 3;
  const [sd, sa] = p.lvl === "m" ? scoringProgress(p.id) : [(p.cs ?? 0) > 0 ? 1 : 0, 1];
  return [a / 6, b, g("ms") ? 1 : 0, m / 12, sd / sa];
}
export const evaluationCompletion = (p: EvaluationProject): number => { const v = stepProgress(p); return Math.round((v.reduce((t, x) => t + x, 0) / v.length) * 100); };

/** Step metadata: title, hint, legacy section name. */
export const EVAL_STEPS: { title: string; hint: string; section: string; icon: string }[] = [
  { title: "اطلاعات کلیدی", hint: "قبل از ارزیابی انفرادی: با مطالعه بخش اطلاعات کلیدی اظهارنامه، درک اولیه خود از سازمان و موارد ابهام را در شش سرفصل ثبت کنید.", section: "ki", icon: "🗝️" },
  { title: "نقاط تمرکز ارزیابی", hint: "قبل از ارزیابی انفرادی: سه نقطه تمرکز و علت انتخاب آن‌ها را بنویسید؛ پس از ارزیابی، یافته‌ها را تکمیل کنید.", section: "fp", icon: "🎯" },
  { title: "خلاصه مدیریتی", hint: "پس از اتمام ارزیابی تیمی نوشته می‌شود.", section: "ms", icon: "🧾" },
  { title: "نکات کلیدی", hint: "پس از اتمام ارزیابی انفرادی: نکات کلیدی هر مفهوم بنیادین و معرفی دو مفهوم بنیادین برتر با دلایل.", section: "kp", icon: "💡" },
  { title: "ارزیابی معیارهای تعالی سازمانی", hint: "امتیازدهی و ثبت نقاط قوت، زمینه‌های قابل بهبود و موارد قابل بررسی در بازدید برای هر زیرمعیار.", section: "assess", icon: "📄" },
];

/** Where the evaluation takes its declaration from: "d" = an existing declaration, "u" = an uploaded file. */
export const sourceMode = (p: EvaluationProject & { s1m?: string; file?: unknown }): "d" | "u" => (p.s1m === "d" || p.s1m === "u" ? p.s1m : p.file ? "u" : ((raw().decl as unknown[] | undefined)?.length ? "d" : "u"));
export function setSourceMode(id: string, mode: "d" | "u"): void { mutateState((s) => { const p = (rawOf(s).projects ?? []).find((x) => x.id === id) as (EvaluationProject & { s1m?: string }) | undefined; if (p) p.s1m = mode; }); }
export function setSourceDeclaration(id: string, declId: string): void { mutateState((s) => { const p = (rawOf(s).projects ?? []).find((x) => x.id === id); if (p) p.dz = declId; }); }

/* ---------- free-text answers of the evaluation steps (S.d[id].rp) ---------- */
export const getAnswers = (id: string): Record<string, string> => ({ ...(raw().d?.[id]?.rp ?? {}) });
export function setAnswer(id: string, key: string, value: string): void {
  mutateState((s) => {
    const r = rawOf(s);
    r.d = r.d ?? {};
    const d = (r.d[id] = r.d[id] ?? { lv: {}, note: {} });
    d.rp = d.rp ?? {};
    d.rp[key] = value;
  });
}
