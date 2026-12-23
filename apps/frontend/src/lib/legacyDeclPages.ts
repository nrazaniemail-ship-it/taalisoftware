/** Page-count estimate of a declaration against the call's limits (old `ZPG / zover / zlvTbl`). */
import { CRITERIA, DECL_LEVELS, RESULT_SECTIONS } from "./legacyModel";
import { listApproaches, listResults, levelTexts } from "./legacyDeclData";
import type { Declaration } from "./legacyDecl";

export type PageEstimate = Record<"a" | "b" | "c" | "d", number>;
const T = (t: string): number => (t.trim() ? t.split("\n").reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 72)), 0) / 58 : 0);

export function estimatePages(p: Declaration): PageEstimate {
  const L = levelTexts(p), r: PageEstimate = { a: 0, b: 0, c: 0, d: 0 };
  if (p.lv === "c") {
    r.a = T(L.a); r.b = T(L.b); r.c = T(L.c);
    r.d = L.pr.reduce((t, x) => t + (x.n || x.e.some((y) => y.trim()) ? T(x.n) + x.e.reduce((u, y) => u + T(y) + 1.2 / 58, 0) : 0), 0);
    return r;
  }
  r.a = L.k.reduce((t, x) => t + (x.trim() ? T(x) + 1.5 / 58 : 0), 0);
  let ln = 0;
  for (let c = 0; c < 6; c++) CRITERIA[c]!.s.forEach((_, i) => {
    const ls = listApproaches(p.id, c, i);
    if (ls.length) ln += 2.5;
    ls.forEach((a) => { ln += 1.9; a.x.forEach((x) => { ln += Math.max(1, Math.ceil(x.length / 60)) + 0.4; }); });
  });
  r.b = ln / 62;
  let n = 0;
  RESULT_SECTIONS.forEach((rr, i) => rr[1].forEach((_, q) => { n += listResults(p.id, i, q).length; }));
  r.c = n / 8 + (n ? 0.3 : 0);
  if (p.lv === "a") r.d = T(L.gl);
  return r;
}
/** Parts (and the total) whose estimate is above the limit. */
export function overLimit(p: Declaration): string[] {
  const Z = DECL_LEVELS[p.lv]; if (!Z) return [];
  const e = estimatePages(p), o = Z.parts.filter((q) => e[q.k as keyof PageEstimate] > q.mx + 0.05).map((q) => `${q.l}) ${q.n}`);
  if (Object.values(e).reduce((a, b) => a + b, 0) > Z.tot + 0.05) o.push("مجموع صفحات");
  return o;
}
