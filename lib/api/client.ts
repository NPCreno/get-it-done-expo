import { API_URL } from "@/lib/api/config";
import { ApiError, toApiError } from "@/lib/api/errors";
import { REQUEST_TIMEOUT_MS, useSession } from "@/lib/auth/session";

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

async function send(
  method: Method,
  path: string,
  token: string | null,
  body?: unknown,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Authenticated call. On 401 it refreshes once (single flight, see session.ts)
 * and retries; if the refresh fails the session ends and the router shows sign-in.
 */
export async function api<T>(
  method: Method,
  path: string,
  body?: unknown,
): Promise<T> {
  let res = await send(method, path, useSession.getState().accessToken, body);
  if (res.status === 401) {
    const fresh = await useSession.getState().refresh();
    if (!fresh) throw new ApiError(401, "Your session ended. Sign in again.");
    res = await send(method, path, fresh, body);
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

type Envelope<T> = { status?: string; message?: string; data?: T };

/**
 * Most endpoints answer `{ status: "success", data }`, and some answer an
 * error envelope with HTTP 200. This unwraps the first and throws the second.
 */
export async function apiData<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const env = await api<Envelope<T>>(method, path, body);
  if (!env || env.status !== "success") {
    throw new ApiError(500, env?.message || "Something went wrong on our side.");
  }
  return env.data as T;
}

/** Builds `?a=1&b=2`, skipping empty values. */
export function qs(params: Record<string, string | number | undefined>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

/** The signed-in user's id. Screens only render this while signed in. */
export function currentUserId(): string {
  const id = useSession.getState().user?.user_id;
  if (!id) throw new ApiError(401, "Not signed in.");
  return id;
}
