import { useEffect, useMemo, useRef, useState } from "react";
import { Command, Compass, Globe, Moon, Search, Shield, Sparkles, Sun } from "lucide-react";
import { useAppState } from "../context/AppStateContext";
import { api } from "../api/client";
import type { PillarItem } from "../types";

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  detail?: string;
  action: () => void;
}

export function CommandPalette() {
  const {
    commandOpen,
    setCommandOpen,
    navigate,
    openNewTab,
    setCountry,
    theme,
    setTheme,
    setBuddhiOpen,
    setXrayOpen,
  } = useAppState();
  const [query, setQuery] = useState("");
  const [pillars, setPillars] = useState<PillarItem[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!commandOpen) return;
    setQuery("");
    window.setTimeout(() => inputRef.current?.focus(), 20);
    if (!pillars.length) {
      api.categories().then((d) => setPillars(d.pillars)).catch(() => undefined);
    }
  }, [commandOpen, pillars.length]);

  const items: PaletteItem[] = useMemo(() => {
    const base: PaletteItem[] = [
      { id: "nav-home", group: "Pages", label: "Home Search", action: () => navigate("/") },
      { id: "nav-search", group: "Pages", label: "Businesses Directory & Map", action: () => navigate("/search") },
      { id: "nav-sites", group: "Customer Growth", label: "Free Business & Professional Websites / Stores", action: () => navigate("/sites") },
      { id: "nav-feed", group: "Network", label: "Business-Only B2B & B2C Social Feed", action: () => navigate("/feed") },
      { id: "nav-groups", group: "Network", label: "City & Industry Business Community Groups", action: () => navigate("/groups") },
      { id: "nav-add", group: "Customer Growth", label: "Full Country-Adaptive Business Onboarding", action: () => navigate("/add") },
      { id: "nav-jobs", group: "Pages", label: "Jobs — Fee-Free Direct Hiring", action: () => navigate("/jobs") },
      { id: "nav-showcase", group: "Pages", label: "Showcase — Verified @handle Pages", action: () => navigate("/showcase") },
      { id: "nav-vault", group: "Pages", label: "Saved Business Leads", action: () => navigate("/vault") },
      { id: "nav-privacy", group: "Pages", label: "Privacy & Ad Blocking", action: () => navigate("/blocking") },
      { id: "nav-settings", group: "Pages", label: "Settings", action: () => navigate("/settings") },
      { id: "act-tab", group: "Actions", label: "Open New Tab", action: () => openNewTab("/") },
      { id: "act-ai", group: "Actions", label: "Open Business AI Assistant (Ctrl+J)", action: () => setBuddhiOpen(true) },
      { id: "act-xray", group: "Actions", label: "Check a Business Website (X-Ray)", action: () => setXrayOpen(true) },
      { id: "theme-light", group: "Theme", label: "Light Mode (White)", action: () => setTheme("light") },
      { id: "theme-dark", group: "Theme", label: "Dark Mode (Black)", action: () => setTheme("dark") },
      { id: "country-all", group: "Country", label: "Worldwide", action: () => setCountry("ALL") },
      { id: "country-in", group: "Country", label: "India (IN)", action: () => setCountry("IN") },
      { id: "country-us", group: "Country", label: "United States (US)", action: () => setCountry("US") },
      { id: "country-gb", group: "Country", label: "United Kingdom (UK)", action: () => setCountry("GB") },
      { id: "country-au", group: "Country", label: "Australia (AU)", action: () => setCountry("AU") },
      { id: "country-ae", group: "Country", label: "UAE (AE)", action: () => setCountry("AE") },
    ];
    for (const p of pillars) {
      base.push({
        id: `pillar-${p.id}`,
        group: "Categories",
        label: p.name,
        detail: p.description,
        action: () => navigate(`/search?pillar=${encodeURIComponent(p.id)}`),
      });
    }
    return base;
  }, [navigate, openNewTab, pillars, setBuddhiOpen, setCountry, setTheme, setXrayOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items
      .filter((i) => i.label.toLowerCase().includes(q) || (i.detail || "").toLowerCase().includes(q) || i.group.toLowerCase().includes(q))
      .slice(0, 16);
  }, [items, query]);

  if (!commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-20 px-4 backdrop-blur-xs"
      onClick={() => setCommandOpen(false)}
    >
      <div
        role="dialog"
        aria-label="Quick Search"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] shadow-[var(--shadow-soft)]"
      >
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
          <Command className="h-4 w-4 text-[var(--ink-muted)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setCommandOpen(false);
              if (e.key === "Enter" && filtered[0]) {
                filtered[0].action();
                setCommandOpen(false);
              }
            }}
            placeholder="Jump to a page, category, country, or action…"
            className="flex-1 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">ESC</span>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.action();
                setCommandOpen(false);
              }}
              className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {item.group === "Customer Growth" ? (
                    <Sparkles className="h-3.5 w-3.5 text-[var(--ok)] shrink-0" />
                  ) : item.group === "Country" ? (
                    <Globe className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                  ) : item.group === "Theme" ? (
                    theme === "dark" ? <Sun className="h-3.5 w-3.5 shrink-0" /> : <Moon className="h-3.5 w-3.5 shrink-0" />
                  ) : item.group === "Categories" ? (
                    <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                  ) : item.id === "nav-privacy" ? (
                    <Shield className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                  ) : (
                    <Compass className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                  )}
                  <span className="truncate text-sm font-medium text-[var(--ink-primary)]">{item.label}</span>
                </div>
                {item.detail && <p className="ml-5.5 truncate text-xs text-[var(--ink-muted)]">{item.detail}</p>}
              </div>
              <span className="shrink-0 rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                {item.group}
              </span>
            </button>
          ))}
          {!filtered.length && (
            <div className="p-6 text-center text-xs text-[var(--ink-muted)]">No matches. Press Esc to close.</div>
          )}
        </div>
      </div>
    </div>
  );
}
