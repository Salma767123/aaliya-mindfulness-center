"use client";

/**
 * How the admin panel talks to the server: JSON in, the standard response shape out.
 * A 401 means the session has ended, so the administrator is sent back to sign in.
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type ApiResult<T> = { data: T; meta: Record<string, unknown> };

type Options = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; form?: FormData; signal?: AbortSignal; stayOn401?: boolean };

export async function request<T>(path: string, options: Options = {}): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
      credentials: "same-origin",
      signal: options.signal,
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "network", "Could not reach the server. Check your connection and try again.");
  }

  let payload: { ok?: boolean; data?: T; meta?: Record<string, unknown>; error?: { code?: string; message?: string; fields?: Record<string, string> } } | null = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.status === 401 && !options.stayOn401) {
    const next = `${window.location.pathname}${window.location.search}`;
    // a full page load: whatever the panel had in memory belongs to the ended session
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/admin/login?next=${encodeURIComponent(next)}`);
    throw new ApiError(401, "unauthorized", "Your session has ended. Please sign in again.");
  }
  if (!response.ok || !payload?.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code ?? "error",
      payload?.error?.message ?? (response.status === 413 ? "That file is too large." : "Something went wrong. Please try again."),
      payload?.error?.fields ?? {},
    );
  }
  return { data: payload.data as T, meta: payload.meta ?? {} };
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>(path, { signal }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body: body ?? {} }),
  put: <T>(path: string, body: unknown) => request<T>(path, { method: "PUT", body }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  upload: <T>(path: string, form: FormData) => request<T>(path, { method: "POST", form }),
};

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
