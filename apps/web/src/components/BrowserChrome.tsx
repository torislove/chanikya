import React, { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Briefcase,
  Building2,
  Columns2,
  Compass,
  EyeOff,
  Globe,
  GraduationCap,
  Layers,
  Moon,
  Newspaper,
  PanelLeft,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useAppState } from "../context/AppStateContext";
import { hostBridge } from "../bridge/hostBridge";
import { BHASHA_LANGUAGES, type BhashaLang } from "../i18n/translations";
import type { BrowserMode } from "../types";

const MODE_OPTIONS: Array<{ id: BrowserMode; label: string; hint: string; icon: React.ReactNode }> = [
  { id: "dhyana", label: "Dhyāna", hint: "ध्यान — Undivided attention: search only, zero feeds, zero noise", icon: <Sparkles className="h-3.5 w-3.5" /> },
  { id: "work", label: "Work", hint: "Business discovery, split map, markets, jobs & X-Ray intelligence", icon: <Briefcase className="h-3.5 w-3.5" /> },
  { id: "study", label: "Study", hint: "Gurukul federated papers, open textbooks, citations & local vault", icon: <GraduationCap className="h-3.5 w-3.5" /> },
  { id: "private", label: "Private", hint: "Ephemeral session: zero local history or saved state", icon: <EyeOff className="h-3.5 w-3.5" /> },
];

const COUNTRIES = [
  { code: "ALL", label: "Worldwide" },
  { code: "IN", label: "IN · India" },
  { code: "US", label: "US · United States" },
  { code: "GB", label: "UK · United Kingdom" },
  { code: "AU", label: "AU · Australia" },
  { code: "AE", label: "AE · UAE" },
];

export function BrowserChrome({ children }: { children: React.ReactNode }) {
  const {
    mode,
    setMode,
    resolvedTheme,
    setTheme,
    country,
    setCountry,
    lang,
    setLang,
    shieldPreset,
    tabLayout,
    tabs,
    activeTabId,
    activeTab,
    navigate,
    openNewTab,
    closeTab,
    switchTab,
    splitRoute,
    setSplitRoute,
    xrayOpen,
    setXrayOpen,
    openXrayFor,
    setCommandOpen,
    addBookmark,
    vault,
  } = useAppState();

  const [omniValue, setOmniValue] = useState("");
  const omniRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") {
        e.preventDefault();
        omniRef.current?.focus();
        omniRef.current?.select();
      } else if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        omniRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submitOmni = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = omniValue.trim();
    if (!raw) return;
    if (raw.startsWith(">")) {
      setCommandOpen(true);
      setOmniValue("");
      return;
    }
    if (raw.startsWith("chanikya://")) {
      const target = raw.replace("chanikya://", "/");
      navigate(target);
      setOmniValue("");
      return;
    }
    const maybeHost = raw.includes(".") && !raw.includes(" ") ? hostBridge.extractHost(raw) : null;
    if (maybeHost) {
      openXrayFor(maybeHost);
      const url = raw.startsWith("http") ? raw : `https://${raw}`;
      hostBridge.openExternal(url);
      return;
    }
    if (mode === "study") {
      navigate(`/study?q=${encodeURIComponent(raw)}`);
    } else {
      navigate(`/omni?q=${encodeURIComponent(raw)}${country !== "ALL" ? `&country=${country}` : ""}`);
    }
  };

  const currentPath = activeTab.route.split("?")[0] || "/";
  const isBookmarked = vault.bookmarks.some((b) => b.route === activeTab.route);

  const navItems =
    mode === "dhyana"
      ? [
          { route: "/", label: "Focus", icon: <Compass className="h-4 w-4" /> },
          { route: "/search", label: "Discover", icon: <Search className="h-4 w-4" /> },
          { route: "/study", label: "Study", icon: <GraduationCap className="h-4 w-4" /> },
          { route: "/blocking", label: "Shield", icon: <Shield className="h-4 w-4" /> },
          { route: "/settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
        ]
      : [
          { route: "/", label: "Command", icon: <Compass className="h-4 w-4" /> },
          { route: "/search", label: "Discover", icon: <Search className="h-4 w-4" /> },
          { route: "/study", label: "Study", icon: <GraduationCap className="h-4 w-4" /> },
          { route: "/jobs", label: "Jobs", icon: <Briefcase className="h-4 w-4" /> },
          { route: "/showcase", label: "Showcase", icon: <Layers className="h-4 w-4" /> },
          { route: "/news", label: "Markets", icon: <Newspaper className="h-4 w-4" /> },
          { route: "/add", label: "Add / Claim", icon: <Building2 className="h-4 w-4" /> },
          { route: "/vault", label: "Vault", icon: <Bookmark className="h-4 w-4" /> },
          { route: "/blocking", label: "Shield", icon: <Shield className="h-4 w-4" /> },
          { route: "/settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
        ];

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Top Browser Chrome */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)]/92 backdrop-blur-xl">
        {/* Tab Strip (Horizontal mode) */}
        {tabLayout === "horizontal" && (
          <div className="flex items-center gap-1 border-b border-[var(--border-subtle)] px-3 py-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="mr-2 flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-bold tracking-[0.18em] uppercase text-[var(--accent)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
            >
              <img src="/brand/chanikya-emblem.svg" alt="" className="h-5 w-5" />
              <span className="hidden sm:inline">Chanikya</span>
            </button>

            <div className="flex items-center gap-1 min-w-0">
              {tabs.map((tab) => {
                const active = tab.id === activeTabId;
                return (
                  <div
                    key={tab.id}
                    className={`group flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs transition max-w-[190px] ${
                      active
                        ? "border-[var(--border-gold)] bg-[var(--bg-panel)] text-[var(--ink-primary)] font-medium"
                        : "border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-secondary)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => switchTab(tab.id)}
                      className="truncate text-left cursor-pointer"
                    >
                      {tab.title}
                    </button>
                    <button
                      type="button"
                      aria-label={`Close ${tab.title}`}
                      onClick={() => closeTab(tab.id)}
                      className="opacity-50 hover:opacity-100 cursor-pointer shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => openNewTab("/", "New Tab")}
                title="Open new tab"
                className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Mode Pills */}
            <div className="ml-auto flex items-center gap-1 shrink-0">
              {MODE_OPTIONS.map((opt) => {
                const active = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.hint}
                    onClick={() => setMode(opt.id)}
                    className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide transition cursor-pointer ${
                      active
                        ? opt.id === "dhyana"
                          ? "bg-[var(--ok-soft)] text-[var(--ok)] border border-[color:rgba(52,199,145,0.4)]"
                          : opt.id === "private"
                            ? "bg-[var(--bad-soft)] text-[var(--bad)] border border-[color:rgba(235,107,90,0.4)]"
                            : "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] border border-transparent"
                    }`}
                  >
                    {opt.icon}
                    <span className="hidden md:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Unified Omni-Bar & Browser Controls */}
        <div className="flex items-center gap-2 px-3 py-2 flex-wrap lg:flex-nowrap">
          {tabLayout === "vertical" && (
            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-bold tracking-[0.18em] uppercase text-[var(--accent)] cursor-pointer"
            >
              <img src="/brand/chanikya-emblem.svg" alt="" className="h-5 w-5" />
            </button>
          )}

          {/* Omni-Bar */}
          <form onSubmit={submitOmni} className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              ref={omniRef}
              value={omniValue}
              onChange={(e) => setOmniValue(e.target.value)}
              placeholder={
                mode === "study"
                  ? "Search papers, textbooks, repos — or type a domain to X-Ray (Ctrl+K)"
                  : "Search any business, category, city, or enter a domain to X-Ray… ( / )"
              }
              aria-label="Unified browser bar"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] py-1.5 pl-9 pr-20 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--border-gold)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Ctrl+K
            </button>
          </form>

          {/* Compact Action Strip */}
          <div className="flex items-center gap-1.5 shrink-0">
            <label className="sr-only" htmlFor="global-country">
              Market country
            </label>
            <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-xs">
              <Globe className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              <select
                id="global-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="bg-transparent text-xs font-medium text-[var(--ink-primary)] focus:outline-none cursor-pointer"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code} className="bg-[var(--bg-panel)] text-[var(--ink-primary)]">
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="hidden sm:flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-xs" title="Bhāṣā — Language & RTL script">
              <span className="font-semibold text-[var(--accent)]">अ</span>
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => setLang(e.target.value as BhashaLang)}
                className="bg-transparent text-xs font-medium text-[var(--ink-primary)] focus:outline-none cursor-pointer"
              >
                {BHASHA_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-[var(--bg-panel)] text-[var(--ink-primary)]">
                    {l.native}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => navigate("/blocking")}
              title={`Shield preset: ${shieldPreset}`}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition ${
                shieldPreset === "off"
                  ? "border-[var(--bad)] text-[var(--bad)] bg-[var(--bad-soft)]"
                  : "border-[var(--border-subtle)] text-[var(--ok)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)]"
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span className="hidden sm:inline capitalize">{shieldPreset}</span>
            </button>

            <button
              type="button"
              onClick={() => addBookmark(activeTab.title, activeTab.route)}
              title="Save current page to Local Vault"
              className={`rounded-lg border p-1.5 cursor-pointer transition ${
                isBookmarked
                  ? "border-[var(--border-gold)] text-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--border-subtle)] text-[var(--ink-muted)] bg-[var(--bg-panel)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
            </button>

            {mode !== "dhyana" && (
              <>
                <button
                  type="button"
                  onClick={() => setSplitRoute(splitRoute ? null : "/study")}
                  title="Toggle Split View (Ctrl+\)"
                  className={`hidden md:flex items-center gap-1 rounded-lg border px-2 py-1 text-xs cursor-pointer transition ${
                    splitRoute
                      ? "border-[var(--border-gold)] text-[var(--accent)] bg-[var(--accent-soft)]"
                      : "border-[var(--border-subtle)] text-[var(--ink-muted)] bg-[var(--bg-panel)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setXrayOpen(!xrayOpen)}
                  title="Toggle X-Ray Business Sidebar (Ctrl+Shift+X)"
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition ${
                    xrayOpen
                      ? "border-[var(--border-gold)] text-[var(--accent)] bg-[var(--accent-soft)]"
                      : "border-[var(--border-subtle)] text-[var(--ink-secondary)] bg-[var(--bg-panel)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <PanelLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">X-Ray</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              title={`Switch to ${resolvedTheme === "dark" ? "Alabaster Daylight" : "Obsidian Dusk"}`}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              {resolvedTheme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Area: Optional Left Rail + Active Canvas + Optional X-Ray */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Navigation Rail (hidden on Dhyāna New Tab for pure stillness) */}
        {!(mode === "dhyana" && currentPath === "/") && (
          <aside className="hidden md:flex w-[76px] shrink-0 flex-col items-center gap-1 border-r border-[var(--border-subtle)] bg-[var(--bg-chrome)]/65 py-3 px-1.5 overflow-y-auto">
            {tabLayout === "vertical" && (
              <div className="mb-2 flex w-full flex-col gap-1 border-b border-[var(--border-subtle)] pb-2">
                {tabs.map((tab, i) => (
                  <button
                    key={tab.id}
                    type="button"
                    title={tab.title}
                    onClick={() => switchTab(tab.id)}
                    className={`w-full rounded-lg py-1.5 text-[10px] font-bold cursor-pointer ${
                      tab.id === activeTabId
                        ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    T{i + 1}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => openNewTab("/")}
                  title="New tab"
                  className="w-full rounded-lg py-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] flex justify-center cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {navItems.map((item) => {
              const active =
                item.route === "/" ? currentPath === "/" : currentPath.startsWith(item.route);
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  title={item.label}
                  className={`flex w-full flex-col items-center gap-1 rounded-xl py-2 px-1 text-[10px] font-medium transition cursor-pointer ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-gold)]"
                      : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] border border-transparent"
                  }`}
                >
                  {item.icon}
                  <span className="truncate max-w-full">{item.label}</span>
                </button>
              );
            })}
          </aside>
        )}

        {/* Active View */}
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)] px-2 py-1.5 shrink-0"
      >
        {[
          { route: "/", label: "Home", icon: <Compass className="h-4 w-4" /> },
          { route: "/search", label: "Search", icon: <Search className="h-4 w-4" /> },
          { route: "/study", label: "Study", icon: <GraduationCap className="h-4 w-4" /> },
          { route: "/jobs", label: "Jobs", icon: <Briefcase className="h-4 w-4" /> },
          { route: "/settings", label: "More", icon: <Settings className="h-4 w-4" /> },
        ].map((item) => {
          const active = item.route === "/" ? currentPath === "/" : currentPath.startsWith(item.route);
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => navigate(item.route)}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10px] font-medium cursor-pointer ${
                active ? "text-[var(--accent)]" : "text-[var(--ink-muted)]"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
