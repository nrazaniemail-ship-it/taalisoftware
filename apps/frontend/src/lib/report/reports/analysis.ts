/** Analysis report: score profile + evaluation database (diagnostics) + stakeholder view. */
import { CRITERIA } from "../../legacyModel";
import { toFa } from "../../legacyDecl";
import { awardText, getEvaluation, scoreProfile, ELEMENTS_ENABLERS, ELEMENTS_RESULTS } from "../../legacyEval";
import * as D from "../../legacyDiag";
import { readState } from "../../legacyPeople";
import { radarDataUri } from "../svg";
import type { Block, ReportDoc } from "../model";

const fa = (n: number | string) => toFa(String(Math.round(Number(n) || 0)));
const plain = (t: string) => t.replace(/<\/?b>/g, "");
const ST: Record<string, string> = { n: "بدون امتیاز", s: "قوت", m: "متوسط", w: "نیازمند بهبود" };
const bars = (rows: [string, number][]): Block => ({ k: "bars", rows: rows.map(([name, value]) => ({ name, value: Math.round(value), max: 100 })) });

export function analysisReport(id: string): ReportDoc | null {
  const p = getEvaluation(id); if (!p || p.lvl !== "m") return null;
  const pr = scoreProfile(id), L = D.diagnoseAll(id), scored = L.filter((g) => g.st !== "n");
  const ev = (readState() as { p?: { ev?: string } }).p?.ev || "";
  const blocks: Block[] = [{ k: "table", widths: [1, 2, 1, 2], rows: [["کد پروژه", p.code, "نام پروژه", p.name], ["ارزیاب", p.by || ev || "—", "تاریخ ارزیابی", p.date], ["امتیاز", `${fa(pr?.total ?? 0)} از ۱،۰۰۰`, "سطح / جایزه", awardText(p)]] }];
  blocks.push({ k: "band", text: "بخش اول: تحلیل امتیازدهی تعالی سازمانی" });
  if (!pr) blocks.push({ k: "p", muted: true, text: "برای این پروژه هنوز امتیازی ثبت نشده است." });
  else {
    blocks.push({ k: "p", bold: true, text: `${fa(pr.total)} از ۱،۰۰۰ · ${fa(pr.pc)}٪ از حداکثر · ${pr.band}` });
    blocks.push({ k: "img", src: radarDataUri(CRITERIA.map((x) => x.n), pr.criteria), width: 330 });
    blocks.push({ k: "h", level: 3, text: "نمایه معیارها (٪ از حداکثر)" }, bars(CRITERIA.map((x, c) => [x.n, pr.criteria[c]!])));
    blocks.push({ k: "h", level: 3, text: "جهت‌گیری، اجرا و نتایج" }, bars([["جهت‌گیری", pr.direction], ["اجرا", pr.execution], ["نتایج", pr.results], ["توانمندسازها", pr.enablers]]));
    blocks.push({ k: "h", level: 3, text: "مقایسه با نمایه مرجع تعالی سازمانی" });
    blocks.push({ k: "table", head: ["گروه", "امتیاز شما", "خوب", "متعالی", "پیشرو جهانی", "جایگاه"], rows: pr.benchmarks.map((b) => [b.name, `${fa(b.value)}٪`, `${fa(b.ref[0])}٪`, `${fa(b.ref[1])}٪`, `${fa(b.ref[2])}٪`, b.verdict]) });
    blocks.push({ k: "h", level: 3, text: "نمایه عناصر رادار (RADAR)" }, bars([...ELEMENTS_ENABLERS.map((e, j) => [e, pr.enablerElements[j]!] as [string, number]), ...ELEMENTS_RESULTS.map((e, j) => [e, pr.resultElements[j]!] as [string, number])]));
    blocks.push({ k: "h", level: 3, text: "تفسیر نمایه" }, ...pr.insights.map((t): Block => ({ k: "p", text: "• " + plain(t) })));
    if (pr.low.length) {
      const nm = (s: { c: number; i: number; p: number }) => `${D.subTitle(s.c, s.i)} · ${fa(s.p)}٪`;
      blocks.push({ k: "h", level: 3, text: "بالاترین زیرمعیارها" }, ...pr.top.map((s, i): Block => ({ k: "p", text: `${fa(i + 1)}. ${nm(s)}` })));
      blocks.push({ k: "h", level: 3, text: "پایین‌ترین زیرمعیارها" }, ...pr.low.map((s, i): Block => ({ k: "p", text: `${fa(i + 1)}. ${nm(s)}` })));
    }
  }
  blocks.push({ k: "pagebreak" }, { k: "band", text: "بخش دوم: پایگاه داده ارزیابی (عارضه‌یابی)" });
  blocks.push({ k: "table", rows: [["نقاط قوت (≥ ۷۰٪)", fa(D.countState(L, "s")), "نیازمند بهبود (≤ ۴۰٪)", fa(D.countState(L, "w"))], ["عارضه‌دار", fa(L.filter((g) => g.fl.length).length), "بدون امتیاز", `${fa(D.countState(L, "n"))} از ${fa(L.length)}`]] });
  const top = D.priorities(L);
  blocks.push({ k: "h", level: 3, text: "اولویت‌های بهبود" });
  blocks.push(top.length ? { k: "table", head: ["زیرمعیار", "امتیاز قابل کسب", "ضعیف‌ترین عنصر"], widths: [4, 1, 2], rows: top.map((g) => [D.subTitle(g.c, g.i), fa(g.g), g.wk]) } : { k: "p", muted: true, text: "ابتدا امتیازدهی را انجام دهید." });
  const sym = D.symptomCounts(L);
  blocks.push({ k: "h", level: 3, text: "فراوانی عارضه‌ها" });
  blocks.push(sym.length ? { k: "table", head: ["عارضه", "تعداد"], widths: [5, 1], rows: sym.map(([k, v]) => [k, fa(v)]) } : { k: "p", muted: true, text: "عارضه‌ای شناسایی نشده است." });
  blocks.push({ k: "h", level: 3, text: "همهٔ زیرمعیارها" });
  blocks.push({ k: "table", head: ["زیرمعیار", "وزن", "٪", "وضعیت", ...["عنصر ۱", "عنصر ۲", "عنصر ۳"], "عارضه‌ها"], widths: [4, 0.6, 0.7, 1.2, 0.8, 0.8, 0.8, 4], rows: L.map((g) => [D.subTitle(g.c, g.i), fa(g.w), g.st === "n" ? "—" : fa(g.p), ST[g.st]!, ...[0, 1, 2].map((j) => (g.st === "n" || g.a[j] === undefined ? "" : fa(g.a[j]!))), g.fl.join("؛ ")]) });
  const stk = D.stakeholders(id);
  blocks.push({ k: "band", text: "بخش سوم: تعامل با ذی‌نفعان" });
  blocks.push({ k: "table", head: ["ذی‌نفع", "توانمندسازها", "نتایج", "تحلیل"], widths: [2, 1, 1, 5], rows: stk.map((s) => [s.name, `${fa(s.enabler)}٪`, `${fa(s.result)}٪`, D.STAKEHOLDER_TEXT[s.verdict]]) });
  const sheets = [
    { name: "تحلیل امتیازدهی", rows: [["معیار", "درصد تحقق"], ...CRITERIA.map((x, c) => [x.n, pr ? Math.round(pr.criteria[c]!) : 0] as (string | number)[]), [], ["امتیاز کل", pr ? Math.round(pr.total * 10) / 10 : 0], ["جایزه", awardText(p)]], widths: [40, 20] },
    { name: "پایگاه داده", rows: [["زیرمعیار", "وزن", "درصد", "وضعیت", "عنصر ۱", "عنصر ۲", "عنصر ۳", "ضعیف‌ترین عنصر", "امتیاز قابل کسب", "عارضه‌ها"], ...L.map((g) => [D.subTitle(g.c, g.i), g.w, g.st === "n" ? "" : Math.round(g.p), ST[g.st]!, g.a[0] ?? "", g.a[1] ?? "", g.a[2] ?? "", g.wk, g.st === "n" ? "" : Math.round(g.g * 10) / 10, g.fl.join("؛ ")] as (string | number)[])], widths: [46, 8, 10, 16, 10, 10, 10, 26, 14, 60] },
    { name: "ذی‌نفعان", rows: [["ذی‌نفع", "توانمندسازها", "نتایج", "تحلیل"], ...stk.map((s) => [s.name, Math.round(s.enabler), Math.round(s.result), D.STAKEHOLDER_TEXT[s.verdict]] as (string | number)[])], widths: [30, 14, 14, 80] },
  ];
  void scored;
  return { title: "گزارش تحلیل امتیازدهی و پایگاه داده ارزیابی", file: `گزارش تحلیل-${p.code}`, blocks, sheets };
}

/** Cross-project comparison as a landscape report. */
export function comparisonReport(): ReportDoc | null {
  const L = D.compareData().sort((a, b) => b.t - a.t); if (!L.length) return null;
  const T = L.map((x) => x.t), nm = (x: D.CompareItem) => x.p.name;
  const rk = (a: number[], v: number, hi = true, t = "") => `${t} (${fa(D.rankOf(a, v, hi))})`;
  const blocks: Block[] = [
    { k: "p", muted: true, text: `${fa(L.length)} پروژه ارزیابی‌شده مقایسه می‌شود. عدد داخل پرانتز رتبهٔ پروژه در همان ستون است.` },
    { k: "band", text: "۱. جایگاه کلی و سطح تعالی" },
    { k: "table", head: ["رتبه", "پروژه", "امتیاز", "ستاره تعالی سازمانی", "باند امتیازی", "تا سطح بعد", "سطح ملی"], rows: L.map((x) => [fa(D.rankOf(T, x.t)), nm(x), fa(Math.round(x.t * 10) / 10), D.starOf(x.t) ? `${fa(D.starOf(x.t))}★` : "زیر ۳★", D.baldOf(x.t / 10), D.nextStar(x.t), x.award]) },
    { k: "band", text: "۲. رتبه‌بندی در هر معیار" },
    { k: "table", head: ["پروژه", ...CRITERIA.map((x, c) => `${fa(c + 1)} ${x.n}`)], rows: L.map((x) => [nm(x), ...CRITERIA.map((_, c) => rk(L.map((y) => y.cr[c]!), x.cr[c]!, true, `${fa(x.cr[c]!)}٪`))]) },
    { k: "band", text: "۴. شاخص‌های تعالی" },
    { k: "table", head: ["پروژه", "توانمندساز", "نتایج", "فاصله", "توازن", "قوت ≥۷۵٪", "ضعف <۵۰٪"], rows: L.map((x) => [nm(x), rk(L.map((y) => y.en), x.en, true, `${fa(x.en)}٪`), rk(L.map((y) => y.rs), x.rs, true, `${fa(x.rs)}٪`), fa(x.rs - x.en), rk(L.map((y) => y.sd), x.sd, false, fa(x.sd)), rk(L.map((y) => y.st), x.st, true, fa(x.st)), rk(L.map((y) => y.wk), x.wk, false, fa(x.wk))]) },
    { k: "band", text: "۵. پروفایل رادار (RADAR)" },
    { k: "table", head: ["پروژه", "رویکرد", "جاری‌سازی", "ارزیابی و اصلاح", "مربوط‌بودن (نتایج)", "عملکرد (نتایج)"], rows: L.map((x) => [nm(x), ...[...x.el, ...x.rl].map((v) => `${fa(v)}٪`)]) },
  ];
  const sheets = [
    { name: "جایگاه کلی", rows: [["رتبه", "پروژه", "امتیاز", "ستاره", "باند", "سطح ملی"], ...L.map((x) => [D.rankOf(T, x.t), nm(x), Math.round(x.t * 10) / 10, D.starOf(x.t), D.baldOf(x.t / 10), x.award] as (string | number)[])], widths: [8, 30, 12, 10, 24, 40] },
    { name: "معیارها", rows: [["پروژه", ...CRITERIA.map((x) => x.n)], ...L.map((x) => [nm(x), ...x.cr.map((v) => Math.round(v))] as (string | number)[])], widths: [30, ...CRITERIA.map(() => 14)] },
  ];
  return { title: "مقایسه پروژه‌های ارزیابی‌شده", file: "مقایسه پروژه‌ها", blocks, sheets, landscape: true };
}
