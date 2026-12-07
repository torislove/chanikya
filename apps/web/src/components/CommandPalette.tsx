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
    setMode,
    setCountry,
    resolvedTheme,
    setTheme,
    compactMode,
    setCompactMode,
    setBuddhiOpen,
    setShieldPreset,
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
      { id: "nav-home", group: "Navigate", label: "New Tab / Command Center", action: () => navigate("/") },
      { id: "nav-search", group: "Navigate", label: "Omni-Business Discovery & Map", action: () => navigate("/search") },
      { id: "nav-study", group: "Navigate", label: "Gurukul — Open Research & Textbooks", action: () => navigate("/study") },
      { id: "nav-jobs", group: "Navigate", label: "Karma — Free Scam-Checked Jobs", action: () => navigate("/jobs") },
      { id: "nav-showcase", group: "Navigate", label: "Verified Showcase Profiles", action: () => navigate("/showcase") },
      { id: "nav-news", group: "Navigate", label: "Markets, FX & Business News", action: () => navigate("/news") },
      { id: "nav-add", group: "Navigate", label: "Add or Claim Your Business", action: () => navigate("/add") },
      { id: "nav-vault", group: "Navigate", label: "Local Vault & Bookmarks", action: () => navigate("/vault") },
      { id: "nav-shield", group: "Navigate", label: "Shield & Privacy Controls", action: () => navigate("/blocking") },
      { id: "nav-settings", group: "Navigate", label: "Settings, Modes & Manifesto", action: () => navigate("/settings") },
      { id: "act-tab", group: "Browser", label: "Open New Tab", action: () => openNewTab("/") },
      { id: "act-buddhi", group: "Browser", label: "Open Buddhi Conversational AI (Ctrl+J)", action: () => setBuddhiOpen(true) },
      { id: "act-xray", group: "Browser", label: "Toggle X-Ray Business Sidebar", action: () => setXrayOpen(true) },
      { id: "act-compact", group: "Browser", label: `${compactMode ? "Exit" : "Enter"} Zen Compact Mode`, action: () => setCompactMode(!compactMode) },
      { id: "theme-obsidian", group: "Themes", label: "Theme: Obsidian Sovereign (Dark Gold)", action: () => setTheme("obsidian") },
      { id: "theme-alabaster", group: "Themes", label: "Theme: Nalanda Alabaster (Daylight)", action: () => setTheme("alabaster") },
      { id: "theme-surya", group: "Themes", label: "Theme: Surya Amber (Twilight)", action: () => setTheme("surya") },
      { id: "theme-aranya", group: "Themes", label: "Theme: Aranya Forest (Jade)", action: () => setTheme("aranya") },
      { id: "theme-firefox", group: "Themes", label: "Theme: Firefox Steel Minimal", action: () => setTheme("firefox") },
      { id: "theme-oled", group: "Themes", label: "Theme: OLED Pitch Black", action: () => setTheme("oled") },
      { id: "mode-dhyana", group: "Modes", label: "Dhyāna Mode (Default — Search Only)", detail: "Zero feeds, zero distractions", action: () => setMode("dhyana") },
      { id: "mode-work", group: "Modes", label: "Work Mode (Full Commercial Discovery)", detail: "Markets, map, news, jobs, X-Ray", action: () => setMode("work") },
      { id: "mode-study", group: "Modes", label: "Study Mode (Gurukul Research)", detail: "OpenAlex, arXiv, PubMed, OpenStax", action: () => setMode("study") },
      { id: "mode-private", group: "Modes", label: "Private Mode (Ephemeral)", detail: "No local history saved", action: () => setMode("private") },
      { id: "shield-family", group: "Shield", label: "Shield: Family Preset (Recommended)", action: () => setShieldPreset("family") },
      { id: "shield-strict", group: "Shield", label: "Shield: Strict Preset", action: () => setShieldPreset("strict") },
      { id: "country-in", group: "Markets", label: "Switch Market: India (IN)", action: () => setCountry("IN") },
      { id: "country-us", group: "Markets", label: "Switch Market: United States (US)", action: () => setCountry("US") },
      { id: "country-gb", group: "Markets", label: "Switch Market: United Kingdom (UK)", action: () => setCountry("GB") },
      { id: "country-au", group: "Markets", label: "Switch Market: Australia (AU)", action: () => setCountry("AU") },
      { id: "country-ae", group: "Markets", label: "Switch Market: UAE (AE)", action: () => setCountry("AE") },
      { id: "country-all", group: "Markets", label: "Switch Market: Worldwide", action: () => setCountry("ALL") },
    ];
    for (const p of pillars) {
      base.push({
        id: `pillar-${p.id}`,
        group: "All Categories",
        label: `Explore ${p.name}`,
        detail: p.description,
        action: () => navigate(`/search?pillar=${encodeURIComponent(p.id)}`),
      });
    }
    return base;
  }, [compactMode, navigate, openNewTab, pillars, setBuddhiOpen, setCompactMode, setCountry, setMode, setShieldPreset, setTheme, setXrayOpen]);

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
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-20 px-4 backdrop-blur-sm"
      onClick={() => setCommandOpen(false)}
    >
      <div
        role="dialog"
        aria-label="Command Palette"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] shadow-[var(--shadow-soft)]"
      >
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
          <Command className="h-4 w-4 text-[var(--accent)]" />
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
            placeholder="Jump to a mode, category pillar, page, country, or action…"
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
                  {item.group === "Modes" ? (
                    <Sparkles className="h-3.5 w-3.5 text-[var(--ok)] shrink-0" />
                  ) : item.group === "Shield" ? (
                    <Shield className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  ) : item.group === "Markets" ? (
                    <Globe className="h-3.5 w-3.5 text-[var(--info)] shrink-0" />
                  ) : item.group === "Browser" || item.group === "Themes" ? (
                    resolvedTheme === "alabaster" ? <Moon className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" /> : <Sun className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  ) : item.group === "All Categories" ? (
                    <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                  ) : (
                    <Compass className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  )}
                  <span className="truncate text-sm font-medium text-[var(--ink-primary)]">{item.label}</span>
                </div>
                {item.detail && <p className="ml-5.5 truncate text-xs text-[var(--ink-muted)]">{item.detail}</p>}
              </div>
              <span className="shrink-0 rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                {item.group}
              </span>
            </button>
          ))}
          {!filtered.length && (
            <div className="p-6 text-center text-xs text-[var(--ink-muted)]">No matching command. Press Esc to close.</div>
          )}
        </div>
      </div>
    </div>
  );
}
