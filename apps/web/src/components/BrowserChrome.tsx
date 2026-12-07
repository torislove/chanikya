import React from "react";
import { Columns2, Globe, PanelLeft, Plus, Search, X } from "lucide-react";
import { useAppState } from "../context/AppStateContext";
import { BHASHA_LANGUAGES, type BhashaLang } from "../i18n/translations";
import { MedallionIcon } from "./MedallionIcon";

const COUNTRIES = [
  { code: "ALL", label: "Global" },
  { code: "IN", label: "IN" },
  { code: "US", label: "US" },
  { code: "GB", label: "UK" },
  { code: "AU", label: "AU" },
  { code: "AE", label: "AE" },
];

const NAV_LINKS = [
  { route: "/", label: "Home" },
  { route: "/explore", label: "3D Cosmos" },
  { route: "/search", label: "Artha" },
  { route: "/study", label: "Gurukul" },
  { route: "/jobs", label: "Kārya" },
  { route: "/showcase", label: "Showcase" },
  { route: "/blocking", label: "Kavacha" },
  { route: "/settings", label: "Settings" },
];

export function BrowserChrome({ children }: { children: React.ReactNode }) {
  const {
    mode,
    resolvedTheme,
    setTheme,
    compactMode,
    country,
    setCountry,
    lang,
    setLang,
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
    buddhiOpen,
    setBuddhiOpen,
    setCommandOpen,
  } = useAppState();

  const currentPath = activeTab.route.split("?")[0] || "/";

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Ultra-Clean Single-Row 52px Viśvarūpa Navigation Bar */}
      {!compactMode && (
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)]/86 backdrop-blur-xl">
          <div className="mx-auto flex h-[52px] items-center justify-between gap-3 px-4">
            {/* Left: Brand Medallion + Editorial Wordmark */}
            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex items-center gap-2.5 text-left cursor-pointer shrink-0 group"
            >
              <MedallionIcon scope="dhyana" size={24} />
              <div className="flex items-baseline gap-2.5">
                <span className="font-display-serif text-lg font-semibold tracking-wide text-[var(--ink-primary)] group-hover:text-[var(--accent)] transition">
                  Chanikya
                </span>
                <span className="hidden xl:inline text-[9px] font-medium uppercase tracking-[0.22em] text-[var(--ink-muted)]">
                  The Sovereign Sanctuary of Knowledge &amp; Commerce
                </span>
              </div>
            </button>

            {/* Center: Quiet Architectural Hairline Navigation Links */}
            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-5 h-full">
              {NAV_LINKS.map((item) => {
                const active = item.route === "/" ? currentPath === "/" : currentPath.startsWith(item.route);
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => navigate(item.route)}
                    className={`relative flex h-full items-center text-[12px] tracking-wide transition cursor-pointer ${
                      active
                        ? "text-[var(--ink-primary)] font-medium"
                        : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <span>{item.label}</span>
                    {active && (
                      <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[var(--accent)]" />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right: Minimalist Search ⌘K, Gold Ask Buddhi CTA, Locale & ☼/☾ Toggle */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                title="Command & Diacritic-Free Search (Ctrl+K)"
                className="inline-flex items-center gap-2 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-panel)]/70 px-2.5 py-1 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] cursor-pointer transition"
              >
                <Search className="h-3 w-3 text-[var(--ink-muted)]" />
                <span className="hidden sm:inline">Search</span>
                <kbd className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">⌘K</kbd>
              </button>

              <button
                type="button"
                onClick={() => setBuddhiOpen(!buddhiOpen)}
                title="Buddhi AI Studio, Vāk Voice & Patra Resume (Ctrl+J)"
                className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition ${
                  buddhiOpen
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
                }`}
              >
                <span>Ask Buddhi</span>
              </button>

              <div className="hidden md:flex items-center gap-1 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-panel)]/65 px-2 py-1 text-[11px]">
                <Globe className="h-3 w-3 text-[var(--ink-muted)]" />
                <select
                  aria-label="Market country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="bg-transparent text-[11px] text-[var(--ink-secondary)] focus:outline-none cursor-pointer"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code} className="bg-[var(--bg-panel)] text-[var(--ink-primary)]">
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="hidden md:flex items-center gap-1 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-panel)]/65 px-1.5 py-1 text-[11px]" title="Bhāṣā Language">
                <select
                  aria-label="Language"
                  value={lang}
                  onChange={(e) => setLang(e.target.value as BhashaLang)}
                  className="bg-transparent text-[11px] text-[var(--ink-secondary)] focus:outline-none cursor-pointer"
                >
                  {BHASHA_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code} className="bg-[var(--bg-panel)] text-[var(--ink-primary)]">
                      {l.native}
                    </option>
                  ))}
                </select>
              </div>

              {mode !== "dhyana" && (
                <>
                  <button
                    type="button"
                    onClick={() => setSplitRoute(splitRoute ? null : "/study")}
                    title="Split View"
                    className={`hidden xl:inline-flex rounded-[2px] border p-1.5 cursor-pointer ${
                      splitRoute ? "border-[var(--border-gold)] text-[var(--accent)]" : "border-[var(--border-subtle)] text-[var(--ink-muted)]"
                    }`}
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setXrayOpen(!xrayOpen)}
                    title="X-Ray Sidebar"
                    className={`hidden xl:inline-flex rounded-[2px] border p-1.5 cursor-pointer ${
                      xrayOpen ? "border-[var(--border-gold)] text-[var(--accent)]" : "border-[var(--border-subtle)] text-[var(--ink-muted)]"
                    }`}
                  >
                    <PanelLeft className="h-3.5 w-3.5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => openNewTab("/", "New Tab")}
                title="New Tab"
                className="rounded-[2px] border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setTheme(resolvedTheme === "parchment" ? "ink" : "parchment")}
                title={`Switch to ${resolvedTheme === "parchment" ? "Cosmic Ink (☾)" : "Parchment (☼)"}`}
                className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-panel)]/70 px-2 py-1 text-xs text-[var(--accent)] hover:border-[var(--border-gold)] cursor-pointer transition"
              >
                {resolvedTheme === "parchment" ? "☾" : "☼"}
              </button>
            </div>
          </div>

          {/* Minimal Multi-Tab Bar — Appears ONLY when 2+ tabs are open */}
          {tabs.length > 1 && (
            <div className="flex items-center gap-1 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-4 py-1 overflow-x-auto">
              {tabs.map((tab) => {
                const active = tab.id === activeTabId;
                return (
                  <div
                    key={tab.id}
                    className={`flex items-center gap-2 rounded-[2px] border px-2.5 py-0.5 text-[11px] max-w-[180px] ${
                      active
                        ? "border-[var(--border-gold)] bg-[var(--bg-panel)] text-[var(--ink-primary)]"
                        : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]"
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
      )}

      <main className="relative flex-1 min-h-0 overflow-hidden">{children}</main>
    </div>
  );
}
