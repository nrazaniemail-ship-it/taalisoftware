import { createEvaluation, getEvaluation } from "./legacyEval";
import { setCenterMode } from "./legacyDecl";

/** Links «Center project + person» to that person's own evaluation (the same evaluation screens the Club uses), kept in this browser. */
const KEY = "nejat.centerEvalLink.v1";
const read = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") as Record<string, string>; } catch { return {}; } };
const keyOf = (projectId: string, personId: string) => `${projectId}|${personId}`;

export function linkedEvaluation(projectId: string, personId: string): string | null {
  const id = read()[keyOf(projectId, personId)];
  return id && getEvaluation(id) ? id : null;
}

/** The person's evaluation of this project: created on first use (or again if it was deleted in the Club). */
export function ensureCenterEvaluation(projectId: string, personId: string, title: string, personName: string): string {
  const have = linkedEvaluation(projectId, personId);
  if (have) return have;
  setCenterMode(true);
  const id = createEvaluation({ name: `${title} — ${personName}`, by: personName });
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), [keyOf(projectId, personId)]: id })); } catch { /* storage full */ }
  return id;
}
