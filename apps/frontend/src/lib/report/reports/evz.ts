/** 360° evaluation exports (form 1, form 2, overall results) — Excel / PDF / Word. */
import * as E from "../../legacyEv360";
import { toFa } from "../../legacyDecl";
import type { Block, ReportDoc } from "../model";

export type EvzKind = "f1" | "f2" | "res";
const fa = (n: number | string) => toFa(String(n));
const f = (v: number) => (v > 0 ? fa(Math.round(v * 100) / 100) : "—");
const r2 = (v: number) => (+v.toFixed(2) || "");
const TITLE: Record<EvzKind, string> = { f1: "ارزشیابی ۳۶۰ درجه — فرم ۱", f2: "ارزشیابی ۳۶۰ درجه — فرم ۲ (نظرسنجی)", res: "ارزشیابی ۳۶۰ درجه — نتایج کلی" };
const FILE: Record<EvzKind, string> = { f1: "ارزشیابی-فرم۱", f2: "ارزشیابی-فرم۲", res: "ارزشیابی-نتایج-کلی" };

export function evzReport(pid: string, k: EvzKind): ReportDoc | null {
  const p = E.listPeriods().find((x) => x.id === pid); if (!p) return null;
  const me = E.currentMember(), T = E.axes(), only = E.visibleFiller();
  const filler = E.isHead() && k === "res" ? "همه (سرارزیاب)" : me?.n ?? "—";
  const blocks: Block[] = [{ k: "table", widths: [1, 2, 1, 2], rows: [["دوره ارزشیابی", p.name, "کد دوره", p.code], ["سازمان متقاضی", p.org || "—", "کد سازمان", p.orgCode || "—"], ["سال ارزیابی", fa(p.year ?? ""), "تکمیل‌کننده", filler]] }];
  const hd: (string | number)[][] = [["دوره ارزشیابی", p.name], ["کد دوره", p.code], ["سازمان متقاضی", p.org ?? ""], ["کد سازمان", p.orgCode ?? ""], ["سال ارزیابی", p.year ?? ""], ["تکمیل‌کننده", E.isHead() ? "همه (سرارزیاب)" : me?.n ?? ""], []];
  const mine = me ? E.getRecord(pid, me.n) : null;
  let sheets: ReportDoc["sheets"];
  if (k === "f1") {
    const cols = E.columnsFor(me), sc = mine?.f1?.sc ?? {}, cm = mine?.f1?.cm ?? [];
    const g = (c: string, i: number) => E.evN(sc[c]?.s?.[i]);
    const lab = (c: { n: string; r: string }) => `ارزیاب ${fa(E.evaluatorNo(c.n))}${c.r === "h" ? " (ارشد)" : ""} ${c.n}`;
    blocks.push({ k: "table", head: ["محور ارزشیابی", ...cols.map(lab)], rows: [
      ...T.map((s, i) => [`${fa(i + 1)} – ${s.t}${cm[i] ? "\n" + cm[i] : ""}`, ...cols.map((c) => f(g(c.n, i)))]),
      ["میانگین امتیاز محورها", ...cols.map((c) => f(E.evM(T.map((_, i) => g(c.n, i)))))],
      ["جمع‌بندی نهایی توانایی به عنوان ارزیاب", ...cols.map((c) => f(E.evN(sc[c.n]?.ov)))],
      ["توانایی ایفای نقش ارزیاب ارشد", ...cols.map((c) => f(E.evN(sc[c.n]?.sr)))],
    ] });
    if (mine?.f1?.gen) blocks.push({ k: "p", text: "نظرات تکمیلی: " + mine.f1.gen });
    if (mine?.f1?.eth) blocks.push({ k: "p", text: "گزارش نقض منشور اخلاقی: " + mine.f1.eth });
    const a: (string | number)[][] = [...hd, ["محور ارزشیابی", ...cols.map((c) => `ارزیاب ${E.evaluatorNo(c.n)}${c.r === "h" ? " (ارزیاب ارشد)" : ""} - ${c.n}`), "توضیحات تکمیلی"]];
    T.forEach((s, i) => a.push([`${i + 1} – ${s.t}`, ...cols.map((c) => g(c.n, i) || ""), cm[i] ?? ""]));
    a.push(["میانگین امتیاز محورها", ...cols.map((c) => r2(E.evM(T.map((_, i) => g(c.n, i)))))]);
    a.push(["جمع‌بندی نهایی توانایی به عنوان ارزیاب", ...cols.map((c) => E.evN(sc[c.n]?.ov) || "")]);
    a.push(["توانایی ایفای نقش ارزیاب ارشد", ...cols.map((c) => E.evN(sc[c.n]?.sr) || "")]);
    a.push([], ["نظرات تکمیلی", mine?.f1?.gen ?? ""], ["گزارش نقض منشور اخلاقی", mine?.f1?.eth ?? ""]);
    sheets = [{ name: "فرم ۱", rows: a, widths: [44, ...cols.map(() => 18), 36] }];
  } else if (k === "f2") {
    const g = mine?.f2 ?? {}, s = (g.s ?? []).map(E.evN);
    blocks.push({ k: "table", head: ["پرسش", "امتیاز"], widths: [5, 1], rows: [...E.EV_QUESTIONS.map((q, i) => [`${fa(i + 1)}- ${q}`, f(s[i] || 0)]), ["میانگین رضایت (۱ تا ۹)", f(E.evM(s.slice(0, 9)))]] });
    blocks.push({ k: "p", text: "پیشنهادهای بهبود: " + (g.t11 || "—") });
    E.EV_YESNO.forEach(([kk, l]) => blocks.push({ k: "p", text: `${l} — ${g[kk as "y12"] || "—"}` }));
    blocks.push({ k: "p", text: "ارزش افزوده: " + (g.t15 || "—") });
    if (g.nt) blocks.push({ k: "p", text: "نظرات تکمیلی: " + g.nt });
    const a: (string | number)[][] = [...hd, ["پرسش", "امتیاز"]];
    E.EV_QUESTIONS.forEach((q, i) => a.push([`${i + 1}- ${q}`, s[i] || ""]));
    a.push(["میانگین رضایت (۱ تا ۹)", r2(E.evM(s.slice(0, 9)))], ["پیشنهادهای بهبود فرایند جایزه", g.t11 ?? ""]);
    E.EV_YESNO.forEach(([kk, l]) => a.push([l, g[kk as "y12"] ?? ""]));
    a.push(["ارزش افزوده حضور در فرایند جایزه", g.t15 ?? ""], ["نظرات تکمیلی", g.nt ?? ""]);
    sheets = [{ name: "فرم ۲", rows: a, widths: [60, 40] }];
  } else {
    const rows = E.rows(pid, only), ag = E.aggregate(rows), f2 = E.form2Rows(pid, only);
    blocks.push({ k: "band", text: "نتیجه کلی هر ارزیاب" });
    blocks.push({ k: "table", head: ["رتبه", "ارزیاب", "تعداد نظر", "میانگین", "جمع‌بندی", "ارشدی", "سطح"], rows: ag.length ? ag.map((x, i) => [fa(i + 1), x.en, fa(x.n), f(x.avg), f(x.ov), f(x.sr), E.evBand(x.avg)]) : [["—", "", "", "", "", "", ""]] });
    blocks.push({ k: "band", text: "میانگین هر محور" });
    blocks.push({ k: "table", head: ["ارزیاب", ...T.map((_, i) => `محور ${fa(i + 1)}`)], rows: ag.map((x) => [x.en, ...x.s.map(f)]) });
    blocks.push({ k: "p", muted: true, text: T.map((s, i) => `${fa(i + 1)}- ${s.t}`).join(" · ") });
    if (rows.length) { blocks.push({ k: "band", text: "جدول تفصیلی" }); blocks.push({ k: "table", head: ["تکمیل‌کننده ← ارزیابی‌شونده", "میانگین", "جمع‌بندی", "ارشدی", "رضایت", "نظر کلی"], rows: rows.map((r) => [`${r.fl} ← ${r.en}`, f(r.avg), f(r.ov), f(r.sr), f(r.m2), f(r.o2)]) }); }
    if (f2.length) { blocks.push({ k: "band", text: "میانگین پرسش‌های فرم ۲" }); blocks.push({ k: "table", head: ["پرسش", "میانگین"], widths: [5, 1], rows: E.EV_QUESTIONS.map((q, i) => [`${fa(i + 1)}- ${q}`, f(E.evM(f2.map((x) => x.s[i] || 0)))]) }); }
    const a: (string | number)[][] = [...hd, ["رتبه", "ارزیاب", "تعداد نظر", ...T.map((s, i) => `محور ${i + 1} - ${s.t}`), "میانگین", "جمع‌بندی کلی", "توانایی ارزیاب ارشدی", "سطح"]];
    ag.forEach((x, i) => a.push([i + 1, x.en, x.n, ...x.s.map((v) => r2(v)), r2(x.avg), r2(x.ov), r2(x.sr), E.evBand(x.avg)]));
    const b: (string | number)[][] = [["سال", "سازمان", "کد سازمان", "تکمیل‌کننده", "ارزیابی‌شونده", "عنوان", ...T.map((_, i) => String(i + 1)), "میانگین", "جمع‌بندی کلی", "توانایی ارشدی", "میانگین رضایت", "نظر کلی"]];
    rows.forEach((r) => b.push([p.year ?? "", p.org ?? "", p.orgCode ?? "", r.fl, r.en, "ارزیاب " + E.evaluatorNo(r.en), ...r.s.map((v) => v || ""), r2(r.avg), r.ov || "", r.sr || "", r2(r.m2), r.o2 || ""]));
    const c: (string | number)[][] = [["پرسش", "میانگین"], ...E.EV_QUESTIONS.map((q, i) => [`${i + 1}- ${q}`, r2(E.evM(f2.map((x) => x.s[i] || 0)))] as (string | number)[])];
    sheets = [{ name: "نتایج کلی", rows: a, widths: [8, 24, 10, ...T.map(() => 14), 12, 12, 14, 12] }, { name: "جدول تفصیلی", rows: b, widths: [8, 20, 12, 22, 22, 14] }, { name: "فرم ۲ - میانگین", rows: c, widths: [70, 12] }];
  }
  return { title: TITLE[k], file: `${FILE[k]}-${p.code}`, blocks, sheets, landscape: k === "res" };
}
