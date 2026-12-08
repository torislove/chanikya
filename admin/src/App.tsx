import { useEffect, useState } from "react";
import { Activity, CheckCircle2, Globe, Loader2, ShieldCheck, Sparkles, WifiOff } from "lucide-react";
import {
  DEFAULT_SERVER_PRESETS,
  adminFetch,
  loadAdminSession,
  loadSavedServerUrl,
  probeServerHealth,
  saveAdminSession,
  saveServerUrl,
  validateRemoteServerUrl,
} from "./api/adminClient";
import { OverviewOpsPanel } from "./components/OverviewOpsPanel";
import { BulkCleanerPanel } from "./components/BulkCleanerPanel";
import { VerificationLegalPanel } from "./components/VerificationLegalPanel";

type AdminSection = "ops" | "legal" | "hygiene";

export function App() {
  const [section, setSection] = useState<AdminSection>("legal");
  const [serverUrl, setServerUrl] = useState(() => loadSavedServerUrl());
  const [customUrlDraft, setCustomUrlDraft] = useState(() => loadSavedServerUrl());
  const [urlError, setUrlError] = useState<string | null>(null);
  const [health, setHealth] = useState<{ ok: boolean; detail: string }>({ ok: false, detail: "Checking…" });
  const [probing, setProbing] = useState(false);

  const initialSession = loadAdminSession();
  const [adminEmail, setAdminEmail] = useState(initialSession.email);
  const [adminToken, setAdminToken] = useState(initialSession.token);
  const [authStatus, setAuthStatus] = useState<string | null>(null);

  const checkServer = async (target: string) => {
    setProbing(true);
    const res = await probeServerHealth(target);
    setHealth(res);
    setProbing(false);
    try {
      const me = await adminFetch<{ admin: { email: string }; server: { localAiRemoved: boolean } }>(target, "/api/v1/admin/me");
      setAuthStatus(`Verified: ${me.admin.email} · Zero Local AI`);
    } catch (err) {
      setAuthStatus(err instanceof Error ? err.message : "Auth check failed");
    }
  };

  useEffect(() => {
    void checkServer(serverUrl);
  }, [serverUrl]);

  const applyServerUrl = (raw: string) => {
    const check = validateRemoteServerUrl(raw);
    if (!check.ok) {
      setUrlError(check.reason);
      return;
    }
    setUrlError(null);
    setServerUrl(check.normalized);
    setCustomUrlDraft(check.normalized);
    saveServerUrl(check.normalized);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-amber-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">Chanikya Admin &amp; Legal Verification Workbench</h1>
              <p className="text-xs text-slate-500">
                Global Website &amp; Registry Verifier · Subdomain Guard · Telemetry · Hygiene &amp; Vārtā Moderation
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${
                health.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
              }`}
            >
              {probing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : health.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              {health.detail}
            </span>
            {authStatus && <span className="rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-800">{authStatus}</span>}
          </div>
        </div>

        {/* Remote Server & Operator Credential Bar */}
        <div className="mx-auto mt-4 flex max-w-6xl flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
          <Globe className="h-4 w-4 text-slate-400" />
          <select
            aria-label="Preset Server"
            value={serverUrl}
            onChange={(e) => applyServerUrl(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
          >
            {DEFAULT_SERVER_PRESETS.map((p) => (
              <option key={p.id} value={p.url}>{p.label}</option>
            ))}
          </select>
          <input
            value={customUrlDraft}
            onChange={(e) => setCustomUrlDraft(e.target.value)}
            placeholder="Custom HTTPS server URL"
            className="min-w-[200px] flex-1 rounded-lg border border-slate-200 px-3 py-1.5"
          />
          <button
            type="button"
            onClick={() => applyServerUrl(customUrlDraft)}
            className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white cursor-pointer"
          >
            Connect
          </button>
          <input
            value={adminEmail}
            onChange={(e) => {
              setAdminEmail(e.target.value);
              saveAdminSession(e.target.value, adminToken);
            }}
            placeholder="Admin email"
            className="rounded-lg border border-slate-200 px-2.5 py-1.5"
          />
          <input
            type="password"
            value={adminToken}
            onChange={(e) => {
              setAdminToken(e.target.value);
              saveAdminSession(adminEmail, e.target.value);
            }}
            placeholder="Optional Admin Token"
            className="rounded-lg border border-slate-200 px-2.5 py-1.5"
          />
          {urlError && <span className="text-red-600">{urlError}</span>}
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-6 space-y-6">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSection("legal")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              section === "legal" ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            <ShieldCheck className="h-4 w-4 text-amber-400" /> Legal, Websites &amp; Work Proofs
          </button>
          <button
            type="button"
            onClick={() => setSection("ops")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              section === "ops" ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            <Activity className="h-4 w-4" /> System, Subdomains &amp; Ingest Ops
          </button>
          <button
            type="button"
            onClick={() => setSection("hygiene")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              section === "hygiene" ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            <Sparkles className="h-4 w-4" /> Record Hygiene &amp; Sabha Moderation
          </button>
        </div>

        {section === "legal" ? (
          <VerificationLegalPanel serverUrl={serverUrl} />
        ) : section === "ops" ? (
          <OverviewOpsPanel serverUrl={serverUrl} />
        ) : (
          <BulkCleanerPanel serverUrl={serverUrl} />
        )}
      </div>
    </div>
  );
}
