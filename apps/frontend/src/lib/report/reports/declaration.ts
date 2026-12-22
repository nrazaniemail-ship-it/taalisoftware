/** Declaration (اظهارنامه) report: PDF and Word. */
import { APPROACH_PARTS, CRITERIA, DECL_LEVELS, KEY_INFO_FIELDS, PROJECT_ELEMENTS, RESULT_SECTIONS } from "../../legacyModel";
import { listDeclarations, toFa } from "../../legacyDecl";
import { levelTexts, listApproaches, listResults } from "../../legacyDeclData";
import { readState } from "../../legacyPeople";
import type { Block, ReportDoc } from "../model";
import { chartDataUri } from "../svg";
import { assignmentRows } from "./evaluation";

const pd = (s: string | number) => toFa(String(s));
const yearOf = (date: string) => { const n = +date.replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).slice(0, 4); return n || 1405; };

export function declarationReport(id: string): ReportDoc | null {
  const p = listDeclarations().find((x) => x.id === id); if (!p) return null;
  const L = levelTexts(p), lv = DECL_LEVELS[p.lv];
  const title = `${p.lv && lv ? `اظهارنامه ${lv.n}` : "اظهارنامه تعالی سازمانی"} سال ${pd(yearOf(p.date))}`;
  const ev = (readState().p as { ev?: string } | undefined)?.ev || "—";
  const blocks: Block[] = [{ k: "table", labelCol: false, widths: [1.4, 2, 0.8, 1.4], rows: [["نام پروژه اظهارنامه", p.name, "کد", p.code], ["تاریخ", p.date, "ارزیاب", ev]] }];
  const asg = assignmentRows(p);
  if (asg.length) blocks.push({ k: "h", level: 3, text: "تقسیم کار (انجام‌دهندهٔ هر معیار)" }, { k: "table", rows: asg, labelCol: true });
  const text = (t: string): Block => ({ k: "p", text: t.trim() ? t : "—" });
  const part = (t: string): Block => ({ k: "band", text: t });

  const enablers = (): Block[] => {
    const out: Block[] = [];
    CRITERIA.slice(0, 6).forEach((x, c) => {
      out.push({ k: "band", text: `معیار ${pd(c + 1)}: ${x.n}` });
      x.s.forEach(([n], i) => {
        out.push({ k: "band", sub: true, text: `${pd(c + 1)}-${pd(i + 1)} ${n}` });
        listApproaches(p.id, c, i).forEach((a, k) => out.push({ k: "table", labelCol: true, widths: [1, 3], rows: [["کد / عنوان رویکرد", `${pd(`${c + 1}-${i + 1}-${k + 1}`)}- ${a.t}`], ...APPROACH_PARTS.map((l, j) => [l, a.x[j] ?? ""])] }));
      });
    });
    return out;
  };
  const results = (withHeading: boolean): Block[] => {
    const out: Block[] = [];
    if (withHeading) out.push({ k: "pagebreak" }, { k: "band", text: "معیار ۷: نتایج" });
    RESULT_SECTIONS.forEach((r, i) => {
      out.push({ k: "band", sub: true, text: `${pd(`7-${i + 1}`)} ${r[0]}` });
      r[1].forEach((pn, q) => {
        out.push({ k: "h", level: 4, text: `${pd(`7-${i + 1}-${q + 1}`)} ${pn}` });
        const list = listResults(p.id, i, q);
        if (!list.length) { out.push({ k: "p", text: "—" }); return; }
        out.push({ k: "grid", cols: 2, width: 285, items: list.map((x, n) => ({ title: `${pd(`7-${i + 1}-${q + 1}-${n + 1}`)}: ${x.name} (${x.unit})${x.key ? " *" : ""}`, accent: !!x.key, src: chartDataUri(x.pts, !!x.key) })) });
      });
    });
    return out;
  };

  if (p.lv === "c" && lv) {
    ["a", "b", "c"].forEach((k, i) => blocks.push(part(`${lv.parts[i]!.l}) ${lv.parts[i]!.n}`), text(L[k as "a"])));
    blocks.push(part(`د) ${lv.parts[3]!.n}`));
    L.pr.forEach((x, i) => blocks.push({ k: "band", sub: true, text: `پروژه ${pd(i + 1)}: ${x.n || "—"}` }, { k: "table", labelCol: true, widths: [1, 3], rows: PROJECT_ELEMENTS.map((l, j) => [l, x.e[j] ?? ""]) }));
  } else {
    if (p.lv) { blocks.push(part("الف) اطلاعات کلیدی")); KEY_INFO_FIELDS.forEach(([n], i) => blocks.push({ k: "h", level: 3, text: n }, text(L.k[i] ?? ""))); blocks.push(part("ب) توانمندسازها")); }
    blocks.push(...enablers());
    if (p.lv) blocks.push({ k: "pagebreak" }, part("ج) نتایج"), ...results(false));
    else blocks.push(...results(true));
    if (p.lv === "a") blocks.push(part("د) تعریف واژه‌های خاص و تخصصی"), text(L.gl));
  }
  return { title, file: `اظهارنامه-${p.code}`, blocks };
}
