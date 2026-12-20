import { demoRequest } from "./demoApi";

/**
 * Data access. With no backend connected yet, every request is served by the built-in sample data
 * (lib/demoApi.ts). The signature is kept so a real API client can be plugged back in later.
 */
export async function apiRequest<T>(
  path: string,
  _token: string | null,
  init: { method?: string; body?: unknown; orgId?: string | null } = {},
): Promise<T> {
  return demoRequest<T>(path, init);
}
