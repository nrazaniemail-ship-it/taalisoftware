/** Improvement basket report (PDF / Excel) and the single-project schedule form (print). */
import { averageOf, getBasket, listManagers, listProjects, subLabel, type ImproveProject } from "../../legacyBasket";
import { toFa } from "../../legacyDecl";
import { readState } from "../../legacyPeople";
import type { Block, ReportDoc } from "../model";

const fa = (n: number) => toFa(String(Math.round(n)));
const prep = () => (readState().p as { ev?: string } | undefined)?.ev || "";
const mgrName = (id: string) => listManagers().find((m) => m.id === id)?.name ?? "";

export function basketReport(id: string): ReportDoc | null {
  const b = getBasket(id); if (!b) return null;
  const l = listProjects(id);
  const rows = l.map((p, i) => [fa(i + 1), p.code, p.name, subLabel(p.sub) || "—", mgrName(p.mgr) || "—", `${fa(+p.pp || 0)}٪`, `${fa(+p.pf || 0)}٪`]);
  const blocks: Block[] = [
    { k: "table", widths: [1, 2, 1.2, 2], rows: [["کد سبد", b.code, "نام سبد", b.name], ["تاریخ", b.date, "تهیه‌کننده", prep() || "—"], ["تعداد پروژه", fa(l.length), "میانگین پیشرفت (برنامه‌ای / فیزیکی)", `${fa(averageOf(l, "pp"))}٪ / ${fa(averageOf(l, "pf"))}٪`]] },
    { k: "table", head: ["ردیف", "کد پروژه", "نام پروژه بهبود", "زیرمعیار مرتبط", "متولی", "پیشرفت برنامه‌ای", "پیشرفت فیزیکی"], widths: [0.6, 1.3, 2.6, 2.4, 1.4, 1.1, 1.1], rows: rows.length ? rows : [["—", "", "", "", "", "", ""]] },
  ];
  const x: (string | number)[][] = [["کد سبد", b.code], ["نام سبد", b.name], ["تاریخ", b.date], ["تهیه‌کننده", prep()], [], ["ردیف", "کد پروژه", "نام پروژه بهبود", "زیرمعیار مرتبط", "متولی", "پیشرفت برنامه‌ای (٪)", "پیشرفت فیزیکی (٪)"]];
  l.forEach((p, i) => x.push([i + 1, p.code, p.name, subLabel(p.sub), mgrName(p.mgr), +p.pp || 0, +p.pf || 0]));
  return { title: "گزارش سبد پروژه‌های بهبود", file: `سبد پروژه‌های بهبود-${b.code}`, blocks, landscape: true, sheets: [{ name: "پروژه‌های بهبود", rows: x, widths: [8, 16, 36, 36, 20, 18, 18] }] };
}

/** «فرم برنامه زمان‌بندی پروژه بهبود / اقدام سریع». */
export function projectForm(basketId: string, projectId: string): ReportDoc | null {
  const P: ImproveProject | undefined = listProjects(basketId).find((x) => x.id === projectId); if (!P) return null;
  const v = (s?: string) => (s ?? "").trim() || " ";
  const acts = (P.acts ?? []).filter((a) => a.t || a.w || a.s || a.e), list = acts.length ? acts : [{ t: "", w: "", s: "", e: "" }];
  const blocks: Block[] = [
    { k: "table", labelCol: true, widths: [1, 2], rows: [["کد پروژه", P.code || "—"], ["نام پروژه", v(P.name)], ["زیرمعیار مرتبط", subLabel(P.sub) || "—"], ["متولی", mgrName(P.mgr) || "—"], ["واحد سازمانی", v(P.unit)], ["مسئول پروژه", v(P.own)], ["هدف استراتژیک", v(P.goal)], ["تاریخ شروع", v(P.start)], ["تاریخ پایان", v(P.end)], ["زمان برآوردی", v(P.est)], ["بودجه ریالی", v(P.rial)], ["بودجه ارزی", v(P.fx)], ["منبع تأمین", v(P.src)]] },
    { k: "table", head: ["ردیف", "فعالیت‌های اصلی پروژه (بین ۵ تا ۷ فعالیت)", "وزن", "زمان شروع", "زمان پایان"], widths: [0.6, 4, 0.8, 1.2, 1.2], rows: list.map((a, i) => [fa(i + 1), v(a.t), v(a.w), v(a.s), v(a.e)]) },
    { k: "table", labelCol: true, widths: [1, 2], rows: [["تهیه‌کننده", v(P.prep)], ["تأییدکننده", v(P.appr)]] },
  ];
  return { title: "فرم برنامه زمان‌بندی پروژه بهبود / اقدام سریع", file: `فرم پروژه بهبود-${P.code}`, blocks };
}
