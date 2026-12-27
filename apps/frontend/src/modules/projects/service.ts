import { apiRequest } from "../../lib/api";

type Token = string | null;

/** Transport for the projects module. Row shapes differ per screen, so callers pick the type they need. */
export const projectsService = {
  list: <T>(token: Token) => apiRequest<T[]>("/center/projects", token),
  get: <T>(token: Token, id: string) => apiRequest<T>(`/center/projects/${id}`, token),
  create: (token: Token, body: unknown) => apiRequest("/center/projects", token, { method: "POST", body }),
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
  officerProjects: <T>(token: Token, actorId: string) => apiRequest<T[]>(`/center/officer/projects?actorId=${actorId}`, token),
};
