import React, { useEffect, useState } from "react";
import { Globe, LogIn, Moon, Plus, Search, Settings, Sparkles, Sun, UserCheck, X } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { ChanikyaAccount } from "../types";
import { AuthModal } from "./sabha/AuthModal";

const COUNTRIES = [
  { code: "ALL", label: "Global" },
  { code: "IN", label: "IN" },
  { code: "US", label: "US" },
  { code: "GB", label: "UK" },
  { code: "AU", label: "AU" },
  { code: "AE", label: "AE" },
];

const NAV_LINKS = [
  { route: "/search", label: "Businesses" },
  { route: "/sites", label: "Websites & Stores" },
  { route: "/feed", label: "Chanikya Sabha" },
  { route: "/groups", label: "Groups" },
  { route: "/jobs", label: "Jobs" },
  { route: "/vault", label: "Saved" },
];

export function BrowserChrome({ children }: { children: React.ReactNode }) {
  const {
    theme,
    toggleTheme,
    country,
    setCountry,
    tabs,
    activeTabId,
    activeTab,
    navigate,
    closeTab,
    switchTab,
    buddhiOpen,
    setBuddhiOpen,
    setCommandOpen,
  } = useAppState();

  const [account, setAccount] = useState<ChanikyaAccount | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    api.authMe().then((res) => setAccount(res.account)).catch(() => undefined);
  }, []);

  const currentPath = activeTab.route.split("?")[0] || "/";

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Pure Sharp Gold Chanikya Emblem + Gold Brand Lockup */}
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-left cursor-pointer shrink-0 group"
          >
            <img
              src="/brand/chanikya-emblem.svg"
              alt="Chanikya"
              className="h-9 w-9 shrink-0"
            />
            <div className="leading-none">
              <span className="chanikya-gold-text font-heading text-base font-bold tracking-tight block">
                Chanikya
              </span>
              <span className="hidden xl:block text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)] mt-0.5">
                Business Browser
              </span>
            </div>
          </button>

          {/* Center: 100% Pure Business & Professional Navigation */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-5 h-full">
            {NAV_LINKS.map((item) => {
              const active =
                currentPath.startsWith(item.route) ||
                (item.route === "/sites" && (currentPath.startsWith("/b/") || currentPath.startsWith("/showcase")));
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className={`relative flex h-full items-center whitespace-nowrap text-[13px] transition cursor-pointer ${
                    active
                      ? "font-semibold text-[var(--ink-primary)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--brand-gold)]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Customer Acquisition CTA, Business AI, Country, Pure Light/Dark Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate("/add")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Free Site</span>
            </button>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              title={account ? `Signed in as ${account.display_name}` : "Sign in with Mobile or Email OTP"}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                account
                  ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--brand-gold)]"
                  : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {account ? <UserCheck className="h-3.5 w-3.5" /> : <LogIn className="h-3.5 w-3.5" />}
              <span>{account ? account.display_name.split(" ")[0] : "Sign In"}</span>
            </button>

            <button
              type="button"
              onClick={() => setBuddhiOpen(!buddhiOpen)}
              title="Business AI Assistant (Ctrl+J)"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                buddhiOpen
                  ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--ink-primary)]"
                  : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
              <span className="hidden sm:inline">AI</span>
            </button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              title="Quick Jump (Ctrl+K)"
              aria-label="Quick Jump"
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer transition"
            >
              <Search className="h-3.5 w-3.5" />
              <kbd className="font-mono-tabular text-[10px]">⌘K</kbd>
            </button>

            <div className="hidden md:flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs">
              <Globe className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              <select
                aria-label="Country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="bg-transparent text-xs text-[var(--ink-secondary)] focus:outline-none cursor-pointer"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code} className="bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to Light (White)" : "Switch to Dark (Black)"}
              aria-label={theme === "dark" ? "Switch to Light mode" : "Switch to Dark mode"}
              className="rounded-full border border-[var(--border-subtle)] p-1.5 text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] cursor-pointer transition"
            >
              {theme === "dark" ? <Sun className="h-4 w-4 text-[var(--brand-gold)]" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => navigate("/settings")}
              title="Settings & Privacy"
              aria-label="Settings"
              className={`rounded-full border p-1.5 transition cursor-pointer ${
                currentPath.startsWith("/settings") || currentPath.startsWith("/blocking")
                  ? "border-[var(--border-gold)] text-[var(--ink-primary)]"
                  : "border-[var(--border-subtle)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>

        {tabs.length > 1 && (
          <div className="flex items-center gap-1 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-1 overflow-x-auto">
            {tabs.map((tab) => {
              const active = tab.id === activeTabId;
              return (
                <div
                  key={tab.id}
                  className={`flex items-center gap-2 rounded-md border px-2.5 py-0.5 text-xs max-w-[180px] ${
                    active
                      ? "border-[var(--border-strong)] bg-[var(--bg-canvas)] font-medium text-[var(--ink-primary)]"
                      : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <button type="button" onClick={() => switchTab(tab.id)} className="truncate cursor-pointer">
                    {tab.title}
                  </button>
                  <button
                    type="button"
                    aria-label={`Close ${tab.title}`}
                    onClick={() => closeTab(tab.id)}
                    className="opacity-50 hover:opacity-100 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </header>

      <main className="relative flex-1 min-h-0 overflow-hidden">{children}</main>
      {authOpen && (
        <AuthModal
          onSuccess={(acc) => setAccount(acc)}
          onClose={() => setAuthOpen(false)}
        />
      )}
    </div>
  );
}
