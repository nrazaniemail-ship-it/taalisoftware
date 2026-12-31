export interface ApiMeta {
  requestId?: string;
  timestamp: string;
}
export interface ApiResponse<T> {
  data: T;
  meta?: ApiMeta;
}
export interface ApiError {
  error: { code: string; message: string; details?: unknown };
  meta?: ApiMeta;
}
export * from "./audit";
export * from "./access";
