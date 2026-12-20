import { PREVIEW_MODE } from "./preview-mode";
import { previewApiRequest } from "./preview-data";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export async function apiRequest<T>(
  path: string,
  token: string | null,
  init: { method?: string; body?: unknown; orgId?: string | null } = {},
): Promise<T> {
  if (PREVIEW_MODE) return previewApiRequest<T>(path, init.method ?? "GET");
  if (!API_BASE) throw new Error("نشانی API نرم‌افزار تنظیم نشده است.");
  const response = await fetch(`${API_BASE}/api/v1${path}`, {
    method: init.method ?? "GET",
    headers: {
      ...(init.body !== undefined ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init.orgId ? { "x-organization-id": init.orgId } : {}),
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
  const payload = await response.json().catch(() => ({})) as { data?: T; message?: string | string[] };
  if (!response.ok) {
    const message = Array.isArray(payload.message) ? payload.message.join(" ") : payload.message;
    throw new Error(message || "درخواست انجام نشد.");
  }
  return payload.data as T;
}
