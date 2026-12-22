/**
 * Performance report cards (کارنامه) of evaluators and declaration writers — the old app's `evData` / `dzData`
 * with the head-evaluator's final marks stored in the same «taali2» keys (`evp`, `zvp`).
 */
import { CRITERIA } from "./legacyModel";
import { persianDate } from "./legacyDecl";
import { criterionProgress, completion, listDeclarations } from "./legacyDecl";
import { listApproaches } from "./legacyDeclData";
import { CONSENSUS, LEVEL_VALUES, evaluationCompletion, evaluationScore, getFeedback, getLevels, getNote, listEvaluations, listScoreSets, type EvaluationProject } from "./legacyEval";
import { listPeople, mutateState, readState } from "./legacyPeople";

type Mark = { s?: number | ""; n?: string; d?: string };
type Raw = Record<string, unknown> & { evp?: Record<string, Mark>; zvp?: Record<string, Mark> };
const raw = () => readState() as Raw;
const trim = (x: unknown) => (typeof x === "string" ? x : "").trim();
const mean = (a: number[]) => a.reduce((t, x) => t + x, 0) / a.length;

const nEl = (c: number) => (c === 6 ? 2 : 3);
/** Average of the element levels of one subcriterion in one score set (old `scS`). */
export const setSubPercent = (id: string, set: string, c: number, i: number): number => {
  const a = getLevels(id, set, c, i).slice(0, nEl(c));
  return a.reduce((t, l) => t + (LEVEL_VALUES[l] ?? 0), 0) / a.length;
};
export const hasSetScores = (id: string, set: string): boolean => CRITERIA.some((x, c) => x.s.some((_, i) => getLevels(id, set, c, i).some((v) => v > 0)));

export interface EvaluatorCard {
  name: string; projects: { id: string; completion: number; score: number }[]; sets: number; subs: number; noted: number; feedback: number;
  dev: number[]; bias: number[]; spread: number;
  completionAvg: number | null; agreement: number | null; biasAvg: number | null; documentation: number | null; suggested: number | null; final: number | null; mark: Mark;
}
export function evaluatorCards(): EvaluatorCard[] {
  const m: Record<string, EvaluatorCard> = {};
  const get = (n: string) => (m[n] ??= { name: n, projects: [], sets: 0, subs: 0, noted: 0, feedback: 0, dev: [], bias: [], spread: 0, completionAvg: null, agreement: null, biasAvg: null, documentation: null, suggested: null, final: null, mark: {} });
  for (const p of listEvaluations()) {
    const by = trim(p.by);
    if (by) {
      const e = get(by);
      e.projects.push({ id: p.id, completion: evaluationCompletion(p), score: evaluationScore(p) });
      if (p.lvl === "m") {
        CRITERIA.forEach((x, c) => x.s.forEach((_, i) => { if (setSubPercent(p.id, CONSENSUS, c, i) > 0) { e.subs++; if (getNote(p.id, `${c}.${i}`).trim()) e.noted++; } }));
        const f = getFeedback(p.id); e.feedback += f.s.length + f.a.length;
      }
    }
    if (p.lvl !== "m") continue;
    for (const z of listScoreSets(p.id).slice(1)) {
      const nm = trim(z.name);
      if (!nm || !hasSetScores(p.id, z.key)) continue;
      const e = get(nm); e.sets++;
      if (!hasSetScores(p.id, CONSENSUS)) continue;
      let a = 0, b = 0, n = 0, sp = 0;
      CRITERIA.forEach((x, c) => x.s.forEach((_, i) => { const df = setSubPercent(p.id, z.key, c, i) - setSubPercent(p.id, CONSENSUS, c, i); a += Math.abs(df); b += df; n++; if (Math.abs(df) >= 25) sp++; }));
      e.dev.push(a / n); e.bias.push(b / n); e.spread += sp;
    }
  }
  const marks = raw().evp ?? {};
  return Object.values(m).map((e) => {
    e.completionAvg = e.projects.length ? mean(e.projects.map((x) => x.completion)) : null;
    e.agreement = e.dev.length ? Math.max(0, 100 - mean(e.dev)) : null;
    e.biasAvg = e.bias.length ? mean(e.bias) : null;
    e.documentation = e.subs ? (e.noted / e.subs) * 100 : null;
    const pt = ([[e.completionAvg, 40], [e.agreement, 40], [e.documentation, 20]] as [number | null, number][]).filter((x): x is [number, number] => x[0] !== null);
    e.suggested = pt.length ? Math.round(pt.reduce((t, x) => t + x[0] * x[1], 0) / pt.reduce((t, x) => t + x[1], 0)) : null;
    const q = marks[e.name]; e.mark = q ?? {};
    e.final = q && q.s !== undefined && q.s !== "" ? +q.s : null;
    return e;
  }).sort((a, b) => (b.final ?? b.suggested ?? -1) - (a.final ?? a.suggested ?? -1));
}

export interface WriterCard {
  name: string; declarations: { id: string; completion: number }[]; steps: { declId: string; declName: string; c: number }[]; progress: number[]; quality: number[];
  progressAvg: number | null; qualityAvg: number | null; suggested: number | null; final: number | null; mark: Mark;
}
export function writerCards(): WriterCard[] {
  const m: Record<string, WriterCard> = {};
  const get = (n: string) => (m[n] ??= { name: n, declarations: [], steps: [], progress: [], quality: [], progressAvg: null, qualityAvg: null, suggested: null, final: null, mark: {} });
  const people = listPeople();
  for (const p of listDeclarations()) {
    const by = trim(p.by);
    if (by) get(by).declarations.push({ id: p.id, completion: completion(p) });
    for (const [cs, pid] of Object.entries(p.asg ?? {})) {
      const x = people.find((z) => z.id === pid), c = +cs;
      if (!x || !CRITERIA[c]) continue;
      const e = get(trim(x.n));
      e.steps.push({ declId: p.id, declName: p.name, c }); e.progress.push(criterionProgress(p.id, c) * 100);
      if (c < 6) CRITERIA[c]!.s.forEach((_, i) => listApproaches(p.id, c, i).forEach((a) => e.quality.push((a.x.filter((v) => v.trim()).length / 4) * 100)));
    }
  }
  const marks = raw().zvp ?? {};
  return Object.values(m).map((e) => {
    e.progressAvg = e.progress.length ? mean(e.progress) : null;
    e.qualityAvg = e.quality.length ? mean(e.quality) : null;
    const pt = ([[e.progressAvg, 60], [e.qualityAvg, 40]] as [number | null, number][]).filter((x): x is [number, number] => x[0] !== null);
    e.suggested = pt.length ? Math.round(pt.reduce((t, x) => t + x[0] * x[1], 0) / pt.reduce((t, x) => t + x[1], 0)) : null;
    const q = marks[e.name]; e.mark = q ?? {};
    e.final = q && q.s !== undefined && q.s !== "" ? +q.s : null;
    return e;
  }).sort((a, b) => (b.final ?? b.suggested ?? -1) - (a.final ?? a.suggested ?? -1));
}

/** Final mark / note of a person on one of the two report cards. */
export function setPerfMark(kind: "ev" | "dz", name: string, patch: { score?: number | "" | null; note?: string; useSuggested?: number }): void {
  mutateState((s) => {
    const r = s as unknown as Raw, key = kind === "ev" ? "evp" : "zvp";
    const all = (r[key] = r[key] ?? {}) as Record<string, Mark>, q = (all[name] = all[name] ?? {});
    if (patch.useSuggested !== undefined) q.s = patch.useSuggested;
    else if (patch.score !== undefined) q.s = patch.score === null || patch.score === "" ? "" : Math.max(0, Math.min(100, Math.round(+patch.score || 0)));
    if (patch.note !== undefined) q.n = patch.note;
    q.d = persianDate();
  });
}

/** Perspective table: consensus + every score set of one project (criteria % and total). */
export function perspectiveRows(p: EvaluationProject): { name: string; total: number; criteria: number[] }[] {
  const sets = listScoreSets(p.id).filter((z, k) => k === 0 || hasSetScores(p.id, z.key));
  return sets.map((z, k) => {
    const sum = (c: number) => CRITERIA[c]!.s.reduce((t, [, w], i) => t + (setSubPercent(p.id, z.key, c, i) / 100) * w, 0);
    return { name: k === 0 ? "اجماعی تیم" : z.name, total: CRITERIA.reduce((t, _, c) => t + sum(c), 0), criteria: CRITERIA.map((x, c) => (sum(c) / x.w) * 100) };
  });
}
export function perspectiveSpread(p: EvaluationProject): { c: number; i: number; range: number }[] {
  const keys = listScoreSets(p.id).slice(1).filter((z) => hasSetScores(p.id, z.key)).map((z) => z.key), out: { c: number; i: number; range: number }[] = [];
  if (keys.length < 2) return out;
  CRITERIA.forEach((x, c) => x.s.forEach((_, i) => { const v = keys.map((k) => setSubPercent(p.id, k, c, i)), r = Math.max(...v) - Math.min(...v); if (r >= 25) out.push({ c, i, range: r }); }));
  return out;
}
