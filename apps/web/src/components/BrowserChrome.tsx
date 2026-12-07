import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Bookmark,
  Building2,
  Globe,
  Languages,
  LogIn,
  Megaphone,
  Moon,
  Plus,
  Rocket,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { CHANIKYA_LANGUAGES, type LangCode, applyLanguageDirection } from "../i18n";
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
  { route: "/search", key: "nav_businesses", fallback: "Businesses" },
  { route: "/sites", key: "nav_sites", fallback: "Websites & Stores" },
  { route: "/feed", key: "nav_sabha", fallback: "Chanikya Sabha" },
  { route: "/showcase", key: "nav_launchpad", fallback: "Launchpad" },
  { route: "/groups", key: "nav_groups", fallback: "Groups" },
  { route: "/jobs", key: "nav_jobs", fallback: "Jobs" },
  { route: "/vault", key: "nav_vault", fallback: "Saved" },
];

export function BrowserChrome({ children }: { children: React.ReactNode }) {
  const { t, i18n } = useTranslation();
  const {
    theme,
    toggleTheme,
    country,
    setCountry,
    tabs,
    activeTabId,
    activeTab,
    navigate,
    openNewTab,
    closeTab,
    switchTab,
    buddhiOpen,
    setBuddhiOpen,
    xrayOpen,
    setXrayOpen,
    setCommandOpen,
  } = useAppState();

  const [account, setAccount] = useState<ChanikyaAccount | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    const syncAuth = () => {
      api.authMe().then((res) => setAccount(res.account)).catch(() => undefined);
    };
    syncAuth();
    window.addEventListener("chanikya:auth-changed", syncAuth);
    return () => window.removeEventListener("chanikya:auth-changed", syncAuth);
  }, []);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      const inEditable =
        !target ||
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable;
      if (inEditable) return;
      if (ev.key === "/") {
        ev.preventDefault();
        setCommandOpen(true);
      } else if (ev.key.toLowerCase() === "c" && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        ev.preventDefault();
        navigate("/feed?compose=1");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate, setCommandOpen]);

  const currentPath = activeTab.route.split("?")[0] || "/";

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-[60] focus:rounded-full focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[var(--accent-ink)]"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)]">
        <div className="mx-auto flex h-14 max-w-[92rem] items-center justify-between gap-3 px-4 sm:px-6">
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
                (item.route === "/sites" && currentPath.startsWith("/b/")) ||
                (item.route === "/showcase" && currentPath.startsWith("/u/"));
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
                  {t(item.key, item.fallback)}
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
              className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="sm:hidden">{t("cta_free_site_short", "Free Site")}</span>
              <span className="hidden sm:inline">{t("cta_create_site", "Create Free Site")}</span>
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
              onClick={() => setXrayOpen(!xrayOpen)}
              title="Business Trust X-Ray Inspector"
              aria-label="Business Trust X-Ray Inspector"
              className={`hidden md:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                xrayOpen
                  ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]"
                  : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
              <span className="hidden xl:inline">X-Ray</span>
            </button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              title="Quick Jump & Search (⌘K or /)"
              aria-label="Quick Jump & Search"
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer transition"
            >
              <Search className="h-3.5 w-3.5" />
              <kbd className="font-mono-tabular text-[10px]">⌘K</kbd>
            </button>

            <div className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2 py-1 text-xs">
              <Languages className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
              <select
                aria-label="Language"
                value={i18n.language || "en"}
                onChange={(e) => {
                  const next = e.target.value as LangCode;
                  applyLanguageDirection(next);
                  void i18n.changeLanguage(next);
                }}
                className="bg-transparent text-xs text-[var(--ink-secondary)] focus:outline-none cursor-pointer max-w-[5.2rem]"
              >
                {CHANIKYA_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
                    {l.native}
                  </option>
                ))}
              </select>
            </div>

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

        {/* Persistent Multi-Tab Business Browser Workspace Bar */}
        <div className="hidden md:flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-1 overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-0">
            {tabs.map((tab) => {
              const active = tab.id === activeTabId;
              return (
                <div
                  key={tab.id}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs max-w-[190px] transition ${
                    active
                      ? "border-[var(--border-gold)] bg-[var(--bg-canvas)] font-semibold text-[var(--ink-primary)] shadow-xs"
                      : "border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <button type="button" onClick={() => switchTab(tab.id)} className="truncate cursor-pointer">
                    {tab.title}
                  </button>
                  {tabs.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Close ${tab.title}`}
                      onClick={() => closeTab(tab.id)}
                      className="opacity-50 hover:opacity-100 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => openNewTab("/")}
              title="Open New Browser Tab"
              aria-label="New Tab"
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--border-gold)] hover:text-[var(--gold-ink)] cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Tab
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] shrink-0">
            <button type="button" onClick={() => openNewTab("/showcase", "Indie Launchpad")} className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 font-medium text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer">
              <Rocket className="h-3 w-3 text-[var(--brand-gold)]" /> Pitch Indie App
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="relative flex-1 min-h-0 overflow-hidden pb-14 lg:pb-0">{children}</main>

      {/* Mobile & Tablet Bottom Dock (>= 44px touch targets) */}
      <nav
        aria-label="Mobile quick dock"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)]/95 backdrop-blur-md px-2 py-1 lg:hidden"
      >
        {[
          { route: "/search", label: "Search", icon: Building2 },
          { route: "/feed", label: "Sabha", icon: Megaphone },
          { route: "/groups", label: "Pods", icon: Users },
          { route: "/showcase", label: "Launchpad", icon: Rocket, accent: true },
          { route: "/vault", label: "Saved", icon: Bookmark },
        ].map((item) => {
          const Icon = item.icon;
          const active = item.route === "/feed" ? currentPath === "/feed" : currentPath.startsWith(item.route.split("?")[0]);
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => navigate(item.route)}
              className={`flex min-h-11 min-w-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                item.accent
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : active
                    ? "text-[var(--gold-ink)]"
                    : "text-[var(--ink-muted)]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {authOpen && (
        <AuthModal
          onSuccess={(acc) => setAccount(acc)}
          onClose={() => setAuthOpen(false)}
        />
      )}
    </div>
  );
}
