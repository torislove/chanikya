import { useEffect, useState } from "react";
import { Palette, Settings as SettingsIcon } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { PulseData, TabLayout, ThemePreference } from "../types";

const THEME_GALLERY: Array<{ id: ThemePreference; name: string; swatch: string; note: string }> = [
  { id: "obsidian", name: "Obsidian Sovereign", swatch: "#060a13", note: "Signature dark navy & burnished gold" },
  { id: "alabaster", name: "Nalanda Alabaster", swatch: "#f6f4ef", note: "Warm archival daylight paper" },
  { id: "surya", name: "Surya Amber", swatch: "#120e0b", note: "Evening amber study warmth" },
  { id: "aranya", name: "Aranya Forest", swatch: "#07120e", note: "Deep botanical jade focus" },
  { id: "firefox", name: "Firefox Steel", swatch: "#131720", note: "Classic neutral steel browser" },
  { id: "oled", name: "OLED Pitch Black", swatch: "#000000", note: "True pitch black battery saver" },
  { id: "system", name: "System Auto", swatch: "#1e293b", note: "Matches OS light/dark automatically" },
];

const REFUSED = [
  "PAN, Aadhaar, SSN, Tax File Number",
  "Emirates ID, passport & driving-licence numbers",
  "Bank account & card details",
  "Raw identity document images",
];

export function SettingsPage() {
  const { theme, setTheme, tabLayout, setTabLayout, compactMode, setCompactMode } = useAppState();
  const [status, setStatus] = useState<{ api: string; meilisearch: string; redis: string } | null>(null);
  const [buddhiStatus, setBuddhiStatus] = useState<Record<string, string | boolean> | null>(null);
  const [pulse, setPulse] = useState<PulseData | null>(null);

  useEffect(() => {
    api.systemStatus().then(setStatus).catch(() => setStatus({ api: "unreachable", meilisearch: "unknown", redis: "unknown" }));
    api.buddhiStatus().then(setBuddhiStatus).catch(() => undefined);
    api.pulse().then(setPulse).catch(() => undefined);
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
          <SettingsIcon className="h-4 w-4" /> Settings, Themes &amp; AI Runtime
        </div>
        <h1 className="mt-1 text-xl font-semibold">Six signature themes, Zen compact layout &amp; system honesty</h1>
      </div>

      {/* 6 Signature Themes + System Auto */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
          <Palette className="h-4 w-4" /> Browser Theme Gallery
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {THEME_GALLERY.map((item) => {
            const active = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheme(item.id)}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                  active ? "border-[var(--border-gold)] bg-[var(--accent-soft)]" : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                }`}
              >
                <span className="mt-0.5 h-5 w-5 shrink-0 rounded-full border border-[var(--border-strong)]" style={{ backgroundColor: item.swatch }} />
                <div>
                  <div className="text-xs font-semibold">{item.name}</div>
                  <div className="text-[11px] text-[var(--ink-muted)]">{item.note}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Chrome &amp; Tab Ergonomics</h2>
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
                  tabLayout === id ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-[var(--border-subtle)] text-[var(--ink-secondary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)] pt-1 cursor-pointer">
            <input type="checkbox" checked={compactMode} onChange={(e) => setCompactMode(e.target.checked)} className="accent-[var(--accent)]" />
            Zen Compact Mode (hide tab bar &amp; rail for maximum reading/map canvas)
          </label>
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Engine &amp; Buddhi AI Status</h2>
          <dl className="grid grid-cols-2 gap-y-1.5 text-xs">
            <dt className="text-[var(--ink-muted)]">FastAPI Core</dt>
            <dd className={status?.api === "ok" ? "text-[var(--ok)] font-semibold" : "text-[var(--bad)]"}>{status?.api || "checking…"}</dd>
            <dt className="text-[var(--ink-muted)]">Meilisearch CE (MIT)</dt>
            <dd className={status?.meilisearch === "ok" ? "text-[var(--ok)] font-semibold" : "text-[var(--warn)]"}>{status?.meilisearch || "checking…"}</dd>
            <dt className="text-[var(--ink-muted)]">Redis 7 Cache (BSD-3)</dt>
            <dd className={status?.redis === "ok" ? "text-[var(--ok)] font-semibold" : "text-[var(--warn)]"}>{status?.redis || "checking…"}</dd>
            <dt className="text-[var(--ink-muted)]">Buddhi Runtime</dt>
            <dd className="truncate font-mono-tabular text-[11px]">{String(buddhiStatus?.model || "grounded")}</dd>
            <dt className="text-[var(--ink-muted)]">Voice Stack</dt>
            <dd className="truncate text-[11px]">{String(buddhiStatus?.voice_tts || "Kokoro-82M / Web Speech")}</dd>
            <dt className="text-[var(--ink-muted)]">Indexed Businesses</dt>
            <dd className="font-mono-tabular">{pulse?.businesses ?? "—"}</dd>
          </dl>
        </section>
      </div>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Never Collected (Refusal Guard)</h2>
        <ul className="list-disc pl-5 text-xs text-[var(--ink-secondary)] space-y-1">
          {REFUSED.map((r) => <li key={r}>{r}</li>)}
        </ul>
      </section>
    </div>
  );
}
