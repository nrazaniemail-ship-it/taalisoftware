/**
 * Diagnostics (عارضه‌یابی), score-set comparison and cross-project comparison —
 * port of the old `dgn / ALL / anaD / cmpV / resV / cmpData / cmpAll` helpers.
 * Everything is computed from the consensus score set (the official score).
 */
import { CRITERIA, RESULT_SECTIONS } from "./legacyModel";
import { readState } from "./legacyPeople";
import {
  CONSENSUS, LEVEL_VALUES as LV, awardText, criterionScore, getAnswers, getLevels, getNote, getEvaluation, listEvaluations, listScoreSets,
  setAnswer, setSubScore, sourceMode, subCode, totalScore, type EvaluationProject,
} from "./legacyEval";
import { toFa } from "./legacyDecl";

export const nEl = (c: number): number => (c === 6 ? 2 : 3);
export const ELEMENTS = (c: number): string[] => (c === 6 ? ["مربوط بودن و قابلیت استفاده", "عملکرد"] : ["رویکرد", "جاری‌سازی", "ارزیابی و اصلاح"]);
export const subTitle = (c: number, i: number): string => `${toFa(subCode(c, i))} ${CRITERIA[c]!.s[i]![0]}`;
const r1 = (v: number) => Math.round(v * 10) / 10;
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const lvOf = (id: string, set: string, c: number, i: number) => getLevels(id, set, c, i).slice(0, nEl(c));
const resultSection = (i: number): [number, number] => { let q = i, s = 0; while (s < RESULT_SECTIONS.length - 1 && q >= RESULT_SECTIONS[s]![1].length) { q -= RESULT_SECTIONS[s]![1].length; s++; } return [s, q]; };
/** Improvement-basket key of a subcriterion (results are grouped per section). */
export const subKey = (c: number, i: number): string => (c < 6 ? `${c}.${i}` : `6.${resultSection(i)[0]}`);

/* ---------- per-subcriterion diagnosis ---------- */
export type DiagState = "n" | "s" | "m" | "w";
export interface Diag { c: number; i: number; w: number; a: number[]; p: number; fl: string[]; st: DiagState; g: number; wk: string }
export function diagnose(id: string, c: number, i: number): Diag {
  const w = CRITERIA[c]!.s[i]![1], res = c === 6, a = lvOf(id, CONSENSUS, c, i).map((l) => LV[l] ?? 0), score = setSubScore(id, CONSENSUS, c, i), p = (score / w) * 100, fl: string[] = [];
  if (a.every((v) => v === 0)) return { c, i, w, a, p: 0, fl, st: "n", g: w, wk: "" };
  if (!res) {
    if (a[0]! - a[1]! >= 25) fl.push("رویکرد مناسب ولی جاری‌سازی ناکافی");
    if (a[1]! - a[2]! >= 25) fl.push("جاری‌سازی بدون ارزیابی و اصلاح (چرخه یادگیری ناقص)");
    if (a[0]! <= 25) fl.push("رویکرد ضعیف یا ناکامل");
  } else {
    if (a[0]! - a[1]! >= 25) fl.push("نتیجه مربوط و قابل استفاده ولی عملکرد ضعیف (روند، هدف یا مقایسه)");
    if (a[1]! - a[0]! >= 25) fl.push("عملکرد خوب ولی مربوط بودن یا پوشش ذی‌نفعان ناکافی");
  }
  return { c, i, w, a, p, fl, st: p >= 70 ? "s" : p <= 40 ? "w" : "m", g: w - score, wk: ELEMENTS(c)[a.indexOf(Math.min(...a))]! };
}
export const diagnoseAll = (id: string): Diag[] => CRITERIA.flatMap((x, c) => x.s.map((_, i) => diagnose(id, c, i)));

export const FILTERS: [string, string][] = [["all", "همه"], ["s", "قوت"], ["w", "بهبود"], ["sym", "عارضه‌دار"], ["n", "بدون امتیاز"]];
export const filterDiags = (L: Diag[], f: string): Diag[] => L.filter((g) => f === "all" || (f === "sym" ? g.fl.length > 0 : g.st === f));
export const priorities = (L: Diag[]): Diag[] => [...L.filter((g) => g.st !== "n")].sort((a, b) => b.g - a.g).slice(0, 5);
export function symptomCounts(L: Diag[]): [string, number][] { const m: Record<string, number> = {}; L.forEach((g) => g.fl.forEach((x) => { m[x] = (m[x] || 0) + 1; })); return Object.entries(m).sort((a, b) => b[1] - a[1]); }
export const countState = (L: Diag[], k: DiagState): number => L.filter((g) => g.st === k).length;

/** Counts of approaches/results in the linked declaration (null: none linked) and related improvement projects. */
interface Raw { decl?: { id: string }[]; dd?: Record<string, { ap?: Record<string, unknown[]>; rs?: Record<string, unknown[]> }>; ibd?: Record<string, { prj?: { sub?: string }[] }> }
export function declarationCount(p: EvaluationProject, c: number, i: number): number | null {
  const r = readState() as Raw, z = (r.decl ?? []).find((x) => x.id === p.dz); if (!z) return null;
  const d = r.dd?.[z.id] ?? {};
  if (c < 6) return (d.ap?.[`${c}.${i}`] ?? []).length;
  const [g, q] = resultSection(i); return (d.rs?.[`${g}.${q}`] ?? []).length;
}
export function improvementCount(c: number, i: number): number { const k = subKey(c, i), r = readState() as Raw; return Object.values(r.ibd ?? {}).reduce((t, b) => t + (b.prj ?? []).filter((x) => x.sub === k).length, 0); }
export const noteOf = (id: string, c: number, i: number): string => getNote(id, `${c}.${i}`).trim();

/** «به نقاط قوت / زمینه‌های بهبود گزارش» button. */
export function addToReport(id: string, c: number, i: number, kind: "s" | "a"): void {
  const g = diagnose(id, c, i), pc = toFa(Math.round(g.p));
  const t = `${subTitle(c, i)} — ${g.fl.length ? g.fl.join("، ") : kind === "s" ? `سطح امتیاز بالا (${pc}٪)` : `امتیاز پایین‌تر از حد انتظار (${pc}٪)`}`, key = `su.${c}.${i}.${kind}`, cur = getAnswers(id)[key] ?? "";
  if (cur.includes(t)) return;
  setAnswer(id, key, (cur.trim() ? cur.trim() + "\n" : "") + t);
}

/* ---------- advanced level: stakeholders ---------- */
const groupPct = (id: string, l: [number, number][]) => { const a = l.reduce((t, [c, i]) => t + setSubScore(id, CONSENSUS, c, i), 0), b = l.reduce((t, [c, i]) => t + CRITERIA[c]!.s[i]![1], 0); return (a / b) * 100; };
const SH: [string, [number, number][], [number, number][]][] = [
  ["مشتریان", [[4, 0], [4, 1], [4, 2]], [[6, 0], [6, 1]]],
  ["کارکنان", [[2, 0], [2, 1], [2, 2], [2, 3]], [[6, 2], [6, 3]]],
  ["جامعه", [[0, 3]], [[6, 4], [6, 5]]],
  ["شرکا و تأمین‌کنندگان", [[5, 0]], [[6, 6], [6, 7]]],
  ["مالکان و ارزش پایدار سازمانی", [[5, 2], [5, 3], [3, 3]], [[6, 8], [6, 9], [6, 10]]],
];
export interface StakeholderRow { name: string; enabler: number; result: number; none: boolean; verdict: "none" | "ahead" | "behind" | "aligned" }
export function stakeholders(id: string): StakeholderRow[] {
  return SH.map(([name, e, r]) => { const pe = groupPct(id, e), pr = groupPct(id, r), none = pe === 0 && pr === 0, d = pe - pr; return { name, enabler: pe, result: pr, none, verdict: none ? "none" : d >= 15 ? "ahead" : d <= -15 ? "behind" : "aligned" }; });
}
export const STAKEHOLDER_TEXT: Record<StakeholderRow["verdict"], string> = {
  none: "بدون امتیاز",
  ahead: "🩺 توانمندسازها از نتایج جلوترند: اثر رویکردها در برداشت‌ها و شاخص‌های ذی‌نفع دیده نمی‌شود؛ مربوط بودن شاخص‌ها و روندها را بررسی کنید.",
  behind: "🩺 نتایج از توانمندسازها بالاترند: پایداری نتایج در خطر است؛ رویکردها و جاری‌سازی را تقویت کنید.",
  aligned: "✔ توانمندسازها و نتایج همسو هستند.",
};
export const criterionPercents = (id: string): number[] => CRITERIA.map((x, c) => (criterionScore(id, c) / x.w) * 100);

/* ---------- comparison inside one project (cmpV) ---------- */
export interface SetRow { key: string; name: string; total: number; criteria: number[] }
const hasSet = (id: string, key: string) => CRITERIA.some((x, c) => x.s.some((_, i) => getLevels(id, key, c, i).some((v) => v > 0)));
export function scoreSetRows(id: string): SetRow[] {
  return listScoreSets(id).filter((z) => z.key === CONSENSUS || hasSet(id, z.key)).map((z) => ({
    key: z.key, name: z.name,
    total: CRITERIA.reduce((t, _, c) => t + CRITERIA[c]!.s.reduce((u, __, i) => u + setSubScore(id, z.key, c, i), 0), 0),
    criteria: CRITERIA.map((x, c) => Math.round((x.s.reduce((u, _, i) => u + setSubScore(id, z.key, c, i), 0) / x.w) * 100)),
  }));
}
export interface Spread { range: number; c: number; i: number; values: number[] }
export function spreads(id: string): Spread[] {
  const keys = scoreSetRows(id).map((z) => z.key), out: Spread[] = [];
  CRITERIA.forEach((x, c) => x.s.forEach((_, i) => {
    const v = keys.map((k) => { const a = lvOf(id, k, c, i); return mean(a.map((l) => LV[l] ?? 0)); }), range = Math.max(...v) - Math.min(...v);
    if (range >= 25) out.push({ range, c, i, values: v });
  }));
  return out.sort((a, b) => b.range - a.range);
}
export function inconsistentSubs(id: string): string[] {
  const out: string[] = [];
  CRITERIA.forEach((x, c) => x.s.forEach((_, i) => { const a = lvOf(id, CONSENSUS, c, i).map((v) => LV[v] ?? 0); if (a.length > 1 && Math.max(...a) > 0 && Math.max(...a) - Math.min(...a) >= 50) out.push(subTitle(c, i)); }));
  return out;
}
export const enablerResultGap = (id: string): { en: number; rs: number; warn: boolean } => gapCalc(id);
function gapCalc(id: string) {
  const E = [0, 1, 2, 3, 4, 5].reduce((t, c) => t + criterionScore(id, c), 0), W = [0, 1, 2, 3, 4, 5].reduce((t, c) => t + CRITERIA[c]!.w, 0);
  const en = (E / W) * 100, rs = (criterionScore(id, 6) / CRITERIA[6]!.w) * 100;
  return { en, rs, warn: totalScore(id) > 0 && Math.abs(en - rs) >= 30 };
}
export const otherProjects = (id: string): EvaluationProject[] => listEvaluations().filter((p) => p.id !== id && p.lvl === "m");
export interface TrendRow { name: string; before: number; after: number; delta: number }
export function trend(id: string, otherId: string): { rows: TrendRow[]; totalBefore: number; totalAfter: number } | null {
  if (!getEvaluation(otherId)) return null;
  const a = criterionPercents(id), b = criterionPercents(otherId);
  return { rows: CRITERIA.map((x, c) => ({ name: x.n, before: b[c]!, after: a[c]!, delta: Math.round(a[c]! - b[c]!) })), totalBefore: totalScore(otherId), totalAfter: totalScore(id) };
}
export interface IndicatorRow { name: string; unit: string; periods: number; change: number | null; attain: number | null; weak: boolean }
export function indicatorTrends(p: EvaluationProject): IndicatorRow[] {
  interface Ind { name?: string; unit?: string; pts?: { a?: unknown; t?: unknown }[] }
  const r = readState() as unknown as { decl?: { id: string }[]; dd?: Record<string, { rs?: Record<string, Ind[]> }> };
  if (sourceMode(p) !== "d") return [];
  const z = (r.decl ?? []).find((x) => x.id === p.dz); if (!z) return [];
  const rows: IndicatorRow[] = [];
  Object.values(r.dd?.[z.id]?.rs ?? {}).forEach((l) => l.forEach((x) => {
    const pt = (x.pts ?? []).filter((q) => q && String(q.a ?? "").trim() !== "" && !isNaN(+(q.a as number))), last = pt[pt.length - 1], first = pt[0];
    const change = pt.length > 1 && +(first!.a as number) ? ((+(last!.a as number) - +(first!.a as number)) / Math.abs(+(first!.a as number))) * 100 : null;
    const attain = last && String(last.t ?? "").trim() !== "" && +(last.t as number) ? (+(last.a as number) / +(last.t as number)) * 100 : null;
    rows.push({ name: x.name || "—", unit: x.unit || "", periods: pt.length, change, attain, weak: pt.length < 3 || attain === null });
  }));
  return rows;
}

/* ---------- comparison between all evaluated projects (cmpAll) ---------- */
export const STARS: [number, number][] = [[700, 7], [600, 6], [500, 5], [400, 4], [300, 3]];
export const BALD: [number, string][] = [[90, "۹۰–۱۰۰٪ · پیشرو"], [70, "۷۰–۸۵٪ · پیشرفته"], [50, "۵۰–۶۵٪ · میانی"], [30, "۳۰–۴۵٪ · در حال توسعه"], [10, "۱۰–۲۵٪ · اولیه"], [0, "۰–۵٪ · آغازین"]];
export const starOf = (t: number): number => STARS.find((y) => t >= y[0])?.[1] ?? 0;
export const baldOf = (pc: number): string => (BALD.find((y) => pc >= y[0]) ?? BALD[5]!)[1];
export const nextStar = (t: number): string => { const n = [300, 400, 500, 600, 700].find((y) => y > t); return n ? `${toFa(r1(n - t))} تا ${toFa(starOf(n))}★` : "—"; };
export interface CompareItem { p: EvaluationProject; t: number; cr: number[]; sb: number[][]; el: number[]; rl: number[]; en: number; rs: number; sd: number; st: number; wk: number; n: number; award: string }
export function compareData(): CompareItem[] {
  const out: CompareItem[] = [];
  listEvaluations().filter((p) => p.lvl === "m").forEach((p) => {
    const t = totalScore(p.id); if (!(t > 0)) return;
    const g = (c: number, i: number, e: number) => LV[getLevels(p.id, CONSENSUS, c, i)[e] ?? 0] ?? 0;
    const cr = criterionPercents(p.id), sb = CRITERIA.map((x, c) => x.s.map((_, i) => mean(lvOf(p.id, CONSENSUS, c, i).map((l) => LV[l] ?? 0)))), pcs = sb.flat();
    const el = [0, 1, 2].map((e) => mean([0, 1, 2, 3, 4, 5].flatMap((c) => CRITERIA[c]!.s.map((_, i) => g(c, i, e))))), rl = [0, 1].map((e) => mean(CRITERIA[6]!.s.map((_, i) => g(6, i, e))));
    const ew = CRITERIA.slice(0, 6).reduce((u, x) => u + x.w, 0), en = (CRITERIA.slice(0, 6).reduce((u, _, c) => u + criterionScore(p.id, c), 0) / ew) * 100, rs = (criterionScore(p.id, 6) / CRITERIA[6]!.w) * 100, m = mean(cr);
    out.push({ p, t, cr, sb, el, rl, en, rs, sd: Math.sqrt(mean(cr.map((v) => (v - m) * (v - m)))), st: pcs.filter((v) => v >= 75).length, wk: pcs.filter((v) => v < 50).length, n: pcs.length, award: awardText(p) });
  });
  return out;
}
/** Competition rank (equal value → equal rank) on one decimal. */
export const rankOf = (a: number[], v: number, hi = true): number => 1 + a.filter((x) => (hi ? r1(x) > r1(v) : r1(x) < r1(v))).length;
