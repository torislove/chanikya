import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Globe, KeyRound, Loader2, ShieldCheck, WifiOff } from "lucide-react";
import {
  DEFAULT_SERVER_PRESETS,
  adminLoginGoogle,
  adminLoginToken,
  loadAdminSession,
  saveServerUrl,
  validateRemoteServerUrl,
} from "../api/adminClient";

interface Props {
  serverUrl: string;
  onChangeServerUrl: (url: string) => void;
  health: { ok: boolean; detail: string };
  probing: boolean;
  onAuthenticated: (email: string) => void;
}

export function AdminLoginScreen({ serverUrl, onChangeServerUrl, health, probing, onAuthenticated }: Props) {
  const initial = loadAdminSession();
  const [email, setEmail] = useState(initial.email || "manojkadiyala8@gmail.com");
  const [token, setToken] = useState(initial.token || "");
  const [customUrl, setCustomUrl] = useState(serverUrl);
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch(`${serverUrl}/api/v1/auth/providers`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.google_enabled && d?.google_client_id) setGoogleClientId(d.google_client_id);
      })
      .catch(() => undefined);
  }, [serverUrl]);

  useEffect(() => {
    if (!googleClientId || !gBtnRef.current) return;
    const g = (window as unknown as { google?: { accounts?: { id?: { initialize: (c: unknown) => void; renderButton: (e: HTMLElement, o: unknown) => void } } } }).google?.accounts?.id;
    const mount = () => {
      const api = (window as unknown as { google?: { accounts?: { id?: { initialize: (c: unknown) => void; renderButton: (e: HTMLElement, o: unknown) => void } } } }).google?.accounts?.id;
      if (!api || !gBtnRef.current) return;
      gBtnRef.current.innerHTML = "";
      api.initialize({
        client_id: googleClientId,
        callback: async (res: { credential?: string }) => {
          if (!res.credential) return;
          setBusy(true);
          setError(null);
          try {
            const out = await adminLoginGoogle(serverUrl, res.credential);
            onAuthenticated(out.admin.email);
          } catch (ex) {
            setError(ex instanceof Error ? ex.message : "Google Admin login failed.");
          } finally {
            setBusy(false);
          }
        },
      });
      api.renderButton(gBtnRef.current, { theme: "outline", size: "large", shape: "pill", width: 320, text: "continue_with" });
    };
    if (g) {
      mount();
      return;
    }
    const existing = document.getElementById("google-gsi-admin");
    if (!existing) {
      const sc = document.createElement("script");
      sc.id = "google-gsi-admin";
      sc.src = "https://accounts.google.com/gsi/client";
      sc.async = true;
      sc.onload = mount;
      document.head.appendChild(sc);
    }
  }, [googleClientId, serverUrl, onAuthenticated]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await adminLoginToken(serverUrl, email.trim(), token.trim());
      onAuthenticated(res.admin.email);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-amber-500/35 bg-slate-900/95 p-7 shadow-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Chanikya Executive Admin</h1>
            <p className="text-xs text-slate-400">Google OAuth · Operator Token · Zero Local AI</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
          <span className={`inline-flex items-center gap-1.5 font-semibold ${health.ok ? "text-emerald-400" : "text-red-400"}`}>
            {probing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : health.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {health.detail}
          </span>
          <a href="/" className="text-amber-400 hover:underline">← Back to Site</a>
        </div>

        <div className="space-y-2 text-xs">
          <label className="flex items-center gap-1.5 text-slate-400 font-medium">
            <Globe className="h-3.5 w-3.5" /> Target Server
          </label>
          <select
            value={serverUrl}
            onChange={(e) => {
              const chk = validateRemoteServerUrl(e.target.value);
              if (chk.ok) {
                setCustomUrl(chk.normalized);
                saveServerUrl(chk.normalized);
                onChangeServerUrl(chk.normalized);
              }
            }}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-200"
          >
            {DEFAULT_SERVER_PRESETS.map((p) => (
              <option key={p.id} value={p.url}>{p.label}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="Custom HTTPS backend URL"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-slate-200"
            />
            <button
              type="button"
              onClick={() => {
                const chk = validateRemoteServerUrl(customUrl);
                if (!chk.ok) {
                  setError(chk.reason);
                  return;
                }
                setError(null);
                saveServerUrl(chk.normalized);
                onChangeServerUrl(chk.normalized);
              }}
              className="rounded-xl border border-slate-700 px-3 py-1.5 font-semibold text-slate-200 hover:border-amber-400 cursor-pointer"
            >
              Set
            </button>
          </div>
        </div>

        {googleClientId ? (
          <div className="space-y-2 pt-1">
            <div ref={gBtnRef} className="flex justify-center" />
            <div className="text-center text-[11px] text-slate-500">or sign in with Operator Credentials</div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-400">
            Configure <code className="text-amber-400">GOOGLE_CLIENT_ID</code> for 1-tap Google Workspace Admin login, or authenticate with allowlisted email + token below.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Allowlisted Admin Email"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white"
          />
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Admin Token (optional on localhost dev)"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white"
          />
          {error && <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-300">{error}</div>}
          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
          >
            <KeyRound className="h-4 w-4" />
            {busy ? "Verifying Access…" : "Sign In to Admin Workbench"}
          </button>
        </form>
      </div>
    </div>
  );
}
