import { apiRequest } from "../../lib/api";

type Token = string | null;

/** Transport for the access matrix (which role may open which section). */
export const permissionsService = {
  getMatrix: <T>(token: Token) => apiRequest<{ matrix: T }>("/center/access", token),
  saveMatrix: (token: Token, body: { actorId?: string; matrix: unknown }) => apiRequest("/center/access", token, { method: "POST", body }),
};
