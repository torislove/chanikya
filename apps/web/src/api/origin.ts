const NATIVE_SESSION_KEY = "chanikya.native.sessionToken";

export function isNativeShell(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { __TAURI_INTERNALS__?: unknown; Capacitor?: unknown };
  const proto = window.location?.protocol || "";
  return Boolean(
    w.__TAURI_INTERNALS__ ||
      w.Capacitor ||
      proto === "tauri:" ||
      proto === "capacitor:" ||
      window.location?.hostname === "tauri.localhost",
  );
}

export function getApiBaseOrigin(): string {
  const configured = (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  if (isNativeShell()) return "https://chanikya.co.in";
  if (typeof window !== "undefined") return window.location.origin;
  return "https://chanikya.co.in";
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseOrigin()}${clean}`;
}

export function resolveAssetUrl(url?: string | null): string {
  if (!url) return "";
  if (/^(?:https?:|data:|blob:)/i.test(url)) return url;
  if (isNativeShell() && (url.startsWith("/media/") || url.startsWith("/export/") || url.startsWith("/varta/") || url.startsWith("/sabha/"))) {
    return `${getApiBaseOrigin()}${url}`;
  }
  return url;
}

export function getSessionToken(): string | null {
  try {
    return localStorage.getItem(NATIVE_SESSION_KEY);
  } catch {
    return null;
  }
}

export function setSessionToken(token?: string | null): void {
  try {
    if (token) localStorage.setItem(NATIVE_SESSION_KEY, token);
  } catch {
    // ignore storage limits
  }
}

export function clearSessionToken(): void {
  try {
    localStorage.removeItem(NATIVE_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const token = getSessionToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(resolveApiUrl(path), { ...init, headers, credentials: "include" });
}
