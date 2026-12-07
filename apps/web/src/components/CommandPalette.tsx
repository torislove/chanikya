import { useEffect, useMemo, useState } from "react";
import { Command } from "cmdk";
import {
  Building2,
  Compass,
  Globe,
  Megaphone,
  Moon,
  Plus,
  Search,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  Video,
} from "lucide-react";
import { useAppState } from "../context/AppStateContext";
import { api } from "../api/client";
import type { PillarItem, SuggestItem } from "../types";

export function CommandPalette() {
  const {
    commandOpen,
    setCommandOpen,
    navigate,
    openNewTab,
    country,
    setCountry,
    theme,
    setTheme,
    setBuddhiOpen,
    setXrayOpen,
  } = useAppState();
  const [query, setQuery] = useState("");
  const [pillars, setPillars] = useState<PillarItem[]>([]);
  const [liveHits, setLiveHits] = useState<SuggestItem[]>([]);

  useEffect(() => {
    if (!commandOpen) return;
    setQuery("");
    setLiveHits([]);
    if (!pillars.length) {
      api.categories().then((d) => setPillars(d.pillars)).catch(() => undefined);
    }
  }, [commandOpen, pillars.length]);

  useEffect(() => {
    if (!commandOpen) return;
    const q = query.trim();
    if (q.length < 2) {
      setLiveHits([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api.suggest({ q, country: country !== "ALL" ? country : undefined, limit: 6 }, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) setLiveHits(res.suggestions);
        })
        .catch(() => {
          if (!controller.signal.aborted) setLiveHits([]);
        });
    }, 90);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [commandOpen, query, country]);

  const runAction = (fn: () => void) => {
    fn();
    setCommandOpen(false);
  };

  const quickActions = useMemo(
    () => [
      { id: "act-post", label: "Post Product, Reel or RFQ in Chanikya Sabha", hint: "C", icon: Megaphone, fn: () => navigate("/feed?compose=1") },
      { id: "act-site", label: "Create Free Business Website & Store", hint: "Free", icon: Plus, fn: () => navigate("/add") },
      { id: "act-ai", label: "Open Buddhi Business AI Desk", hint: "Ctrl+J", icon: Sparkles, fn: () => setBuddhiOpen(true) },
      { id: "act-xray", label: "Inspect Trust & Registries (X-Ray Panel)", hint: "Trust", icon: Shield, fn: () => setXrayOpen(true) },
      { id: "act-tab", label: "Open New Browser Workspace Tab", hint: "Tab", icon: Video, fn: () => openNewTab("/") },
    ],
    [navigate, openNewTab, setBuddhiOpen, setXrayOpen],
  );

  if (!commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 pt-16 sm:pt-20 px-4 backdrop-blur-xs"
      onClick={() => setCommandOpen(false)}
    >
      <div
        role="dialog"
        aria-label="Chanikya Command Bar"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] shadow-2xl"
      >
        <Command label="Chanikya Power Search" shouldFilter={true} className="flex flex-col">
          <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3.5">
            <Search className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
            <Command.Input
              autoFocus
              value={query}
              onValueChange={setQuery}
              onKeyDown={(e) => {
                if (e.key === "Escape") setCommandOpen(false);
              }}
              placeholder="Search businesses, products, categories, or run an action…"
              className="flex-1 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
            <kbd className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--ink-muted)]">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[min(28rem,65vh)] overflow-y-auto p-2 space-y-2 text-xs">
            <Command.Empty className="p-6 text-center text-xs text-[var(--ink-muted)]">
              No matching command or business. Press Enter on a search on Home or Esc to close.
            </Command.Empty>

            {liveHits.length > 0 && (
              <Command.Group heading="Live Businesses, Stores & Products" className="px-1 text-[11px] font-semibold text-[var(--gold-ink)]">
                {liveHits.map((hit) => (
                  <Command.Item
                    key={`live-${hit.kind}-${hit.text}`}
                    value={`live ${hit.text} ${hit.subtitle || ""}`}
                    onSelect={() =>
                      runAction(() => {
                        if (hit.route) navigate(hit.route);
                        else navigate(`/omni?q=${encodeURIComponent(hit.text)}`);
                      })
                    }
                    className="mt-1 flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 text-left cursor-pointer text-[var(--ink-primary)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {hit.kind === "site" ? (
                        <Store className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
                      ) : hit.kind === "product" ? (
                        <ShoppingBag className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
                      ) : (
                        <Building2 className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{hit.text}</div>
                        {hit.subtitle && <div className="truncate text-[11px] text-[var(--ink-muted)]">{hit.subtitle}</div>}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] capitalize text-[var(--ink-muted)]">
                      {hit.kind}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            <Command.Group heading="Quick Actions" className="px-1 text-[11px] font-semibold text-[var(--ink-muted)]">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <Command.Item
                    key={act.id}
                    value={act.label}
                    onSelect={() => runAction(act.fn)}
                    className="mt-1 flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 text-left cursor-pointer text-[var(--ink-primary)]"
                  >
                    <span className="flex items-center gap-2.5 text-sm font-medium">
                      <Icon className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
                      {act.label}
                    </span>
                    <kbd className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                      {act.hint}
                    </kbd>
                  </Command.Item>
                );
              })}
            </Command.Group>

            <Command.Group heading="Navigate Workspaces" className="px-1 text-[11px] font-semibold text-[var(--ink-muted)]">
              {[
                { label: "Home Discovery Search", route: "/" },
                { label: "Verified Business Directory & Map", route: "/search" },
                { label: "Free Business Websites & Online Stores", route: "/sites" },
                { label: "Chanikya Sabha — Social Feed, Reels & Circles", route: "/feed" },
                { label: "Trade & City Community Groups", route: "/groups" },
                { label: "Direct Fee-Free Business Jobs", route: "/jobs" },
                { label: "Verified Professionals Showcase", route: "/showcase" },
                { label: "Saved Business Leads Vault", route: "/vault" },
                { label: "Settings, Privacy & Ad Blocking", route: "/settings" },
              ].map((nav) => (
                <Command.Item
                  key={nav.route}
                  value={nav.label}
                  onSelect={() => runAction(() => navigate(nav.route))}
                  className="mt-1 flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 text-left cursor-pointer text-[var(--ink-primary)]"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium">
                    <Compass className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                    {nav.label}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">{nav.route}</span>
                </Command.Item>
              ))}
            </Command.Group>

            {pillars.length > 0 && (
              <Command.Group heading="Industry Categories" className="px-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                {pillars.map((p) => (
                  <Command.Item
                    key={p.id}
                    value={`${p.name} ${p.description}`}
                    onSelect={() => runAction(() => navigate(`/search?pillar=${encodeURIComponent(p.id)}`))}
                    className="mt-1 flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 text-left cursor-pointer text-[var(--ink-primary)]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{p.name}</div>
                      <div className="text-[11px] text-[var(--ink-muted)] truncate">{p.description}</div>
                    </div>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            <Command.Group heading="Theme & Country" className="px-1 text-[11px] font-semibold text-[var(--ink-muted)]">
              <Command.Item
                value="Toggle Light White Dark Black Theme"
                onSelect={() => runAction(() => setTheme(theme === "dark" ? "light" : "dark"))}
                className="mt-1 flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 text-left cursor-pointer text-[var(--ink-primary)]"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium">
                  {theme === "dark" ? <Sun className="h-4 w-4 text-[var(--brand-gold)]" /> : <Moon className="h-4 w-4" />}
                  Switch to {theme === "dark" ? "Pure White Light Mode" : "Pure Black Dark Mode"}
                </span>
              </Command.Item>
              {[
                { code: "ALL", label: "Global (All 5 Countries)" },
                { code: "IN", label: "India (IN)" },
                { code: "US", label: "United States (US)" },
                { code: "GB", label: "United Kingdom (UK)" },
                { code: "AU", label: "Australia (AU)" },
                { code: "AE", label: "UAE (AE)" },
              ].map((c) => (
                <Command.Item
                  key={c.code}
                  value={`Country ${c.label}`}
                  onSelect={() => runAction(() => setCountry(c.code))}
                  className="mt-1 flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 text-left cursor-pointer text-[var(--ink-primary)]"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium">
                    <Globe className="h-3.5 w-3.5 text-[var(--ink-muted)]" /> {c.label}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
