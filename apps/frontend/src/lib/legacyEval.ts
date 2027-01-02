/**
 * Evaluation projects (پروژه‌های ارزیابی) of the old app: registration, scoring and progress.
 * Same «taali2» storage as the old app; the scoring rules are a port of its `tot/eqx/aw/stp/comp`.
 */
import { CRITERIA } from "./legacyModel";
import { listPeople, mutateState, readState } from "./legacyPeople";
import { myLevel, persianDate } from "./legacyDecl";
import { dropProject } from "./legacyEv360";
import { uniqueId } from "./uniqueId";

export type EvalLevel = "m" | "c";
export interface EvaluationProject {
  id: string; code: string; name: string; date: string; by?: string; lvl: EvalLevel; cs?: number; open?: number; s1?: number;
  own?: string; ol?: number; asg?: Record<string, string>; asg4?: Record<string, string>; dz?: string;
  /** explicit project team chosen by the user: the lead assessor first, then the assessors (when set it replaces the team derived from the assignments) */
  tm?: string[];
}
interface EvalData { lv?: Record<string, number[]>; rp?: Record<string, string>; note?: Record<string, string> }
type Raw = Record<string, unknown> & { projects?: EvaluationProject[]; d?: Record<string, EvalData>; cur?: string; seq?: number; p?: { me?: string } };
type MutState = Parameters<Parameters<typeof mutateState>[0]>[0];

const ROLE_LEVEL: Record<string, number> = { z: 1, e: 2, h: 3, m: 3, d: 0 };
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
    id = uniqueId("p");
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
  dropProject(id);
}
export function setCommitmentScore(id: string, v: number): void {
  mutateState((s) => { const p = (rawOf(s).projects ?? []).find((x) => x.id === id); if (p) p.cs = Math.min(100, Math.max(0, Number(v) || 0)); });
}
/** Sets the project team: one lead assessor (role «h») and 1–3 other assessors (role «e»). Returns an error text, or "" when saved. */
export function setEvalTeam(id: string, leadId: string, assessorIds: string[]): string {
  const people = listPeople();
  const lead = people.find((x) => x.id === leadId && x.r === "h");
  if (!lead) return "سرارزیاب را انتخاب کنید.";
  const ids = Array.from(new Set(assessorIds));
  if (ids.length !== assessorIds.length || ids.includes(leadId)) return "سرارزیاب و ارزیابان باید افراد متفاوت باشند.";
  if (ids.length < 1 || ids.length > 3) return "یک تا سه ارزیاب انتخاب کنید.";
  if (ids.some((x) => !people.some((q) => q.id === x && q.r === "e"))) return "ارزیابان باید از افراد دارای وظیفهٔ «ارزیاب» باشند.";
  mutateState((s) => { const p = (rawOf(s).projects ?? []).find((x) => x.id === id); if (p) p.tm = [leadId, ...ids]; });
  return "";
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

/* ---------- scoring screen: score sets, element levels, notes ---------- */
export const LEVEL_VALUES = LV;
export const ELEMENTS_ENABLERS = ["رویکرد", "جاری‌سازی", "ارزیابی و اصلاح"];
export const ELEMENTS_RESULTS = ["مربوط بودن و قابلیت استفاده", "عملکرد"];
export const elementNames = (c: number) => (c === 6 ? ELEMENTS_RESULTS : ELEMENTS_ENABLERS);
export const CONSENSUS = "cons";

export function canWorkOnCriterion(p: EvaluationProject, c: number): boolean {
  if (myLevel() >= 3) return true;
  const m = me();
  return !!m && (p.asg ?? {})[c] === m.id;
}
interface SetsData { sn?: { k: string; n: string }[]; sets?: Record<string, Record<string, number[]>> }
const dataOf = (id: string) => (raw().d?.[id] ?? {}) as EvalData & SetsData;
/** Consensus set first (the official score), then user-defined comparison sets. */
export function listScoreSets(id: string): { key: string; name: string }[] {
  return [{ key: CONSENSUS, name: "اجماعی تیم (امتیاز رسمی)" }, ...(dataOf(id).sn ?? []).map((z) => ({ key: z.k, name: z.n }))];
}
export const activeScoreSet = (p: EvaluationProject & { aset?: string }): string => (p.aset && listScoreSets(p.id).some((s) => s.key === p.aset) ? p.aset : CONSENSUS);
export function setActiveScoreSet(id: string, key: string): void { mutateState((s) => { const p = (rawOf(s).projects ?? []).find((x) => x.id === id) as (EvaluationProject & { aset?: string }) | undefined; if (p) p.aset = key === CONSENSUS ? "" : key; }); }
export function addScoreSet(id: string, name: string): void {
  const n = name.trim();
  if (!n) throw new Error("نام مجموعه را وارد کنید.");
  mutateState((s) => {
    const r = rawOf(s), p = (r.projects ?? []).find((x) => x.id === id) as (EvaluationProject & { aset?: string }) | undefined;
    if (!p) return;
    r.d = r.d ?? {};
    const d = (r.d[id] = r.d[id] ?? { lv: {}, note: {} }) as EvalData & SetsData;
    const k = "s" + Date.now();
    (d.sn = d.sn ?? []).push({ k, n });
    p.aset = k;
  });
}
const lvMap = (id: string, set: string): Record<string, number[]> => (set === CONSENSUS ? dataOf(id).lv : dataOf(id).sets?.[set]) ?? {};
export const getLevels = (id: string, set: string, c: number, i: number): number[] => { const a = lvMap(id, set)[`${c}.${i}`] ?? [0, 0, 0]; return [a[0] ?? 0, a[1] ?? 0, a[2] ?? 0]; };
export function setLevel(id: string, set: string, c: number, i: number, j: number, level: number): void {
  mutateState((s) => {
    const r = rawOf(s);
    r.d = r.d ?? {};
    const d = (r.d[id] = r.d[id] ?? { lv: {}, note: {} }) as EvalData & SetsData;
    let map: Record<string, number[]>;
    if (set === CONSENSUS) map = d.lv = d.lv ?? {}; else { d.sets = d.sets ?? {}; map = d.sets[set] = d.sets[set] ?? {}; }
    const a = map[`${c}.${i}`] ?? [0, 0, 0];
    a[j] = level;
    map[`${c}.${i}`] = a;
  });
}
/** Score of one subcriterion / criterion / whole model inside any score set. */
export function setSubScore(id: string, set: string, c: number, i: number): number {
  const a = getLevels(id, set, c, i).slice(0, elementCount(c));
  return (a.reduce((x, y) => x + (LV[y] ?? 0), 0) / a.length / 100) * CRITERIA[c]!.s[i]![1];
}
export const setCriterionScore = (id: string, set: string, c: number): number => CRITERIA[c]!.s.reduce((t, _, i) => t + setSubScore(id, set, c, i), 0);
/** Warning text when the elements of one subcriterion differ by 50 points or more. */
export function inconsistency(id: string, set: string, c: number, i: number): string {
  const a = getLevels(id, set, c, i).slice(0, elementCount(c)).map((v) => LV[v] ?? 0);
  if (a.length < 2 || Math.max(...a) <= 0) return "";
  return Math.max(...a) - Math.min(...a) >= 50 ? `اختلاف بین ${c === 6 ? "مربوط بودن و عملکرد" : "رویکرد، جاری‌سازی و ارزیابی"} در این زیرمعیار بیش از ۵۰ درصد است؛ شواهد را بازبینی کنید.` : "";
}
export const getNote = (id: string, key: string): string => dataOf(id).note?.[key] ?? "";
export function setNote(id: string, key: string, v: string): void {
  mutateState((s) => { const r = rawOf(s); r.d = r.d ?? {}; const d = (r.d[id] = r.d[id] ?? { lv: {}, note: {} }); d.note = d.note ?? {}; d.note[key] = v; });
}
/** Code of a subcriterion as shown to the user, e.g. «۳-۲» or «۷-۱-۲». */
export function subCode(c: number, i: number): string {
  if (c < 6) return `${c + 1}-${i + 1}`;
  const sizes = [2, 2, 2, 2, 3]; let q = i, s = 0;
  while (s < sizes.length - 1 && q >= sizes[s]!) { q -= sizes[s]!; s++; }
  return `7-${s + 1}-${q + 1}`;
}

/* ---------- feedback report (P.fb) ---------- */
export interface FeedbackItem { id: string; t: string; k: string }
type FbKind = "s" | "a";
interface FbHolder { fb?: { s: FeedbackItem[]; a: FeedbackItem[] } }
export const getFeedback = (id: string): { s: FeedbackItem[]; a: FeedbackItem[] } => { const p = (raw().projects ?? []).find((x) => x.id === id) as (EvaluationProject & FbHolder) | undefined; return { s: p?.fb?.s ?? [], a: p?.fb?.a ?? [] }; };
function withFb(s: MutState, id: string, fn: (fb: { s: FeedbackItem[]; a: FeedbackItem[] }) => void) {
  const p = (rawOf(s).projects ?? []).find((x) => x.id === id) as (EvaluationProject & FbHolder) | undefined;
  if (!p) return;
  p.fb = p.fb ?? { s: [], a: [] };
  fn(p.fb);
}
export const addFeedback = (id: string, kind: FbKind): void => mutateState((s) => withFb(s, id, (fb) => { fb[kind].push({ id: uniqueId("f"), t: "", k: "" }); }));
export const updateFeedback = (id: string, kind: FbKind, fid: string, patch: { t?: string; k?: string }): void => mutateState((s) => withFb(s, id, (fb) => { const x = fb[kind].find((y) => y.id === fid); if (x) { if (patch.t !== undefined) x.t = patch.t; if (patch.k !== undefined) x.k = patch.k; } }));
export const removeFeedback = (id: string, kind: FbKind, fid: string): void => mutateState((s) => withFb(s, id, (fb) => { fb[kind] = fb[kind].filter((x) => x.id !== fid); }));

/* ---------- analysis of the scoring profile (old `anaP`) ---------- */
const pct = (a: number, b: number) => (b ? (a / b) * 100 : 0);
const groupPct = (id: string, l: number[]) => pct(l.reduce((t, c) => t + criterionScore(id, c), 0), l.reduce((t, c) => t + CRITERIA[c]!.w, 0));
/** Realisation % of one element (approach / deployment / review, or relevance / performance) across criteria. */
function elementPct(id: string, results: boolean, j: number): number {
  let a = 0, b = 0;
  CRITERIA.forEach((x, c) => { if ((c === 6) !== results) return; x.s.forEach(([, w], i) => { a += (w * (LV[getLevels(id, CONSENSUS, c, i)[j] ?? 0] ?? 0)) / 100; b += w; }); });
  return b ? (a / b) * 100 : 0;
}
export interface SubStat { c: number; i: number; p: number }
export interface ReferenceBand { name: string; value: number; ref: [number, number, number]; verdict: string }
export interface ScoreProfile {
  total: number; pc: number; band: string; next: string; criteria: number[]; direction: number; execution: number; results: number; enablers: number;
  enablerElements: number[]; resultElements: number[]; benchmarks: ReferenceBand[]; insights: string[]; top: SubStat[]; low: SubStat[];
}
export function scoreProfile(id: string): ScoreProfile | null {
  const t = totalScore(id);
  if (t === 0) return null;
  const crit = CRITERIA.map((x, c) => (criterionScore(id, c) / x.w) * 100);
  const direction = groupPct(id, [0, 1]), execution = groupPct(id, [2, 3, 4, 5]), results = groupPct(id, [6]), enablers = groupPct(id, [0, 1, 2, 3, 4, 5]);
  const ea = [0, 1, 2].map((j) => elementPct(id, false, j)), er = [0, 1].map((j) => elementPct(id, true, j)), pc = t / 10;
  const band = t > 700 ? "عملکرد پیشرو جهانی (بالای ۷۰۰)" : t > 500 ? "عملکرد متعالی (بالای ۵۰۰)" : t > 300 ? "عملکرد خوب (بالای ۳۰۰)" : "عملکرد پایه‌ای (زیر ۳۰۰)";
  const next = t > 700 ? "حفظ تمرکز بر تحول و آینده‌نگری" : t > 500 ? "یکپارچه‌سازی نوآوری با داده‌ها و دانش و تحول آینده‌محور" : t > 300 ? "استراتژی، ارزش‌آفرینی، نوآوری و مبنای وجودی/چشم‌انداز" : "تمرکز بر مشتری و ارزش‌آفرینی";
  const scored: SubStat[] = CRITERIA.flatMap((x, c) => x.s.map((_, i) => ({ c, i, p: pct(subScore(id, c, i), x.s[i]![1]) })).filter((q) => getLevels(id, CONSENSUS, c, q.i).slice(0, elementCount(c)).some((v) => v > 0)));
  const insights = [`سطح کلی: <b>${band}</b> (${faD(Math.round(t))} از ۱،۰۰۰ · ${faD(Math.round(pc))}٪ از حداکثر امتیاز). بر پایه نردبان عملکرد مدل تعالی سازمانی، گام بعدی: ${next}.`];
  if (enablers - results >= 15) insights.push("نمایه <b>توانمندساز‌محور</b>: امتیاز توانمندسازها از نتایج بالاتر است؛ یعنی رویکردها هنوز به نتایج پایدار تبدیل نشده‌اند یا شاخص‌ها، روند و مقایسه‌ها ناقص‌اند.");
  else if (results - enablers >= 15) insights.push("نمایه <b>نتیجه‌محور</b>: نتایج از توانمندسازها بالاترند؛ پایداری این نتایج بدون تقویت رویکردها و جاری‌سازی در خطر است.");
  else insights.push("نمایه <b>متوازن</b>: توانمندسازها و نتایج هم‌سطح‌اند.");
  if (direction - execution >= 15) insights.push("جهت‌گیری (رهبری و استراتژی) از اجرا (کارکنان، قابلیت‌ها، مشتریان، عملیات) قوی‌تر است؛ شکاف تبدیل استراتژی به اجرا.");
  else if (execution - direction >= 15) insights.push("اجرا از جهت‌گیری قوی‌تر است؛ فعالیت‌ها ممکن است به‌اندازه کافی با استراتژی همسو نباشند.");
  if (ea[0]! - ea[1]! >= 15) insights.push("عنصر <b>جاری‌سازی</b> از رویکرد عقب‌تر است؛ رویکردها در سراسر سازمان گسترش نیافته‌اند.");
  if (ea[1]! - ea[2]! >= 15) insights.push("عنصر <b>ارزیابی و اصلاح</b> از جاری‌سازی عقب‌تر است؛ چرخه یادگیری و بهبود ضعیف است.");
  if (er[0]! - er[1]! >= 15) insights.push("در نتایج، «مربوط بودن و قابلیت استفاده» از «عملکرد» جلوتر است؛ شاخص‌ها تعریف شده‌اند اما روند، هدف و مقایسه‌ها ضعیف است.");
  else if (er[1]! - er[0]! >= 15) insights.push("در نتایج، «عملکرد» از «مربوط بودن و قابلیت استفاده» جلوتر است؛ پوشش شاخص‌ها و تفکیک ذی‌نفعان را کامل کنید.");
  const bm: [string, number, [number, number, number]][] = [["جهت‌گیری", direction, [38, 55, 76]], ["اجرا", execution, [38, 55, 75]], ["نتایج", results, [30, 49, 70]]];
  return {
    total: t, pc, band, next, criteria: crit, direction, execution, results, enablers, enablerElements: ea, resultElements: er, insights,
    benchmarks: bm.map(([name, value, ref]) => ({ name, value, ref, verdict: value >= ref[2] ? "هم‌سطح پیشروهای جهانی" : value >= ref[1] ? "هم‌سطح سازمان‌های متعالی" : value >= ref[0] ? "هم‌سطح سازمان‌های خوب" : "پایین‌تر از سطح خوب" })),
    top: [...scored].sort((a, b) => b.p - a.p).slice(0, 3), low: scored.length >= 2 ? [...scored].sort((a, b) => a.p - b.p).slice(0, 3) : [],
  };
}
