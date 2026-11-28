// apps/desktop/src/renderer/lib/api.ts
let serverUrl = "http://localhost:4000";

export async function getServerUrl(): Promise<string> {
  try {
    serverUrl = (await (window as any).scpm?.getServerUrl?.()) ?? serverUrl;
  } catch {
    // Keep the last known address, falling back to localhost for web/dev mode.
  }
  return serverUrl;
}

export function setServerUrl(u: string) {
  serverUrl = u;
}

function notifyApiError(message: string, path: string) {
  if (typeof window !== "undefined" && path !== "/health" && path !== "/api/auth/me") {
    window.dispatchEvent(new CustomEvent("scpm-api-error", { detail: { message, path } }));
  }
}

export async function api<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("scpm_token");
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(opts.headers as any) };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);
  try {
    res = await fetch(`${await getServerUrl()}${path}`, { ...opts, headers, signal: opts.signal ?? controller.signal });
  } catch (error: any) {
    const message = error?.name === "AbortError"
      ? "The application server did not respond in time. Please try again."
      : error?.message || "Could not connect to the application server.";
    notifyApiError(message, path);
    throw new Error(message);
  } finally {
    clearTimeout(timeoutId);
  }
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = j.error?.message ?? j.error ?? msg;
    } catch {}
    const message = typeof msg === "string" ? msg : JSON.stringify(msg);
    notifyApiError(message, path);
    const error = new Error(message) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  if (res.status === 204) return undefined as T;
  try {
    return await res.json();
  } catch (error) {
    notifyApiError("The server returned a response the app could not read.", path);
    throw error;
  }
}

export const auth = {
  login: (email: string, password: string) => api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  me: () => api("/api/auth/me"),
};
