import { apiRequest } from "../../lib/api";

type Token = string | null;
interface GateUser { id: string; fullName: string; roles?: string[] }

/** Transport for the Center sign-in gate and organization lookups. */
export const identityService = {
  organizations: <T>(token: Token) => apiRequest<T[]>("/organizations", token),
  people: <T>(token: Token) => apiRequest<T[]>("/center/gate/people", token),
  login: (token: Token, body: { personId: string; password: string }) => apiRequest<GateUser>("/center/gate/login", token, { method: "POST", body }),
  firstSetup: (token: Token, body: unknown) => apiRequest<GateUser>("/center/gate/first", token, { method: "POST", body }),
  me: <T>(token: Token, userId: string) => apiRequest<T>(`/center/gate/me/${userId}`, token),
  logout: (token: Token, personId: string) => apiRequest("/center/gate/logout", token, { method: "POST", body: { personId } }),
  changePassword: (token: Token, body: { personId: string; oldPassword: string; newPassword: string }) =>
    apiRequest("/center/gate/password", token, { method: "POST", body }),
};
