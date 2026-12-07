import React, { useEffect, useState } from "react";
import { Monitor, Moon, Settings as SettingsIcon, Sun } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { PulseData, TabLayout, ThemePreference } from "../types";

const REFUSED = [
  "PAN, Aadhaar, SSN, Tax File Number",
  "Emirates ID, passport & driving-licence numbers",
  "Bank account & card details",
  "Raw identity document images",
];

const DHYANA_RULES = [
  "No ads and no paid placement, in the UI or in search ranking.",
  "No third-party trackers or remote CDN scripts/fonts.",
  "No algorithmic feed: news is strictly chronological.",
  "No autoplay anywhere.",
  "Dhyāna mode removes feeds and tickers from the screen entirely.",
];

export function SettingsPage() {
  const { theme, setTheme, tabLayout, setTabLayout } = useAppState();
  const [status, setStatus] = useState<{ api: string; meilisearch: string; redis: string } | null>(null);
  const [pulse, setPulse] = useState<PulseData | null>(null);

  useEffect(() => {
    api.systemStatus().then(setStatus).catch(() => setStatus({ api: "unreachable", meilisearch: "unknown", redis: "unknown" }));
    api.pulse().then(setPulse).catch(() => undefined);
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
          <SettingsIcon className="h-4 w-4" /> Settings, Appearance &amp; Policy
        </div>
        <h1 className="mt-1 text-xl font-semibold">Browser ergonomics &amp; verifiable promises</h1>
      </div>

      {/* Appearance & Chrome Layout */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Theme</h2>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["dark", "Obsidian Dusk", <Moon key="d" className="h-3.5 w-3.5" />],
                ["light", "Alabaster Day", <Sun key="l" className="h-3.5 w-3.5" />],
                ["system", "System Auto", <Monitor key="s" className="h-3.5 w-3.5" />],
              ] as Array<[ThemePreference, string, React.ReactNode]>
            ).map(([id, label, icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-medium cursor-pointer ${
                  theme === id
                    ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] text-[var(--ink-secondary)]"
                }`}
              >
                {icon} {label}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Tab Layout</h2>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["horizontal", "Horizontal Top Tabs"],
                ["vertical", "Compact Vertical Rail"],
              ] as Array<[TabLayout, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTabLayout(id)}
                className={`rounded-xl border py-2.5 text-xs font-medium cursor-pointer ${
                  tabLayout === id
                    ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] text-[var(--ink-secondary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* System Telemetry + Dhyana Promise */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Engine Health</h2>
          <dl className="grid grid-cols-2 gap-y-2 text-xs">
            <dt className="text-[var(--ink-muted)]">FastAPI Core</dt>
            <dd className={status?.api === "ok" ? "text-[var(--ok)] font-semibold" : "text-[var(--bad)]"}>{status?.api || "checking…"}</dd>
            <dt className="text-[var(--ink-muted)]">Meilisearch CE (MIT)</dt>
            <dd className={status?.meilisearch === "ok" ? "text-[var(--ok)] font-semibold" : "text-[var(--warn)]"}>{status?.meilisearch || "checking…"}</dd>
            <dt className="text-[var(--ink-muted)]">Redis 7 Cache (BSD-3)</dt>
            <dd className={status?.redis === "ok" ? "text-[var(--ok)] font-semibold" : "text-[var(--warn)]"}>{status?.redis || "checking…"}</dd>
            <dt className="text-[var(--ink-muted)]">Indexed Businesses</dt>
            <dd className="font-mono-tabular">{pulse?.businesses ?? "—"}</dd>
            <dt className="text-[var(--ink-muted)]">Countries Covered</dt>
            <dd className="font-mono-tabular">{pulse?.countries ?? "—"}</dd>
          </dl>
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Dhyāna Mode · ध्यान</h2>
          <ul className="list-disc pl-5 text-xs text-[var(--ink-secondary)] space-y-1">
            {DHYANA_RULES.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </section>
      </div>

      {/* Glossary + Hard Refusals */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">What the Name Means</h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            <strong className="text-[var(--ink-primary)]">Dhyāna (ध्यान)</strong> means sustained, undivided attention. Work and Study keep plain English names so a first-time user never needs a glossary to browse.
          </p>
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Never Collected</h2>
          <ul className="list-disc pl-5 text-xs text-[var(--ink-secondary)] space-y-1">
            {REFUSED.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
