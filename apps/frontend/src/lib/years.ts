/** Persian-year helpers for the Center's yearly history (completed projects, registered organizations). */
export const jalaliYear = (d: Date = new Date()): number => Number(new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", { year: "numeric" }).format(d).replace(/\D/g, ""));
export const faYear = (y: number): string => String(y).replace(/\d/g, (c) => "۰۱۲۳۴۵۶۷۸۹"[Number(c)]!);
/** Year a project belongs to: the year in its code («PRJ-1404-007»), else the year it was completed. */
export function projectYear(p: { code?: string; result?: { completedAt?: string } }): number {
  const m = /^PRJ-(\d{4})-/.exec(p.code ?? "");
  if (m) return Number(m[1]);
  return p.result?.completedAt ? jalaliYear(new Date(p.result.completedAt)) : jalaliYear();
}
/** Years to offer as buttons: the current year first, then every earlier year found in the data, newest first. */
export const yearsOf = (found: number[], current: number = jalaliYear()): number[] => Array.from(new Set([current, ...found])).sort((a, b) => b - a);
