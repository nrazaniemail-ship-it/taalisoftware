import { apiRequest } from "../../lib/api";

type Token = string | null;

/** Transport for received documents (declarations and field-assessment reports). */
export const submissionsService = {
  list: <T>(token: Token, opts: { actorId?: string; projectId?: string } = {}) => {
    const qs = opts.actorId !== undefined ? `?actorId=${opts.actorId}` : opts.projectId !== undefined ? `?projectId=${opts.projectId}` : "";
    return apiRequest<T[]>(`/center/submissions${qs}`, token);
  },
  get: <T>(token: Token, id: string) => apiRequest<T>(`/center/submissions/${id}`, token),
  review: (token: Token, id: string, body: unknown) => apiRequest(`/center/submissions/${id}/review`, token, { method: "POST", body }),
  upload: (token: Token, body: unknown) => apiRequest("/center/submissions/upload", token, { method: "POST", body }),
};
