import React, { useState } from "react";
import { ArrowRight, Briefcase, GraduationCap, Shield, Sparkles, X } from "lucide-react";
import { useAppState } from "../context/AppStateContext";
import type { BrowserMode, ShieldPreset } from "../types";

export function OnboardingModal() {
  const { onboardingDone, completeOnboarding, mode, setMode, shieldPreset, setShieldPreset, country, setCountry, navigate } =
    useAppState();
  const [step, setStep] = useState(1);

  if (onboardingDone) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-6 shadow-[var(--shadow-soft)]">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/brand/chanikya-emblem.svg" alt="Chanikya" className="h-10 w-10" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--accent)]">Step {step} of 3</p>
              <h2 className="text-lg font-semibold text-[var(--ink-primary)]">Welcome to Chanikya</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={completeOnboarding}
            className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
            aria-label="Skip setup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === 1 && (
          <div className="mt-5 space-y-3">
            <p className="text-sm text-[var(--ink-secondary)]">
              Choose how your browser opens. <strong className="text-[var(--ink-primary)]">Dhyāna (ध्यान)</strong> means undivided attention — zero feeds, zero ads, and zero noise by default.
            </p>
            <div className="grid gap-2.5">
              {(
                [
                  ["dhyana", "Dhyāna (Default)", "Search bar only. No feeds, no tickers, no autoplay.", <Sparkles key="d" className="h-4 w-4 text-[var(--ok)]" />],
                  ["work", "Work", "Business discovery, split map, live markets, jobs & X-Ray.", <Briefcase key="w" className="h-4 w-4 text-[var(--accent)]" />],
                  ["study", "Study (Gurukul)", "Federated research papers, textbooks & local study vault.", <GraduationCap key="s" className="h-4 w-4 text-[var(--info)]" />],
                ] as Array<[BrowserMode, string, string, React.ReactNode]>
              ).map(([id, title, desc, icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMode(id)}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition cursor-pointer ${
                    mode === id
                      ? "border-[var(--border-gold)] bg-[var(--accent-soft)]"
                      : "border-[var(--border-subtle)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <div className="mt-0.5">{icon}</div>
                  <div>
                    <div className="text-sm font-semibold text-[var(--ink-primary)]">{title}</div>
                    <div className="text-xs text-[var(--ink-secondary)]">{desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-5 space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">Shield &amp; Privacy Preset</p>
              <div className="grid gap-2">
                {(
                  [
                    ["family", "Family (Recommended)", "Blocks ads, trackers, adult, gambling & malware + SafeSearch."],
                    ["strict", "Strict", "Family preset plus unclassified/newly registered domains."],
                    ["off", "Off", "Unfiltered connections for local debugging."],
                  ] as Array<[ShieldPreset, string, string]>
                ).map(([id, title, desc]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setShieldPreset(id)}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-left cursor-pointer ${
                      shieldPreset === id
                        ? "border-[var(--border-gold)] bg-[var(--accent-soft)]"
                        : "border-[var(--border-subtle)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <Shield className="mt-0.5 h-4 w-4 text-[var(--ok)]" />
                    <div>
                      <div className="text-sm font-semibold text-[var(--ink-primary)]">{title}</div>
                      <div className="text-xs text-[var(--ink-secondary)]">{desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Primary Region (works worldwide)
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                <option value="IN">India (IN)</option>
                <option value="US">United States (US)</option>
                <option value="GB">United Kingdom (UK)</option>
                <option value="AU">Australia (AU)</option>
                <option value="AE">UAE (AE)</option>
                <option value="ALL">Worldwide</option>
              </select>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-5 space-y-3">
            <p className="text-sm text-[var(--ink-secondary)]">
              No account is required to browse, research, or export contacts. If you run a business or freelance practice, you can claim your listing or publish a verified Showcase profile in under 3 minutes — always free.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  completeOnboarding();
                  navigate("/add");
                }}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-left hover:border-[var(--border-gold)] cursor-pointer"
              >
                <div className="text-sm font-semibold text-[var(--ink-primary)]">Add / Claim Business</div>
                <div className="text-xs text-[var(--ink-muted)]">Any category, zero ad tax</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  completeOnboarding();
                  navigate("/showcase");
                }}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-left hover:border-[var(--border-gold)] cursor-pointer"
              >
                <div className="text-sm font-semibold text-[var(--ink-primary)]">Create Showcase</div>
                <div className="text-xs text-[var(--ink-muted)]">Verified portfolio @handle</div>
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            onClick={completeOnboarding}
            className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            Skip setup
          </button>
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="rounded-xl border border-[var(--border-subtle)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] cursor-pointer"
              >
                Back
              </button>
            )}
            {step < 3 ? (
              <button
                key={`next-${step}`}
                type="button"
                onClick={() => setStep((s) => Math.min(3, s + 1))}
                className="flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
              >
                Continue <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                key="finish-onboarding"
                type="button"
                onClick={completeOnboarding}
                className="rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
              >
                Start browsing
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
