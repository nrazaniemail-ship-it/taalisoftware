import { apiRequest } from "../../lib/api";

type Token = string | null;

/** Transport for the Center directory (people, credentials, roles, profiles). */
export const directoryService = {
  list: <T>(token: Token, opts: { q?: string; type?: string } = {}) => {
    const qs = opts.q ? `?q=${encodeURIComponent(opts.q)}` : opts.type ? `?type=${opts.type}` : "";
    return apiRequest<T[]>(`/center/directory${qs}`, token);
  },
  profile: <T>(token: Token, id: string) => apiRequest<T>(`/center/directory/${id}/profile`, token),
  create: (token: Token, body: unknown) => apiRequest("/center/directory", token, { method: "POST", body }),
  update: (token: Token, id: string, body: unknown) => apiRequest(`/center/directory/${id}`, token, { method: "PATCH", body }),
  remove: (token: Token, id: string) => apiRequest(`/center/directory/${id}`, token, { method: "DELETE" }),
  issueCredentials: <T>(token: Token, id: string) => apiRequest<T>(`/center/directory/${id}/credentials/issue`, token, { method: "POST", body: {} }),
  setRole: (token: Token, id: string, body: { roleCode: string; action: string }) =>
    apiRequest(`/center/directory/${id}/roles`, token, { method: "POST", body }),
};

/** Transport for «رتبه‌بندی ارزیابان» (per award cycle). */
export const rankingsService = {
  cycles: <T>(token: Token) => apiRequest<T[]>("/center/rankings", token),
  cycle: <T>(token: Token, id: string) => apiRequest<T>(`/center/rankings/${id}`, token),
  latest: <T>(token: Token) => apiRequest<T>("/center/rankings/latest", token),
};
