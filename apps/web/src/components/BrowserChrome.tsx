import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Bookmark,
  Building2,
  Download,
  Globe,
  Languages,
  LogIn,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Rocket,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { CHANIKYA_LANGUAGES, type LangCode, applyLanguageDirection } from "../i18n";
import type { ChanikyaAccount } from "../types";
import { AppUpdateBanner } from "./AppUpdateBanner";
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
  { route: "/categories", key: "nav_categories", fallback: "Trades" },
  { route: "/sites", key: "nav_sites", fallback: "Free Sites" },
  { route: "/feed", key: "nav_sabha", fallback: "Sabha" },
  { route: "/varta", key: "nav_varta", fallback: "Vārtā" },
  { route: "/showcase", key: "nav_launchpad", fallback: "Showcase" },
  { route: "/groups", key: "nav_groups", fallback: "Groups" },
  { route: "/jobs", key: "nav_jobs", fallback: "Jobs" },
  { route: "/downloads", key: "nav_downloads", fallback: "Downloads" },
  { route: "/vault", key: "nav_vault", fallback: "Saved" },
];

export function BrowserChrome({ children }: { children: React.ReactNode }) {
  const { t, i18n } = useTranslation();
  const {
    theme,
    toggleTheme,
    country,
    setCountry,
    activeTab,
    navigate,
    xrayOpen,
    setXrayOpen,
    setCommandOpen,
  } = useAppState();

  const [account, setAccount] = useState<ChanikyaAccount | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
        <div className="mx-auto flex h-14 max-w-[92rem] items-center justify-between gap-2 px-3 sm:px-5">
          {/* Left: Pure Sharp Gold Chanikya Emblem + Gold Brand Lockup */}
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-left cursor-pointer shrink-0 group"
          >
            <img
              src="/brand/chanikya-emblem.svg"
              alt="Chanikya"
              className="h-8 w-8 sm:h-9 sm:w-9 shrink-0"
            />
            <div className="leading-none">
              <span className="chanikya-gold-text font-heading text-base font-bold tracking-tight block">
                Chanikya
              </span>
              <span className="hidden 2xl:block text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)] mt-0.5">
                Business &amp; Pro App
              </span>
            </div>
          </button>

          {/* Center: 100% Pure Business & Professional Navigation */}
          <nav aria-label="Primary navigation" className="hidden xl:flex flex-1 justify-center items-center gap-2.5 2xl:gap-4 h-full min-w-0 overflow-x-auto px-1">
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
                  className={`relative flex h-full items-center whitespace-nowrap text-xs 2xl:text-[13px] transition cursor-pointer ${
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

          {/* Right: Customer Acquisition CTA, Sign In, X-Ray, Search, Locale, Theme */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate("/add")}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 2xl:px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="2xl:hidden">{t("cta_free_site_short", "Free Site")}</span>
              <span className="hidden 2xl:inline">{t("cta_create_site", "Create Free Site")}</span>
            </button>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              title={account ? `Signed in as ${account.display_name}` : "Sign in with Google, Email, or Mobile"}
              className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                account
                  ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--brand-gold)]"
                  : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {account?.avatar_url ? (
                <img src={account.avatar_url} alt="" className="h-4 w-4 rounded-full object-cover" />
              ) : account ? (
                <UserCheck className="h-3.5 w-3.5" />
              ) : (
                <LogIn className="h-3.5 w-3.5" />
              )}
              <span>{account ? account.display_name.split(" ")[0] : "Sign In"}</span>
            </button>

            <button
              type="button"
              onClick={() => setXrayOpen(!xrayOpen)}
              title="Business Trust X-Ray Inspector"
              aria-label="Business Trust X-Ray Inspector"
              className={`hidden md:inline-flex items-center gap-1 rounded-full border px-2 py-1.5 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                xrayOpen
                  ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]"
                  : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
              <span className="hidden 2xl:inline">X-Ray</span>
            </button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              title="Quick Jump & Search (⌘K or /)"
              aria-label="Quick Jump & Search"
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer transition"
            >
              <Search className="h-3.5 w-3.5" />
              <kbd className="hidden 2xl:inline font-mono-tabular text-[10px]">⌘K</kbd>
            </button>

            <div className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-1.5 py-1 text-xs">
              <Languages className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
              <select
                aria-label="Language"
                value={i18n.language || "en"}
                onChange={(e) => {
                  const next = e.target.value as LangCode;
                  applyLanguageDirection(next);
                  void i18n.changeLanguage(next);
                }}
                className="bg-transparent text-xs text-[var(--ink-secondary)] focus:outline-none cursor-pointer max-w-[4.2rem]"
              >
                {CHANIKYA_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
                    {l.native}
                  </option>
                ))}
              </select>
            </div>

            <div className="hidden md:flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2 py-1 text-xs">
              <Globe className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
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
              className={`hidden sm:inline-flex rounded-full border p-1.5 transition cursor-pointer ${
                currentPath.startsWith("/settings") || currentPath.startsWith("/blocking")
                  ? "border-[var(--border-gold)] text-[var(--ink-primary)]"
                  : "border-[var(--border-subtle)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Menu"
              className="inline-flex xl:hidden rounded-full border border-[var(--border-subtle)] p-1.5 text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)] px-4 py-3 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {NAV_LINKS.map((item) => (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => { navigate(item.route); setMobileMenuOpen(false); }}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    currentPath.startsWith(item.route)
                      ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)] font-semibold"
                      : "border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)]"
                  }`}
                >
                  {t(item.key, item.fallback)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => { navigate("/contact"); setMobileMenuOpen(false); }}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Contact
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2 text-xs">
              <button
                type="button"
                onClick={() => { navigate("/login"); setMobileMenuOpen(false); }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 font-semibold text-[var(--accent-ink)] cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" /> {account ? `Account (${account.display_name.split(" ")[0]})` : "Sign In (Google / OTP)"}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { navigate("/downloads"); setMobileMenuOpen(false); }}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] px-3 py-1 font-medium text-[var(--gold-ink)] cursor-pointer"
                >
                  <Download className="h-3 w-3" /> App
                </button>
                <a
                  href="/admin/"
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-[var(--border-subtle)] px-3 py-1 font-medium text-[var(--ink-secondary)]"
                >
                  Admin
                </a>
              </div>
            </div>
          </div>
        )}
      </header>

      <AppUpdateBanner />

      <main id="main-content" className="relative flex-1 min-h-0 overflow-hidden pb-14 lg:pb-0">{children}</main>

      {/* Mobile & Tablet Bottom Dock (>= 44px touch targets) */}
      <nav
        aria-label="Mobile quick dock"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)]/95 backdrop-blur-md px-2 py-1 lg:hidden"
      >
        {[
          { route: "/search", label: t("nav_businesses", "Search"), icon: Building2 },
          { route: "/feed", label: t("nav_sabha", "Offers"), icon: Megaphone },
          { route: "/groups", label: t("nav_groups", "Groups"), icon: Users },
          { route: "/showcase", label: t("nav_launchpad", "Pitch"), icon: Rocket, accent: true },
          { route: "/vault", label: t("nav_vault", "Saved"), icon: Bookmark },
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
