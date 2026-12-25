/**
 * Improvement baskets (سبد بهبود) and improvement projects of the old app, kept in the same «taali2»
 * storage so the old print/Excel outputs and the React pages always agree.
 */
import { CRITERIA, RESULT_SECTIONS } from "./legacyModel";
import { mutateState, readState } from "./legacyPeople";
import { myLevel, persianDate } from "./legacyDecl";
import { CONSENSUS, LEVEL_VALUES, getLevels, totalScore } from "./legacyEval";

export interface Activity { t: string; w: string; s: string; e: string }
export interface Basket { id: string; code: string; name: string; date: string; ev?: string; open?: number; own?: string; ol?: number }
export interface ImproveProject {
  id: string; code: string; abbr: string; seq: number; year: string; name: string; sub: string; mgr: string; pp: number; pf: number; open?: number; fbid?: string;
  unit?: string; goal?: string; own?: string; start?: string; end?: string; est?: string; rial?: string; fx?: string; src?: string; prep?: string; appr?: string; acts?: Activity[];
}
export interface Manager { id: string; name: string; abbr: string }
export interface EvalProject { id: string; name: string; code?: string; fb?: { a?: { id: string; t?: string; k?: string }[] } }
type Raw = Record<string, unknown> & {
  ib?: Basket[]; ibd?: Record<string, { prj: ImproveProject[] }>; ibp?: string; ibseq?: number; mgrs?: Manager[]; projects?: EvalProject[];
  p?: { me?: string }; people?: { id: string; r: string }[];
};
type MutState = Parameters<Parameters<typeof mutateState>[0]>[0];
const raw = () => readState() as Raw;
const rawOf = (s: MutState) => s as unknown as Raw;
const ROLE_LEVEL: Record<string, number> = { z: 1, e: 2, h: 3, m: 3 };
const uid = (p: string) => p + Date.now() + Math.floor(Math.random() * 1000).toString(36);
const year = () => new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", { year: "numeric" }).format(new Date()).replace(/\D/g, "");

/** Every subcriterion the improvement projects can be tied to: [key, "1-2 title"]. */
export const SUB_OPTIONS: { group: string; items: [string, string][] }[] = [
  ...CRITERIA.slice(0, 6).map((c, ci) => ({ group: c.n, items: c.s.map((s, i): [string, string] => [`${ci}.${i}`, `${ci + 1}-${i + 1} ${s[0]}`]) })),
  { group: CRITERIA[6]!.n, items: RESULT_SECTIONS.map((r, i): [string, string] => [`6.${i}`, `7-${i + 1} ${r[0]}`]) },
];
export const subLabel = (k: string) => SUB_OPTIONS.flatMap((g) => g.items).find((x) => x[0] === k)?.[1] ?? "";

export const listManagers = (): Manager[] => raw().mgrs ?? [];
export function addManager(name: string, abbr: string): string {
  const n = name.trim(), a = abbr.trim().toUpperCase();
  if (!n || !a) throw new Error("نام و حروف اختصاری مدیر را وارد کنید.");
  const id = uid("m");
  mutateState((s) => { const r = rawOf(s); r.mgrs = r.mgrs ?? []; r.mgrs.push({ id, name: n, abbr: a }); });
  return id;
}
export function removeManager(id: string): void { mutateState((s) => { const r = rawOf(s); r.mgrs = (r.mgrs ?? []).filter((x) => x.id !== id); }); }

const me = () => { const r = raw(); return (r.people ?? []).find((x) => x.id === r.p?.me) ?? null; };
/** Baskets visible to the signed-in person (same rule as the old `vis`). */
export function listBaskets(): Basket[] {
  const all = (raw().ib ?? []).filter((x) => x && typeof x === "object");
  const m = me();
  if (!m || myLevel() >= 3) return all;
  return all.filter((x) => !x.own || x.own === m.id || (x.ol ?? 0) < myLevel());
}
export const getBasket = (id: string): Basket | null => listBaskets().find((b) => b.id === id) ?? null;
export const evaluationProjects = (): EvalProject[] => raw().projects ?? [];
export const evaluationProjectName = (id?: string): string => evaluationProjects().find((p) => p.id === id)?.name ?? "";
/** Evaluation projects that do not have a basket yet. */
export const availableEvaluations = (): EvalProject[] => { const used = new Set((raw().ib ?? []).map((b) => b.ev)); return evaluationProjects().filter((p) => !used.has(p.id)); };

export function createBasket(evId: string): string {
  let id = "";
  mutateState((s) => {
    const r = rawOf(s), ev = (r.projects ?? []).find((x) => x.id === evId);
    if (!ev) throw new Error("پروژه ارزیابی پیدا نشد.");
    r.ib = r.ib ?? []; r.ibd = r.ibd ?? {};
    if (r.ib.some((b) => b.ev === evId)) throw new Error("برای این پروژه ارزیابی قبلاً سبد بهبود ثبت شده است.");
    const m = (r.people ?? []).find((x) => x.id === r.p?.me);
    r.ibseq = (Number(r.ibseq) || 0) + 1;
    id = uid("b");
    r.ib.push({ id, ...(m ? { own: m.id, ol: ROLE_LEVEL[m.r] ?? 1 } : {}), ev: evId, code: `SB-${year()}-${String(r.ibseq).padStart(3, "0")}`, name: ev.name, date: persianDate(), open: 1 });
    r.ibd[id] = { prj: [] };
    r.ibp = id;
  });
  return id;
}
export function updateBasket(id: string, patch: { name?: string; date?: string }): void {
  mutateState((s) => {
    const b = (rawOf(s).ib ?? []).find((x) => x.id === id);
    if (!b) return;
    if (patch.name?.trim()) b.name = patch.name.trim();
    if (patch.date?.trim()) b.date = patch.date.trim();
  });
}
export function removeBasket(id: string): void {
  mutateState((s) => {
    const r = rawOf(s);
    r.ib = (r.ib ?? []).filter((x) => x.id !== id);
    if (r.ibd) delete r.ibd[id];
    if (r.ibp === id || !(r.ib ?? []).some((x) => x.id === r.ibp)) r.ibp = r.ib[0]?.id ?? "";
  });
}

export const listProjects = (bid: string): ImproveProject[] => raw().ibd?.[bid]?.prj ?? [];
export const averageOf = (l: ImproveProject[], k: "pp" | "pf"): number => (l.length ? l.reduce((t, x) => t + (Number(x[k]) || 0), 0) / l.length : 0);
const prjList = (s: MutState, bid: string) => { const r = rawOf(s); r.ibd = r.ibd ?? {}; return (r.ibd[bid] = r.ibd[bid] ?? { prj: [] }).prj; };

/** Adds an empty improvement project (not yet coded; the code is built when the form is saved). */
export function addProject(bid: string, init: { sub?: string; goal?: string; fbid?: string } = {}): string {
  const id = uid("i");
  mutateState((s) => { prjList(s, bid).push({ id, code: "", abbr: "", seq: 0, year: year(), name: "", sub: init.sub ?? "", mgr: "", pp: 0, pf: 0, open: 1, goal: init.goal ?? "", ...(init.fbid ? { fbid: init.fbid } : {}) }); });
  return id;
}
export interface ProjectForm {
  name: string; sub: string; mgr: string; pp: number; pf: number;
  unit: string; goal: string; own: string; start: string; end: string; est: string; rial: string; fx: string; src: string; prep: string; appr: string; acts: Activity[];
}
const clamp = (v: unknown) => Math.min(100, Math.max(0, Number(v) || 0));
export function saveProject(bid: string, pid: string, f: ProjectForm): void {
  mutateState((s) => {
    const l = prjList(s, bid), P = l.find((x) => x.id === pid);
    if (!P) return;
    const t = (v: string) => (v ?? "").trim();
    P.unit = t(f.unit); P.goal = t(f.goal); P.own = t(f.own); P.start = t(f.start); P.end = t(f.end); P.est = t(f.est);
    P.rial = t(f.rial); P.fx = t(f.fx); P.src = t(f.src); P.prep = t(f.prep); P.appr = t(f.appr);
    P.acts = f.acts.map((a) => ({ t: t(a.t), w: t(a.w), s: t(a.s), e: t(a.e) }));
    P.name = t(f.name) || P.name; P.sub = f.sub; P.mgr = f.mgr; P.pp = clamp(f.pp); P.pf = clamp(f.pf);
    const m = (rawOf(s).mgrs ?? []).find((x) => x.id === P.mgr), ab = m ? m.abbr : "XX";
    if (!P.code || P.abbr !== ab) {
      P.abbr = ab;
      P.seq = l.filter((x) => x !== P && x.abbr === ab).reduce((n, x) => Math.max(n, x.seq || 0), 0) + 1;
      P.code = `${P.year || year()}-${ab}-${String(P.seq).padStart(2, "0")}`;
    }
  });
}
export function toggleProjectOpen(bid: string, pid: string): void { mutateState((s) => { const P = prjList(s, bid).find((x) => x.id === pid); if (P) P.open = P.open === 0 ? 1 : 0; }); }
export function removeProject(bid: string, pid: string): void {
  mutateState((s) => { const r = rawOf(s); if (r.ibd?.[bid]) r.ibd[bid].prj = r.ibd[bid].prj.filter((x) => x.id !== pid); });
}
/** Improvement areas typed by the assessor in the evaluation feedback report. */
export function feedbackGaps(b: Basket): { id: string; t: string; k: string; count: number }[] {
  const ev = evaluationProjects().find((x) => x.id === b.ev);
  if (!ev) return [];
  const l = listProjects(b.id);
  return (ev.fb?.a ?? []).filter((x) => (x.t ?? "").trim()).map((x) => ({ id: x.id, t: (x.t ?? "").trim(), k: x.k ?? "", count: l.filter((y) => y.fbid === x.id || (x.k && y.sub === x.k)).length }));
}

/* ---------- score based gap suggestions ---------- */
export interface GapSettings { th: number; n: number; imp: number[] }
export const GAP_IMPORTANCE: [number, string][] = [[1, "×۱ — عادی"], [1.5, "×۱٫۵ — مهم"], [2, "×۲ — مهم‌تر"], [3, "×۳ — حیاتی"]];
export const DEFAULT_GAP: GapSettings = { th: 75, n: 8, imp: [1, 1, 1, 1, 1, 1, 1] };
export function getGapSettings(): GapSettings {
  const g = ((raw().p ?? {}) as { gp?: Partial<GapSettings> }).gp ?? {};
  return {
    th: Number(g.th) >= 10 && Number(g.th) <= 100 ? Number(g.th) : DEFAULT_GAP.th,
    n: Number(g.n) >= 1 ? Number(g.n) : DEFAULT_GAP.n,
    imp: Array.isArray(g.imp) && g.imp.length === 7 ? g.imp.map((v) => Number(v) || 1) : [...DEFAULT_GAP.imp],
  };
}
export function saveGapSettings(g: GapSettings | null): void {
  mutateState((s) => { const p = s.p as Record<string, unknown>; if (g) p.gp = g; else delete p.gp; });
}
const RESULT_SIZES = RESULT_SECTIONS.map((r) => r[1].length);
const resultSection = (i: number) => { let q = i, s = 0; while (s < RESULT_SIZES.length - 1 && q >= RESULT_SIZES[s]!) { q -= RESULT_SIZES[s]!; s++; } return s; };
export interface ScoreGap { c: number; i: number; w: number; p: number; k: string; count: number }
/** Subcriteria whose realisation is below the threshold, most urgent first (null when the project is not scored). */
export function scoreGaps(b: Basket): ScoreGap[] | null {
  const ev = evaluationProjects().find((x) => x.id === b.ev) as (EvalProject & { lvl?: string }) | undefined;
  if (!ev || ev.lvl !== "m" || totalScore(ev.id) === 0) return ev && ev.lvl === "m" ? [] : null;
  const G = getGapSettings(), l = listProjects(b.id);
  const all = CRITERIA.flatMap((x, c) => x.s.map(([, w], i) => {
    const lv = getLevels(ev.id, CONSENSUS, c, i).slice(0, c === 6 ? 2 : 3);
    const p = lv.reduce((t, v) => t + (LEVEL_VALUES[v] ?? 0), 0) / lv.length;
    const k = c < 6 ? `${c}.${i}` : `6.${resultSection(i)}`;
    return { c, i, w, p, k, count: l.filter((y) => y.sub === k).length };
  }));
  return all.filter((x) => x.p < G.th)
    .sort((a, b2) => (100 - b2.p) * b2.w * G.imp[b2.c]! - (100 - a.p) * a.w * G.imp[a.c]!)
    .slice(0, G.n >= 50 ? 99 : G.n);
}
