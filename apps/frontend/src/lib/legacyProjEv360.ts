/**
 * ارزشیابی of one Club evaluation project (پروژه ارزیابی): the 360° form 1 (lead assessor → assessors, assessor → the other team
 * members) and the survey about the award (form 2). Records live in the 360° store (`ev3.fm[projectId][filler]`), so the old
 * period-based screens and the exports keep working. The team of a project is its owner and everyone assigned to a step or criterion.
 */
import { listEvaluations, type EvaluationProject } from "./legacyEval";
import * as V from "./legacyEv360";
import { listPeople, type Person } from "./legacyPeople";

export type PartState = "none" | "draft" | "done";
export type PartKey = "lead" | "peer" | "survey";

/** Lead assessors first, then assessors. */
/** When the Club head fills a form for a member, the log carries the head's name and «(به نام …)». */
let acting: string | null = null;
export function setActingFor(headName: string | null): void { acting = headName; }
function logFor(pid: string, me: Person, text: string): void { V.logAdd(pid, acting ?? me.n, acting ? `${text} (به نام ${me.n})` : text); }

export function projectTeam(p: EvaluationProject): Person[] {
  const ids = new Set<string>(p.tm?.length ? p.tm : [p.own ?? "", ...Object.values(p.asg ?? {}), ...Object.values(p.asg4 ?? {})]);
  const l = listPeople().filter((x) => ids.has(x.id) && (x.r === "h" || x.r === "e"));
  return [...l.filter((x) => x.r === "h"), ...l.filter((x) => x.r !== "h")];
}
export const projectLead = (p: EvaluationProject): Person | null => projectTeam(p).find((x) => x.r === "h") ?? null;
export const isProjectMember = (p: EvaluationProject, me: Person | null): boolean => !!me && projectTeam(p).some((x) => x.id === me.id);
export const isProjectLead = (p: EvaluationProject, me: Person | null): boolean => !!me && projectLead(p)?.id === me.id;
/** Overall results are for the Club head (مسئول باشگاه); when the Club has none, for its lead assessors. */
export function canSeeProjectResults(me: Person | null): boolean {
  if (!me) return false;
  return me.r === "m" || (me.r === "h" && !listPeople().some((x) => x.r === "m"));
}
/** The people `me` rates in form 1: the lead assessor rates the assessors (part A), an assessor rates all the others, lead included (part B). */
export function projectTargets(p: EvaluationProject, me: Person | null): Person[] {
  if (!me) return [];
  const others = projectTeam(p).filter((x) => x.id !== me.id);
  return isProjectLead(p, me) ? others.filter((x) => x.r !== "h") : others;
}

const T = () => V.axes().length;
export function targetComplete(pid: string, filler: string, target: string): boolean {
  const q = V.getRecord(pid, filler)?.f1?.sc?.[target];
  return !!q && (q.s ?? []).filter(V.evN).length >= T() && V.evN(q.ov) > 0;
}
export function peerProgress(p: EvaluationProject, me: Person): { done: number; total: number } {
  const t = projectTargets(p, me);
  return { done: t.filter((x) => targetComplete(p.id, me.n, x.n)).length, total: t.length };
}
export const surveyProgress = (pid: string, filler: string): number => (V.getRecord(pid, filler)?.f2?.s ?? []).filter(V.evN).length;
export function peerState(p: EvaluationProject, me: Person): PartState {
  if (V.submittedAt(p.id, me.n, "f1")) return "done";
  const r = V.getRecord(p.id, me.n)?.f1?.sc ?? {};
  return projectTargets(p, me).some((x) => (r[x.n]?.s ?? []).some(V.evN) || V.evN(r[x.n]?.ov)) ? "draft" : "none";
}
export function surveyState(pid: string, me: Person): PartState {
  if (V.submittedAt(pid, me.n, "f2")) return "done";
  const g = V.getRecord(pid, me.n)?.f2;
  return surveyProgress(pid, me.n) > 0 || (g && (g.t11 || g.t15 || g.nt || g.y12 || g.y13 || g.y14)) ? "draft" : "none";
}

export interface ProjectEvCard {
  project: EvaluationProject; role: "head" | "lead" | "assessor"; open: boolean; members: number;
  parts: { lead: PartState | null; peer: PartState | null; survey: PartState | null }; f1Done: number; f2Done: number;
}
export function projectEvaluationCards(me: Person | null): ProjectEvCard[] {
  if (!me) return [];
  const head = canSeeProjectResults(me);
  return listEvaluations().filter((p) => head || isProjectMember(p, me)).map((p) => {
    const member = isProjectMember(p, me), lead = isProjectLead(p, me), team = projectTeam(p);
    return {
      project: p, role: lead ? "lead" : member ? "assessor" : "head", open: p.open !== 0, members: team.length,
      parts: { lead: member && lead ? peerState(p, me) : null, peer: member && !lead ? peerState(p, me) : null, survey: member ? surveyState(p.id, me) : null },
      f1Done: team.filter((x) => V.submittedAt(p.id, x.n, "f1")).length, f2Done: team.filter((x) => V.submittedAt(p.id, x.n, "f2")).length,
    };
  });
}

/* ---------- edits (log the first touch of a form) ---------- */
const started = (pid: string, me: Person, which: "f1" | "f2") => {
  const r = V.getRecord(pid, me.n);
  const has = which === "f1" ? Object.keys(r?.f1?.sc ?? {}).length > 0 || !!r?.f1?.gen : (r?.f2?.s ?? []).some(V.evN) || !!r?.f2?.t11;
  if (!has) logFor(pid, me, which === "f1" ? "ارزشیابی اعضای تیم (فرم ۱) را آغاز کرد." : "نظرسنجی جایزهٔ ملی (فرم ۲) را آغاز کرد.");
};
export function projectSetAxisScore(pid: string, me: Person, target: string, axis: number, v: string): void { started(pid, me, "f1"); V.setAxisScore(pid, me.n, target, axis, v); }
export function projectSetOverall(pid: string, me: Person, target: string, v: string): void { started(pid, me, "f1"); V.setOverall(pid, me.n, target, v); }
export function projectSetSenior(pid: string, me: Person, target: string, v: string): void { started(pid, me, "f1"); V.setSenior(pid, me.n, target, v); }
export function projectSetQuestion(pid: string, me: Person, i: number, v: string): void { started(pid, me, "f2"); V.setQuestion(pid, me.n, i, v); }

export function submitPeer(p: EvaluationProject, me: Person): void {
  const t = peerProgress(p, me);
  if (t.total === 0 || t.done < t.total) throw new Error("برای ثبت نهایی، همهٔ محورها و جمع‌بندی را برای هر همکار امتیاز دهید.");
  V.markSubmitted(p.id, me.n, "f1");
  logFor(p.id, me, isProjectLead(p, me) ? "ارزشیابی ارزیابان توسط سرارزیاب (فرم ۱) را ثبت نهایی کرد." : "ارزشیابی همکاران (فرم ۱) را ثبت نهایی کرد.");
}
export function submitSurvey(pid: string, me: Person): void {
  if (surveyProgress(pid, me.n) < V.EV_QUESTIONS.length) throw new Error("برای ثبت نهایی، به همهٔ ده پرسش امتیازی پاسخ دهید.");
  V.markSubmitted(pid, me.n, "f2");
  logFor(pid, me, "نظرسنجی جایزهٔ ملی (فرم ۲) را ثبت نهایی کرد.");
}
/** Results of the handed-in forms only. */
export function projectResults(p: EvaluationProject) {
  const rs = V.rows(p.id, null).filter((r) => V.submittedAt(p.id, r.fl, "f1"));
  const g2 = V.form2Rows(p.id, null).filter((x) => V.submittedAt(p.id, x.fl, "f2"));
  return { rows: rs, aggregate: V.aggregate(rs), form2: g2 };
}

/** The Club head clears the whole project's evaluation; anybody else only his own forms. */
export function clearProjectEvaluation(p: EvaluationProject, me: Person): void {
  if (canSeeProjectResults(me)) V.clearForms(p.id, null, me.n);
  else if (isProjectMember(p, me)) V.clearForms(p.id, me.n, me.n);
  else throw new Error("این پروژه جزو پروژه‌های ارزشیابی شما نیست.");
}
