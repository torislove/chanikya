export interface ServerPreset {
  id: string;
  label: string;
  url: string;
}

export const DEFAULT_SERVER_PRESETS: ServerPreset[] = [
  { id: "same-origin", label: "Current Host (Vite Proxy / Same Origin)", url: "" },
  { id: "fastapi-local", label: "Local FastAPI (http://127.0.0.1:8000)", url: "http://127.0.0.1:8000" },
  { id: "production", label: "Production VPS (https://chanikya.co.in)", url: "https://chanikya.co.in" },
];

const SERVER_URL_KEY = "chanikya.admin.serverUrl";
const ADMIN_EMAIL_KEY = "chanikya.admin.email";
const ADMIN_TOKEN_KEY = "chanikya.admin.token";

export function validateRemoteServerUrl(raw: string): { ok: true; normalized: string } | { ok: false; reason: string } {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return { ok: true, normalized: "" };
  try {
    const parsed = new URL(trimmed);
    const isLocal = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (!isLocal && parsed.protocol !== "https:") {
      return { ok: false, reason: "Remote production servers must use HTTPS." };
    }
    if (isLocal && parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false, reason: "Use http:// or https:// for local servers." };
    }
    return { ok: true, normalized: parsed.origin };
  } catch {
    return { ok: false, reason: "Enter a valid URL (e.g. https://chanikya.co.in or http://127.0.0.1:8000)." };
  }
}

export function loadSavedServerUrl(): string {
  try {
    return localStorage.getItem(SERVER_URL_KEY) || "";
  } catch {
    return "";
  }
}

export function saveServerUrl(url: string): void {
  try {
    localStorage.setItem(SERVER_URL_KEY, url);
  } catch {
    // ignore
  }
}

export function loadAdminSession(): { email: string; token: string } {
  try {
    return {
      email: localStorage.getItem(ADMIN_EMAIL_KEY) || "manojkadiyala8@gmail.com",
      token: localStorage.getItem(ADMIN_TOKEN_KEY) || "",
    };
  } catch {
    return { email: "manojkadiyala8@gmail.com", token: "" };
  }
}

export function saveAdminSession(email: string, token: string): void {
  try {
    localStorage.setItem(ADMIN_EMAIL_KEY, email);
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
  } catch {
    // ignore
  }
}

export async function probeServerHealth(baseUrl: string): Promise<{ ok: boolean; detail: string }> {
  try {
    const res = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}` };
    const data = (await res.json()) as { status?: string; ok?: boolean };
    const healthy = data.status === "ok" || Boolean(data.ok);
    return { ok: healthy, detail: healthy ? "FastAPI Zero-AI Healthy" : "Unhealthy" };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : "Server unreachable" };
  }
}

export async function adminFetch<T>(baseUrl: string, path: string, init: RequestInit = {}): Promise<T> {
  const { email, token } = loadAdminSession();
  const headers = new Headers(init.headers || {});
  if (email) headers.set("X-Admin-Email", email);
  if (token) headers.set("X-Admin-Token", token);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
    throw new Error(String((body as { detail?: string }).detail || `HTTP ${res.status}`));
  }
  return (await res.json()) as T;
}
