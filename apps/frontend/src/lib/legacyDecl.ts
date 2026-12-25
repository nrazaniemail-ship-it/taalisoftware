/**
 * Declarations (اظهارنامه) of the old app, read and written in the same browser storage («taali2»)
 * so the React list and the old inner forms always agree. Progress rules are a port of the old `zcomp`.
 */
import { CRITERIA, DECL_LEVELS, RESULT_SECTIONS } from "./legacyModel";
import { listPeople, mutateState, readState, type Person } from "./legacyPeople";

export interface Declaration {
  id: string; code: string; name: string; date: string; by?: string; lv: string; mode?: string; open?: number;
  own?: string; ol?: number; asg?: Record<string, string>; lx?: Record<string, unknown>;
}
interface Approach { x?: string[] }
interface ResultRow { pts?: { a?: unknown }[] }
interface DeclData { ap?: Record<string, Approach[]>; rs?: Record<string, ResultRow[]> }
type Raw = Record<string, unknown> & { decl?: Declaration[]; dd?: Record<string, DeclData>; zseq?: number; dzp?: string; p?: { me?: string } };

const ROLE_LEVEL: Record<string, number> = { z: 1, e: 2, h: 3, m: 3 };
export const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);
export const persianDate = (d = new Date()) => new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const persianYear = () => new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", { year: "numeric" }).format(new Date()).replace(/\D/g, "");

const me = (): Person | null => { const id = (readState() as Raw).p?.me; return listPeople().find((x) => x.id === id) ?? null; };
/** Center pages act as the head evaluator (old `?center=1`). */
let centerMode = false;
export const setCenterMode = (v: boolean): void => { centerMode = v; };
export const myLevel = (): number => { if (centerMode) return 3; if (!listPeople().some((x) => x.r === "h")) return 3; const m = me(); return m ? ROLE_LEVEL[m.r] ?? 1 : 0; };

/** Declarations the signed-in person is allowed to see (same rule as the old `vis`). */
export function listDeclarations(): Declaration[] {
  const all = (((readState() as Raw).decl) ?? []).filter((x) => x && typeof x === "object");
  const m = me();
  if (!m || myLevel() >= 3) return all;
  return all.filter((x) => !x.own || x.own === m.id || (x.ol ?? 0) < myLevel() || Object.values(x.asg ?? {}).includes(m.id));
}
export const levelName = (lv: string) => DECL_LEVELS[lv]?.n ?? "";

const flc = (a: Approach) => (a.x ?? []).filter((v) => String(v ?? "").trim()).length;
const subp = (d: DeclData | undefined, c: number, i: number) => Math.max(0, ...((d?.ap?.[`${c}.${i}`] ?? []).map((a) => flc(a) / 4)));
const rp = (d: DeclData | undefined, i: number, p: number) => {
  const l = d?.rs?.[`${i}.${p}`] ?? [];
  return l.some((r) => (r.pts ?? []).filter((q) => q.a !== "" && q.a !== undefined).length >= 2) ? 1 : l.length ? 0.5 : 0;
};
const cp = (d: DeclData | undefined, c: number): number => {
  if (c < 6) return CRITERIA[c]!.s.reduce((t, _, i) => t + subp(d, c, i), 0) / CRITERIA[c]!.s.length;
  let t = 0, n = 0;
  RESULT_SECTIONS.forEach((r, i) => r[1].forEach((_, p) => { t += rp(d, i, p); n++; }));
  return t / n;
};
/** Progress 0..1 of criterion `c` (0..6) / of one subcriterion / one result indicator list. */
export function criterionProgress(id: string, c: number): number { return cp(((readState() as Raw).dd ?? {})[id], c); }
export function subProgress(id: string, c: number, i: number): number { return subp(((readState() as Raw).dd ?? {})[id], c, i); }
export function resultProgress(id: string, i: number, p: number): number { return rp(((readState() as Raw).dd ?? {})[id], i, p); }
const lx = (p: Declaration) => {
  const L = (p.lx ?? {}) as { k?: unknown[]; a?: unknown; b?: unknown; c?: unknown; gl?: unknown; pr?: { e?: unknown[] }[] };
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  return { k: Array.from({ length: 6 }, (_, i) => s(L.k?.[i])), a: s(L.a), b: s(L.b), c: s(L.c), gl: s(L.gl), pr: Array.from({ length: 3 }, (_, i) => ({ e: Array.from({ length: 4 }, (_, j) => s(L.pr?.[i]?.e?.[j])) })) };
};
/** Completion percentage 0..100, same formula as the old app. */
export function completion(p: Declaration): number {
  const d = ((readState() as Raw).dd ?? {})[p.id];
  const L = lx(p), f = (t: string) => (t.trim() ? 1 : 0);
  if (DECL_LEVELS[p.lv]) {
    if (p.lv === "c") return Math.round((f(L.a) + f(L.b) + f(L.c) + L.pr.reduce((t, x) => t + x.e.reduce((u, y) => u + f(y), 0), 0)) / 15 * 100);
    const k = L.k.reduce((t, x) => t + f(x), 0) / 6, cs = [0, 1, 2, 3, 4, 5, 6].reduce((t, c) => t + cp(d, c), 0);
    return p.lv === "a" ? Math.round((cs + k + f(L.gl)) / 9 * 100) : Math.round((cs + k) / 8 * 100);
  }
  return Math.round([0, 1, 2, 3, 4, 5, 6].reduce((t, c) => t + cp(d, c), 0) / 7 * 100);
}
export const assignedSteps = (p: Declaration) => Object.values(p.asg ?? {}).filter(Boolean).length;

export function createDeclaration(input: { name: string; by: string; lv: string }): string {
  const name = input.name.trim();
  if (!name) throw new Error("نام پروژه اظهارنامه را وارد کنید.");
  if (!DECL_LEVELS[input.lv]) throw new Error("انتخاب سطح اظهارنامه الزامی است.");
  let id = "";
  mutateState((s) => {
    const r = s as unknown as Raw;
    const m = s.people.find((x) => x.id === s.p.me);
    const lvl = s.people.some((x) => x.r === "h") ? (m ? ROLE_LEVEL[m.r] ?? 1 : 0) : 3;
    const asg: Record<string, string> = {};
    if (m && lvl < 3) for (let c = 0; c < 7; c++) asg[c] = m.id;
    r.decl = r.decl ?? [];
    r.dd = r.dd ?? {};
    r.zseq = (Number(r.zseq) || 0) + 1;
    id = "z" + Date.now() + Math.floor(Math.random() * 1000).toString(36);
    r.decl.push({ lv: input.lv, id, code: `AZ-${persianYear()}-${String(r.zseq).padStart(3, "0")}`, ...(m ? { own: m.id, ol: ROLE_LEVEL[m.r] ?? 1 } : {}), asg, name, by: input.by.trim(), date: persianDate(), open: 1, mode: "m" } as Declaration);
    r.dzp = id;
  });
  return id;
}
export function updateDeclaration(id: string, patch: { name?: string; date?: string; by?: string }): void {
  mutateState((s) => {
    const p = ((s as unknown as Raw).decl ?? []).find((x) => x.id === id);
    if (!p) return;
    if (patch.name !== undefined && patch.name.trim()) p.name = patch.name.trim();
    if (patch.date !== undefined && patch.date.trim()) p.date = patch.date.trim();
    if (patch.by !== undefined) p.by = patch.by.trim();
  });
}
/** «روش تکمیل اطلاعات»: "m" manual, "a" automatic (fill from an uploaded Word file). */
export function setDeclarationMode(id: string, mode: "m" | "a"): void { mutateState((s) => { const p = ((s as unknown as Raw).decl ?? []).find((x) => x.id === id); if (p) p.mode = mode; }); }
export function toggleOpen(id: string): void {
  mutateState((s) => { const p = ((s as unknown as Raw).decl ?? []).find((x) => x.id === id); if (p) p.open = p.open === 0 ? 1 : 0; });
}
export function removeDeclaration(id: string): void {
  mutateState((s) => {
    const r = s as unknown as Raw;
    r.decl = (r.decl ?? []).filter((x) => x.id !== id);
    if (r.dd) delete r.dd[id];
    if (r.dzp === id || !r.decl.some((x) => x.id === r.dzp)) r.dzp = r.decl[0]?.id ?? "";
  });
}
/** The old inner forms work on the «current declaration»; pick it before opening them. */
export function selectDeclaration(id: string): void { mutateState((s) => { (s as unknown as Raw).dzp = id; }); }
