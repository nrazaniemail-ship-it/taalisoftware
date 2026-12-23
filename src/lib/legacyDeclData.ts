/**
 * Inner data of one declaration (approaches, result indicators, level texts, assignments),
 * stored in the same «taali2» storage as the old app. Pure functions + localStorage, no React.
 */
import { CRITERIA, DECL_LEVELS } from "./legacyModel";
import { listPeople, mutateState, readState, type Person } from "./legacyPeople";
import { myLevel, type Declaration } from "./legacyDecl";

export interface Approach { id: string; t: string; x: string[]; open?: number }
export interface Point { y: string; a: string; t: string }
export interface ResultRow { id: string; name: string; unit: string; key: number; open?: number; pts: Point[] }
interface DeclData { ap: Record<string, Approach[]>; rs: Record<string, ResultRow[]> }
type Raw = Record<string, unknown> & { decl?: Declaration[]; dd?: Record<string, DeclData>; dzp?: string; p?: { me?: string } };
type MutState = Parameters<Parameters<typeof mutateState>[0]>[0];

const raw = (): Raw => readState() as Raw;
const rawOf = (s: MutState) => s as unknown as Raw;
const uid = (p: string) => p + Date.now() + Math.floor(Math.random() * 1000).toString(36);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function currentDeclaration(): Declaration | null {
  const r = raw();
  const all = r.decl ?? [];
  return all.find((x) => x.id === r.dzp) ?? null;
}
const withDecl = (s: MutState, id: string) => (rawOf(s).decl ?? []).find((x) => x.id === id);
const withData = (s: MutState, id: string): DeclData => {
  const r = rawOf(s);
  r.dd = r.dd ?? {};
  const d = (r.dd[id] = r.dd[id] ?? { ap: {}, rs: {} });
  d.ap = d.ap ?? {}; d.rs = d.rs ?? {};
  return d;
};

export const currentPerson = (): Person | null => listPeople().find((x) => x.id === raw().p?.me) ?? null;
/** May this person work on criterion `ci` of the declaration? (head: always; else only the assignee) */
export function canEditCriterion(p: Declaration, ci: number): boolean {
  if (myLevel() >= 3) return true;
  const m = currentPerson();
  return !!m && (p.asg ?? {})[ci] === m.id;
}

export function setDeclarationLevel(id: string, lv: string): void {
  if (!DECL_LEVELS[lv]) throw new Error("سطح نامعتبر است.");
  mutateState((s) => { const p = withDecl(s, id); if (p) p.lv = lv; });
}
/** personId "" clears the assignment. */
export function setAssignee(id: string, ci: number, personId: string): void {
  mutateState((s) => {
    const p = withDecl(s, id);
    if (!p) return;
    p.asg = p.asg ?? {};
    if (personId) p.asg[ci] = personId; else delete p.asg[ci];
  });
}

/* ---- level texts (lx) ---- */
export interface LevelTexts { k: string[]; a: string; b: string; c: string; gl: string; pr: { n: string; e: string[] }[] }
export function levelTexts(p: Declaration): LevelTexts {
  const L = (p.lx ?? {}) as { k?: unknown[]; a?: unknown; b?: unknown; c?: unknown; gl?: unknown; pr?: { n?: unknown; e?: unknown[] }[] };
  return {
    k: Array.from({ length: 6 }, (_, i) => str(L.k?.[i])), a: str(L.a), b: str(L.b), c: str(L.c), gl: str(L.gl),
    pr: Array.from({ length: 3 }, (_, i) => ({ n: str(L.pr?.[i]?.n), e: Array.from({ length: 4 }, (_, j) => str(L.pr?.[i]?.e?.[j])) })),
  };
}
interface LxStore { k?: string[]; a?: string; b?: string; c?: string; gl?: string; pr?: { n: string; e: string[] }[] }
export function setLevelText(id: string, target: { key: "k"; i: number } | { key: "a" | "b" | "c" | "gl" } | { key: "prn"; i: number } | { key: "pre"; i: number; j: number }, value: string): void {
  mutateState((s) => {
    const p = withDecl(s, id);
    if (!p) return;
    const L = (p.lx = (p.lx ?? {}) as Record<string, unknown>) as LxStore;
    if (target.key === "k") { L.k = Array.isArray(L.k) ? L.k : []; L.k[target.i] = value; }
    else if (target.key === "prn" || target.key === "pre") {
      L.pr = Array.isArray(L.pr) ? L.pr : [];
      const x = (L.pr[target.i] = L.pr[target.i] ?? { n: "", e: [] });
      x.e = Array.isArray(x.e) ? x.e : [];
      if (target.key === "prn") x.n = value; else x.e[target.j] = value;
    } else L[target.key] = value;
  });
}

/* ---- approaches (criteria 1..6) ---- */
export const approachKey = (c: number, i: number) => `${c}.${i}`;
export function listApproaches(id: string, c: number, i: number): Approach[] {
  return (raw().dd?.[id]?.ap?.[approachKey(c, i)] ?? []).map((a) => ({ ...a, x: Array.from({ length: 4 }, (_, j) => str(a.x?.[j])), t: str(a.t) }));
}
export function addApproach(id: string, c: number, i: number): void {
  mutateState((s) => { const d = withData(s, id), k = approachKey(c, i); (d.ap[k] = d.ap[k] ?? []).push({ id: uid("a"), t: "", x: ["", "", "", ""], open: 1 }); });
}
export function updateApproach(id: string, c: number, i: number, aid: string, patch: { t?: string; part?: { j: number; v: string }; open?: number }): void {
  mutateState((s) => {
    const a = (withData(s, id).ap[approachKey(c, i)] ?? []).find((x) => x.id === aid);
    if (!a) return;
    if (patch.t !== undefined) a.t = patch.t;
    if (patch.part) { a.x = Array.isArray(a.x) ? a.x : ["", "", "", ""]; a.x[patch.part.j] = patch.part.v; }
    if (patch.open !== undefined) a.open = patch.open;
  });
}
export function removeApproach(id: string, c: number, i: number, aid: string): void {
  mutateState((s) => { const d = withData(s, id), k = approachKey(c, i); d.ap[k] = (d.ap[k] ?? []).filter((x) => x.id !== aid); });
}

/* ---- result indicators (criterion 7) ---- */
export const resultKey = (section: number, part: number) => `${section}.${part}`;
export function listResults(id: string, section: number, part: number): ResultRow[] {
  return raw().dd?.[id]?.rs?.[resultKey(section, part)] ?? [];
}
export function findResult(id: string, rid: string): { row: ResultRow; key: string } | null {
  const rs = raw().dd?.[id]?.rs ?? {};
  for (const [key, list] of Object.entries(rs)) { const row = (list ?? []).find((r) => r.id === rid); if (row) return { row, key }; }
  return null;
}
function yearLabel(y: number) { return y >= 1400 ? String(y) : String(y).slice(2); }
function declYear(p: Declaration | undefined): number {
  const n = Number((p?.date ?? "").replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).slice(0, 4));
  return n || 1405;
}
export function addResult(id: string, section: number, part: number): string {
  const rid = uid("r");
  mutateState((s) => {
    const y = declYear(withDecl(s, id)), d = withData(s, id), k = resultKey(section, part);
    (d.rs[k] = d.rs[k] ?? []).push({ id: rid, name: "", unit: "درصد", key: 0, open: 1, pts: [4, 3, 2, 1].map((n) => ({ y: yearLabel(y - n), a: "", t: "" })) });
  });
  return rid;
}
export function updateResult(id: string, rid: string, patch: { name?: string; unit?: string; key?: number; open?: number }): void {
  mutateState((s) => {
    for (const list of Object.values(withData(s, id).rs)) {
      const r = (list ?? []).find((x) => x.id === rid);
      if (!r) continue;
      if (patch.name !== undefined) r.name = patch.name;
      if (patch.unit !== undefined) r.unit = patch.unit;
      if (patch.key !== undefined) r.key = patch.key ? 1 : 0;
      if (patch.open !== undefined) r.open = patch.open;
    }
  });
}
export function removeResult(id: string, rid: string): void {
  mutateState((s) => { const d = withData(s, id); for (const k of Object.keys(d.rs)) d.rs[k] = (d.rs[k] ?? []).filter((r) => r.id !== rid); });
}
function onResult(s: MutState, id: string, rid: string, fn: (r: ResultRow) => void) {
  for (const list of Object.values(withData(s, id).rs)) { const r = (list ?? []).find((x) => x.id === rid); if (r) fn(r); }
}
export const addPoint = (id: string, rid: string) => mutateState((s) => onResult(s, id, rid, (r) => { r.pts = r.pts ?? []; r.pts.push({ y: "", a: "", t: "" }); }));
export const setPoint = (id: string, rid: string, i: number, f: keyof Point, v: string) => mutateState((s) => onResult(s, id, rid, (r) => { const q = r.pts?.[i]; if (q) q[f] = v; }));
export const removePoint = (id: string, rid: string, i: number) => mutateState((s) => onResult(s, id, rid, (r) => { r.pts?.splice(i, 1); }));

/** Writes approaches read from an uploaded Word file into a declaration (old `applyDecl`). Returns how many were applied. */
export function applyParsedApproaches(id: string, items: { c: number; s: number; t: string; x: string[] }[]): number {
  let n = 0;
  mutateState((st) => {
    const d = withData(st, id);
    items.forEach((it) => {
      if (!(it.c >= 0 && it.c < 6)) return;
      const crit = CRITERIA[it.c]!, s = Math.min(Math.max(it.s, 0), crit.s.length - 1), k = approachKey(it.c, s), l = (d.ap[k] = d.ap[k] ?? []);
      let a = l.find((x) => x.t === it.t);
      if (!a) { a = { id: uid("a"), t: it.t, x: ["", "", "", ""], open: 1 }; l.push(a); }
      it.x.forEach((v, j) => { if (v) a!.x[j] = v; });
      n++;
    });
  });
  return n;
}
