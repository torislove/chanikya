import { useEffect, useState } from "react";
import { Moon, Settings as SettingsIcon, Shield, Sun } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { PulseData } from "../types";

const REFUSED = [
  "PAN, Aadhaar, SSN, Tax File Number",
  "Emirates ID, passport, and driving-licence numbers",
  "Bank account and card details",
  "Personal identity document uploads",
];

export function SettingsPage() {
  const { theme, setTheme, navigate } = useAppState();
  const [status, setStatus] = useState<{ api: string; meilisearch: string; redis: string } | null>(null);
  const [aiStatus, setAiStatus] = useState<Record<string, string | boolean> | null>(null);
  const [pulse, setPulse] = useState<PulseData | null>(null);

  useEffect(() => {
    api.systemStatus().then(setStatus).catch(() => setStatus({ api: "unreachable", meilisearch: "unknown", redis: "unknown" }));
    api.buddhiStatus().then(setAiStatus).catch(() => undefined);
    api.pulse().then(setPulse).catch(() => undefined);
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
          <SettingsIcon className="h-4 w-4" /> Settings
        </div>
        <h1 className="mt-1 font-heading text-2xl font-bold">Appearance, Privacy &amp; System Status</h1>
      </div>

      {/* Pure Light (White) & Dark (Black) Toggle Only */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
        <h2 className="font-heading text-sm font-semibold">Theme</h2>
        <div className="grid grid-cols-2 gap-3 max-w-md">
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition cursor-pointer ${
              theme === "light"
                ? "border-[var(--accent)] bg-[var(--bg-canvas)]"
                : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
            }`}
          >
            <Sun className="h-5 w-5 shrink-0" />
            <div>
              <div className="text-sm font-semibold">Light (White)</div>
              <div className="text-xs text-[var(--ink-muted)]">Clean white canvas</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition cursor-pointer ${
              theme === "dark"
                ? "border-[var(--accent)] bg-[var(--bg-canvas)]"
                : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
            }`}
          >
            <Moon className="h-5 w-5 shrink-0" />
            <div>
              <div className="text-sm font-semibold">Dark (Black)</div>
              <div className="text-xs text-[var(--ink-muted)]">Clean black canvas</div>
            </div>
          </button>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <div className="flex items-center gap-2 font-heading text-sm font-semibold">
            <Shield className="h-4 w-4" /> Privacy &amp; Ad Blocking
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            Configure ad, tracker, malware, and family site filtering or test any URL against the local blocklist.
          </p>
          <button
            type="button"
            onClick={() => navigate("/blocking")}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
          >
            Open Privacy Controls →
          </button>
        </section>

        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2.5">
          <h2 className="font-heading text-sm font-semibold">Search &amp; AI Status</h2>
          <dl className="grid grid-cols-2 gap-y-1.5 text-xs">
            <dt className="text-[var(--ink-muted)]">API Server</dt>
            <dd className={status?.api === "ok" ? "text-[var(--ok)] font-semibold" : "text-[var(--bad)]"}>{status?.api || "checking…"}</dd>
            <dt className="text-[var(--ink-muted)]">Search Index</dt>
            <dd className={status?.meilisearch === "ok" ? "text-[var(--ok)] font-semibold" : "text-[var(--warn)]"}>{status?.meilisearch || "checking…"}</dd>
            <dt className="text-[var(--ink-muted)]">Cache (Redis)</dt>
            <dd className={status?.redis === "ok" ? "text-[var(--ok)] font-semibold" : "text-[var(--warn)]"}>{status?.redis || "checking…"}</dd>
            <dt className="text-[var(--ink-muted)]">AI Assistant</dt>
            <dd className="truncate font-mono-tabular text-[11px]">{String(aiStatus?.model || "ready")}</dd>
            <dt className="text-[var(--ink-muted)]">Indexed Businesses</dt>
            <dd className="font-mono-tabular">{pulse?.businesses ?? "—"}</dd>
          </dl>
        </section>
      </div>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2">
        <h2 className="font-heading text-sm font-semibold">Data We Never Collect</h2>
        <ul className="list-disc pl-5 text-xs text-[var(--ink-secondary)] space-y-1">
          {REFUSED.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
