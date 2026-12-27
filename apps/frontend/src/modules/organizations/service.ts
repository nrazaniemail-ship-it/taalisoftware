import { apiRequest } from "../../lib/api";

export interface CenterOrganization {
  id: string; code: string; legalName: string; displayName: string; status: string; projectCount: number;
  industry?: string | null; sizeCategory?: "small" | "medium" | "large" | null;
  logo?: string | null; excellenceOfficer?: { userId: string; fullName: string } | null; registeredYear?: number;
}

/** Transport for the organizations module: pages call these instead of building URLs themselves. */
export const organizationsService = {
  list: (token: string | null) => apiRequest<CenterOrganization[]>("/center/organizations", token),
  listAs: <T>(token: string | null) => apiRequest<T[]>("/center/organizations", token),
  create: (token: string | null, body: Record<string, unknown>) =>
    apiRequest("/center/organizations", token, { method: "POST", body }),
  update: (token: string | null, id: string, body: Record<string, unknown>) =>
    apiRequest(`/center/organizations/${id}`, token, { method: "PATCH", body }),
  remove: (token: string | null, id: string) =>
    apiRequest(`/center/organizations/${id}`, token, { method: "DELETE" }),
};
