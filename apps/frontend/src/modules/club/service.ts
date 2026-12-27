import { apiRequest } from "../../lib/api";

type Token = string | null;
type Org = string | null | undefined;

/** Transport for the organization (club) portal: always scoped to the active organization. */
export const clubService = {
  submissions: <T>(token: Token, orgId: Org) => apiRequest<T[]>("/org/submissions", token, { orgId }),
  projects: <T>(token: Token, orgId: Org) => apiRequest<T[]>("/org/projects", token, { orgId }),
  submit: (token: Token, orgId: Org, body: unknown) => apiRequest("/org/submissions", token, { method: "POST", orgId, body }),
};
