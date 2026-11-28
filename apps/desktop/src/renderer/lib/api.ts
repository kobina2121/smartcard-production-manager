// apps/desktop/src/renderer/lib/api.ts
const base = (window as any).scpm?.getServerUrl?.() ?? "http://localhost:4000";

export function getServerUrl() {
  return (window as any).scpm?.getServerUrl?.() ?? Promise.resolve("http://localhost:4000");
}

let serverUrl = "http://localhost:4000";
// resolve async
(async () => {
  try {
    serverUrl = (await (window as any).scpm?.getServerUrl?.()) ?? "http://localhost:4000";
  } catch {
    serverUrl = "http://localhost:4000";
  }
})();

export function setServerUrl(u: string) {
  serverUrl = u;
}

export async function api<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("scpm_token");
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(opts.headers as any) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${serverUrl}${path}`, { ...opts, headers });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = j.error?.message ?? j.error ?? msg;
    } catch {}
    throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const auth = {
  login: (email: string, password: string) => api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  me: () => api("/api/auth/me"),
};
