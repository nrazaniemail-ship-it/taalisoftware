import { apiRequest } from "../../lib/api";

type Token = string | null;

/** Transport for the projects module. Row shapes differ per screen, so callers pick the type they need. */
export const projectsService = {
  cycles: <T>(token: Token) => apiRequest<T[]>("/center/cycles", token),
  createCycle: (token: Token, body: { name?: string; year: number }) => apiRequest("/center/cycles", token, { method: "POST", body }),
  updateCycle: (token: Token, id: string, body: { name?: string; year?: number }) => apiRequest(`/center/cycles/${id}`, token, { method: "PATCH", body }),
  deleteCycle: (token: Token, id: string) => apiRequest(`/center/cycles/${id}`, token, { method: "DELETE" }),
  list: <T>(token: Token) => apiRequest<T[]>("/center/projects", token),
  get: <T>(token: Token, id: string) => apiRequest<T>(`/center/projects/${id}`, token),
  create: (token: Token, body: unknown) => apiRequest("/center/projects", token, { method: "POST", body }),
  /** Edit title and/or team: `leadAssessorId`+`assessorIds`, `juryIds`, `scientificIds` (the server validates each group). */
  update: (token: Token, id: string, body: { title?: string; actorId?: string; leadAssessorId?: string; assessorIds?: string[]; juryIds?: string[]; scientificIds?: string[] }) => apiRequest(`/center/projects/${id}`, token, { method: "PATCH", body }),
  rename: (token: Token, id: string, title: string) => apiRequest(`/center/projects/${id}`, token, { method: "PATCH", body: { title } }),
  cancel: (token: Token, id: string) => apiRequest(`/center/projects/${id}/cancel`, token, { method: "POST", body: {} }),
  setStep: (token: Token, id: string, body: { actorId?: string; index: number; state: string }) =>
    apiRequest(`/center/projects/${id}/steps`, token, { method: "POST", body }),
  saveResult: (token: Token, id: string, body: unknown) => apiRequest(`/center/projects/${id}/result`, token, { method: "POST", body }),
  assessorReports: <T>(token: Token, id: string) => apiRequest<T[]>(`/center/projects/${id}/assessor-reports`, token),
  assessorEval: <T>(token: Token, id: string) => apiRequest<T>(`/center/projects/${id}/assessor-eval`, token),
  saveAssessorEval: (token: Token, id: string, body: unknown) => apiRequest(`/center/projects/${id}/assessor-eval`, token, { method: "POST", body }),
  saveAssessorReport: (token: Token, id: string, body: unknown) => apiRequest(`/center/projects/${id}/assessor-reports`, token, { method: "POST", body }),
  saveEvaluationReport: (token: Token, id: string, body: unknown) => apiRequest(`/center/projects/${id}/evaluation-report`, token, { method: "POST", body }),
  evaluationCards: <T>(token: Token, personId: string) => apiRequest<T[]>(`/center/evaluation/cards/${personId}`, token),
  /** `pendingOnly`: members see only the projects whose evaluation they still have to finish (the head always sees all). */
  eval360Cards: <T>(token: Token, personId: string, pendingOnly = false) => apiRequest<T[]>(`/center/eval360/cards/${personId}${pendingOnly ? "?pending=1" : ""}`, token),
  archive: <T>(token: Token, id: string) => apiRequest<T>(`/center/projects/${id}/archive`, token),
  archiveAction: <T>(token: Token, id: string, body: { actorId: string; action: "generate" | "approve" | "save"; snapshot?: string; savedTo?: string }) => apiRequest<T>(`/center/projects/${id}/archive`, token, { method: "POST", body }),
  eval360: <T>(token: Token, id: string, actorId: string, asId?: string) => apiRequest<T>(`/center/projects/${id}/eval360?actorId=${actorId}${asId ? `&asId=${asId}` : ""}`, token),
  saveEval360Peer: <T>(token: Token, id: string, body: unknown) => apiRequest<T>(`/center/projects/${id}/eval360/peer`, token, { method: "POST", body }),
  saveEval360Survey: <T>(token: Token, id: string, body: unknown) => apiRequest<T>(`/center/projects/${id}/eval360/survey`, token, { method: "POST", body }),
  createEvalProject: (token: Token, body: unknown) => apiRequest("/center/eval-projects", token, { method: "POST", body }),
  renameEvalProject: (token: Token, id: string, body: { actorId: string; title: string }) => apiRequest(`/center/eval-projects/${id}`, token, { method: "PATCH", body }),
  deleteEvalProject: (token: Token, id: string, actorId: string) => apiRequest(`/center/eval-projects/${id}`, token, { method: "DELETE", body: { actorId } }),
  clearEval360: (token: Token, id: string, actorId: string) => apiRequest(`/center/projects/${id}/eval360/clear`, token, { method: "POST", body: { actorId } }),
  eval360Log: <T>(token: Token, id: string) => apiRequest<T[]>(`/center/projects/${id}/eval360/log`, token),
  officerProjects: <T>(token: Token, actorId: string) => apiRequest<T[]>(`/center/officer/projects?actorId=${actorId}`, token),
};
