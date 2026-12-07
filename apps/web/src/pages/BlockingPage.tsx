import React, { useEffect, useState } from "react";
import { Lock, Shield, ShieldCheck, Unlock, X } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { BlockingStatus, ShieldPreset } from "../types";

const PRESET_CARDS: Array<{ id: ShieldPreset; label: string; detail: string }> = [
  { id: "off", label: "Off", detail: "Unfiltered. Ads, trackers, and adult domains are not intercepted." },
  { id: "family", label: "Family (Recommended)", detail: "Blocks ads, trackers, adult, gambling & malware + SafeSearch." },
  { id: "strict", label: "Strict", detail: "Family preset plus unclassified & newly registered domains." },
];

export function BlockingPage() {
  const { shieldPreset, setShieldPreset, siteExceptions, toggleSiteException } = useAppState();
  const [status, setStatus] = useState<BlockingStatus | null>(null);
  const [testUrl, setTestUrl] = useState("xvideos.com");
  const [testResult, setTestResult] = useState<{
    blocked: boolean;
    category: string | null;
    matched_rule: string | null;
    host: string | null;
    reason: string | null;
  } | null>(null);
  const [newException, setNewException] = useState("");
  const [pinSaved, setPinSaved] = useState(() => localStorage.getItem("chanikya.shield.pin") || "");
  const [pinInput, setPinInput] = useState("");
  const [unlocked, setUnlocked] = useState(() => !localStorage.getItem("chanikya.shield.pin"));

  useEffect(() => {
    api.blockingStatus(shieldPreset).then(setStatus).catch(() => undefined);
  }, [shieldPreset]);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testUrl.trim()) return;
    const res = await api.checkUrl(testUrl.trim(), shieldPreset);
    setTestResult(res);
  };

  const handleSetPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim().length < 4) return;
    localStorage.setItem("chanikya.shield.pin", pinInput.trim());
    setPinSaved(pinInput.trim());
    setPinInput("");
    setUnlocked(false);
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === pinSaved) {
      setUnlocked(true);
      setPinInput("");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--ok)]">
            <Shield className="h-4 w-4" /> 3-Layer Shield &amp; Privacy
          </div>
          <h1 className="mt-1 text-xl font-semibold">Ad, tracker, malware &amp; adult filtering — honest about every limit</h1>
        </div>
      </div>

      {/* Preset Selector */}
      {!unlocked ? (
        <form onSubmit={handleUnlock} className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 flex flex-wrap items-center gap-3">
          <Lock className="h-4 w-4 text-[var(--accent)]" />
          <span className="text-xs font-medium">Family Lock active. Enter PIN to change Shield preset:</span>
          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="PIN"
            className="w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
          />
          <button type="submit" className="rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
            Unlock
          </button>
        </form>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {PRESET_CARDS.map((p) => {
            const active = shieldPreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setShieldPreset(p.id)}
                className={`rounded-2xl border p-4 text-left transition cursor-pointer space-y-1.5 ${
                  active
                    ? "border-[var(--border-gold)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)]"
                }`}
              >
                <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${active ? "bg-[var(--ok-soft)] text-[var(--ok)]" : "text-[var(--ink-muted)]"}`}>
                  {active ? "ACTIVE" : "PRESET"}
                </span>
                <div className="text-sm font-semibold">{p.label}</div>
                <p className="text-xs text-[var(--ink-secondary)]">{p.detail}</p>
              </button>
            );
          })}
        </div>
      )}

      {/* Live URL Policy Tester */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Live URL Policy Tester</h2>
        <form onSubmit={check} className="flex gap-2">
          <input
            value={testUrl}
            onChange={(e) => setTestUrl(e.target.value)}
            placeholder="example.com or https://…"
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          />
          <button type="submit" className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
            Check
          </button>
        </form>
        {testResult && (
          <div className={`rounded-xl border p-3 text-xs ${testResult.blocked ? "border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]" : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]"}`}>
            {testResult.blocked ? (
              <span>
                <strong>Blocked</strong> · category <code>{testResult.category}</code> · rule <code>{testResult.matched_rule}</code> · host{" "}
                <code>{testResult.host}</code>
              </span>
            ) : (
              <span>
                <strong>Allowed</strong> {testResult.host ? `· host ${testResult.host}` : `· ${testResult.reason}`}
              </span>
            )}
          </div>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Categories */}
        {status && (
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Rule Categories</h2>
              <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">{status.bundled_domains} bundled domains</span>
            </div>
            <div className="space-y-2">
              {status.categories.map((c) => (
                <div key={c.category} className="flex items-center justify-between text-xs">
                  <span>{c.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-[var(--ink-muted)]">{c.domains}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${c.active ? "bg-[var(--ok-soft)] text-[var(--ok)]" : "bg-[var(--bg-elevated)] text-[var(--ink-muted)]"}`}>
                      {c.active ? "blocked" : "allowed"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Per-Site Exceptions + PIN Lock */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4">
          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Per-Site Exceptions</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newException.trim()) {
                  toggleSiteException(newException.trim().toLowerCase());
                  setNewException("");
                }
              }}
              className="flex gap-2"
            >
              <input
                value={newException}
                onChange={(e) => setNewException(e.target.value)}
                placeholder="Allow domain (e.g. docs.vendor.in)"
                className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
              />
              <button type="submit" className="rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs cursor-pointer">
                Allow
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {siteExceptions.map((host) => (
                <span key={host} className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-xs">
                  {host}
                  <button type="button" onClick={() => toggleSiteException(host)} className="text-[var(--ink-muted)] hover:text-[var(--bad)] cursor-pointer">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Family PIN Lock</span>
              {pinSaved && unlocked && (
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem("chanikya.shield.pin");
                    setPinSaved("");
                  }}
                  className="inline-flex items-center gap-1 text-[var(--bad)] hover:underline cursor-pointer"
                >
                  <Unlock className="h-3 w-3" /> Remove PIN
                </button>
              )}
            </div>
            {unlocked && !pinSaved && (
              <form onSubmit={handleSetPin} className="flex gap-2">
                <input
                  type="password"
                  minLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Set 4+ digit PIN"
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
                />
                <button type="submit" className="rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs cursor-pointer">
                  Lock
                </button>
              </form>
            )}
          </div>
        </section>
      </div>

      {/* Honest Limits */}
      {status && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
            <ShieldCheck className="h-4 w-4" /> Honest Limits &amp; Licence Hygiene
          </div>
          <ul className="list-disc pl-5 text-xs text-[var(--ink-secondary)] space-y-1">
            <li>{status.coverage}. No blocklist catches 100% of adult or newly registered sites.</li>
            <li>YouTube video stream ads cannot be removed inside a browser without breaking playback.</li>
            <li>{status.dns_sinkhole.detail}</li>
            <li>{status.list_policy}</li>
          </ul>
        </section>
      )}
    </div>
  );
}
