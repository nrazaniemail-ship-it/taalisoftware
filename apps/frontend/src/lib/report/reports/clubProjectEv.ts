/** The evaluation (ارزشیابی) of one Club evaluation project as Excel / PDF / Word: team, the person's own forms, overall results (Club head) and history. */
import { toFa } from "../../legacyDecl";
import { getEvaluation } from "../../legacyEval";
import * as V from "../../legacyEv360";
import { canSeeProjectResults, projectLead, projectResults, projectTargets, projectTeam } from "../../legacyProjEv360";
import { ROLE_LABEL } from "../../legacyPeople";
import type { Block, ReportDoc } from "../model";

const fa = (n: number | string) => toFa(String(n));
const f2 = (v: number) => (v > 0 ? fa(Math.round(v * 100) / 100) : "—");
const date = (t: number) => (t ? new Date(t).toLocaleString("fa-IR") : "—");

export function clubProjectEvReport(pid: string): ReportDoc | null {
  const p = getEvaluation(pid); if (!p) return null;
  const me = V.currentMember(), T = V.axes(), team = projectTeam(p), lead = projectLead(p);
  const blocks: Block[] = [
    { k: "h", level: 2, text: `ارزشیابی پروژه — ${p.name}` },
    { k: "table", labelCol: true, widths: [1, 3], rows: [["کد پروژه", p.code], ["تاریخ", p.date], ["سرارزیاب", lead?.n ?? "—"]] },
    { k: "table", head: ["عضو تیم", "نقش", "فرم ۱", "فرم ۲ (نظرسنجی)"], rows: team.map((x) => [x.n, x.id === lead?.id ? "سرارزیاب" : ROLE_LABEL[x.r], V.submittedAt(pid, x.n, "f1") ? "ثبت نهایی" : "—", V.submittedAt(pid, x.n, "f2") ? "ثبت نهایی" : "—"]) },
  ];
  const mine = me ? V.getRecord(pid, me.n) : null;
  if (me && mine?.f1?.sc && Object.keys(mine.f1.sc).length) {
    const cols = projectTargets(p, me), sc = mine.f1.sc;
    blocks.push({ k: "h", level: 3, text: "فرم ۱ — فرم من" });
    blocks.push({ k: "table", head: ["محور", ...cols.map((c) => c.n)], rows: [
      ...T.map((a, k) => [`${fa(k + 1)}. ${a.t}`, ...cols.map((c) => f2(V.evN(sc[c.n]?.s?.[k])))]),
      ["جمع‌بندی", ...cols.map((c) => f2(V.evN(sc[c.n]?.ov)))], ["توانایی ارشدی", ...cols.map((c) => f2(V.evN(sc[c.n]?.sr)))],
    ] });
    if (mine.f1.gen) blocks.push({ k: "p", text: `نظرات تکمیلی: ${mine.f1.gen}` });
  }
  if (mine?.f2?.s?.some(V.evN)) {
    const s = mine.f2.s.map(V.evN);
    blocks.push({ k: "h", level: 3, text: "فرم ۲ — نظرسنجی جایزه (فرم من)" }, { k: "table", head: ["پرسش", "امتیاز"], widths: [5, 1], rows: V.EV_QUESTIONS.map((q, i) => [`${fa(i + 1)}- ${q}`, f2(s[i] ?? 0)]) });
    if (mine.f2.t11) blocks.push({ k: "p", text: `پیشنهادها: ${mine.f2.t11}` });
  }
  if (canSeeProjectResults(me)) {
    const r = projectResults(p);
    if (r.aggregate.length) {
      blocks.push({ k: "h", level: 3, text: "نتایج کلی" }, { k: "table", head: ["ارزیاب", "تعداد فرم", ...T.map((_, k) => `محور ${fa(k + 1)}`), "میانگین", "جمع‌بندی", "ارشدی"], rows: r.aggregate.map((a) => [a.en, fa(a.n), ...a.s.map(f2), f2(a.avg), f2(a.ov), f2(a.sr)]) });
      blocks.push({ k: "table", head: ["تکمیل‌کننده", "ارزیابی‌شونده", "میانگین", "جمع‌بندی", "ارشدی"], rows: r.rows.map((x) => [x.fl, x.en, f2(x.avg), f2(x.ov), f2(x.sr)]) });
    }
    if (r.form2.length) {
      blocks.push({ k: "h", level: 3, text: `نظرسنجی جایزه — میانگین رضایت ${f2(V.evM(r.form2.map((x) => x.m2)))}` });
      blocks.push({ k: "table", head: ["پرسش", "میانگین"], widths: [5, 1], rows: V.EV_QUESTIONS.map((q, i) => [`${fa(i + 1)}- ${q}`, f2(V.evM(r.form2.map((x) => x.s[i] ?? 0)))]) });
      blocks.push({ k: "table", head: ["پاسخ‌دهنده", "پیشنهادها", "ارزش افزوده", "نظرات"], rows: r.form2.map((x) => [x.fl, x.g.t11 || "—", x.g.t15 || "—", x.g.nt || "—"]) });
    }
  }
  const log = V.getLog(pid);
  if (log.length) blocks.push({ k: "h", level: 3, text: "سوابق ارزشیابی" }, { k: "table", head: ["زمان", "فرد", "عملیات"], rows: log.map((x) => [date(x.at), x.name, x.text]) });
  return { title: `ارزشیابی پروژه ${p.code}`, file: `ارزشیابی-${p.code}`, blocks, landscape: true };
}
