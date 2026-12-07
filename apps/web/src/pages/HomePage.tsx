import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowUp,
  Briefcase,
  Code2,
  Globe2,
  Megaphone,
  Phone,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { ModeBarAboveSearch } from "../components/ModeBarAboveSearch";
import { SearchModes, type WebSearchMode } from "../components/SearchModes";
import { LiquidGlassFeatureModal, type GlassSheetId } from "../components/LiquidGlassFeatureModal";
import { VideoCallModal } from "../components/sabha/VideoCallModal";
import type { ShowcaseSummary, SuggestItem } from "../types";

const QUICK_CATEGORIES = [
  { label: "Dentists in Guntur", q: "dentists in guntur" },
  { label: "Dentists in Bengaluru", q: "dentists in bengaluru" },
  { label: "CNC & Manufacturing", q: "cnc machining pune" },
  { label: "Guntur Spices & Exports", q: "spices guntur" },
  { label: "Chartered Accountants", q: "chartered accountant" },
  { label: "Chanikya Sabha", route: "/feed" },
  { label: "Peer Pods & Guilds", route: "/groups" },
];

const BROWSE_ROUTES: Partial<Record<WebSearchMode, string>> = {
  sites: "/sites",
  showcase: "/showcase",
  products: "/sites",
  news: "/feed",
};

const SUGGESTION_KIND: Partial<Record<WebSearchMode, SuggestItem["kind"]>> = {
  sites: "site",
  business: "business",
  showcase: "showcase",
  products: "product",
};

const BUYER_PILLS: Array<{ id: GlassSheetId; label: string; badge: string; icon: typeof Phone }> = [
  { id: "buyers_contacts", label: "Map & Contacts", badge: "CSV / vCard", icon: Phone },
  { id: "buyers_stores", label: "Stores & Quotes", badge: "0% Fee", icon: Store },
  { id: "buyers_trust", label: "Trust & GSTIN", badge: "X-Ray", icon: ShieldCheck },
  { id: "buyers_jobs", label: "Jobs & Bounties", badge: "Direct", icon: Briefcase },
];

const CREATOR_PILLS: Array<{ id: GlassSheetId; label: string; badge: string; icon: typeof Store }> = [
  { id: "pro_website", label: "Free Store 60s", badge: "Build", icon: Rocket },
  { id: "pro_sabha", label: "Chanikya Sabha", badge: "Social", icon: Megaphone },
  { id: "pro_pods_groups", label: "Peer Pods (5-15)", badge: "No One Alone", icon: Users },
  { id: "pro_embed", label: "1-Line Embed", badge: "Widget", icon: Code2 },
];

export function HomePage() {
  const { t, i18n } = useTranslation();
  const { navigate, openXrayFor, setBuddhiOpen, askBuddhi, addRecentSearch, userLocation } = useAppState();
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<WebSearchMode>("all");
  const [launches, setLaunches] = useState<ShowcaseSummary[]>([]);
  const [activeSheet, setActiveSheet] = useState<GlassSheetId | null>(null);
  const [activeCall, setActiveCall] = useState<{ roomId: string; title: string } | null>(null);

  useEffect(() => {
    api.listShowcase().then((res) => setLaunches(res.profiles.slice(0, 3))).catch(() => undefined);
  }, []);

  const handleUpvote = async (handle: string) => {
    const res = await api.upvoteShowcase(handle);
    setLaunches((prev) => prev.map((p) => (p.handle === handle ? { ...p, upvotes: res.upvotes } : p)));
  };

  const handleSearchSubmit = (text: string, scope: WebSearchMode) => {
    const q = text.trim();
    if (scope === "ai") {
      setBuddhiOpen(true);
      if (q.length >= 2) void askBuddhi(q, { scope: "auto" });
      return;
    }
    const locSuffix = userLocation ? `&lat=${userLocation.lat}&lon=${userLocation.lon}&radius_m=25000` : "";
    if (!q) {
      const destination = BROWSE_ROUTES[scope];
      if (destination) {
        navigate(destination);
        return;
      }
      navigate(`/search${userLocation ? `?lat=${userLocation.lat}&lon=${userLocation.lon}&radius_m=25000` : ""}`);
      return;
    }
    navigate(`/omni?q=${encodeURIComponent(q)}&scope=${scope}${locSuffix}`);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-116px)] max-w-5xl flex-col items-center justify-center px-4 py-8 text-center">
      <div className="mx-auto flex w-full flex-col items-center space-y-6 text-center">
        <header className="flex flex-col items-center space-y-3 text-center">
          <img
            src="/brand/chanikya-emblem.svg"
            alt="Chanikya"
            className="animate-float-subtle mx-auto h-24 w-24 object-contain sm:h-28 sm:w-28"
          />
          <div className="space-y-1.5 text-center">
            <h1 className="font-heading text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
              {t("home_headline", "Your world of business.")}
            </h1>
            <p className="mx-auto max-w-2xl text-sm text-[var(--ink-muted)]">
              {t("home_sub", "Search, discover, connect and accomplish.")}
            </p>
          </div>
        </header>

        <div className="mx-auto flex w-full flex-col items-center space-y-3.5 text-center">
          <div className="mx-auto w-full max-w-2xl">
            <ModeBarAboveSearch
              key={mode}
              query={query}
              onQueryChange={setQuery}
              onSubmit={(text) => handleSearchSubmit(text, mode)}
              allowSuggestion={(item) => mode === "all" || item.kind === "correction" || item.kind === SUGGESTION_KIND[mode]}
              placeholder={t("search_placeholder", "Search anything or ask AI…")}
            />
          </div>
          <SearchModes mode={mode} onChange={setMode} />

          {/* Clean Primary Action Capsules */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (query.trim()) addRecentSearch(query.trim());
                handleSearchSubmit(query, mode);
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-2.5 text-xs font-bold text-[var(--accent-ink)] shadow-sm hover:opacity-95 hover:scale-[1.02] transition cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{mode === "ai" ? "Ask Buddhi" : "Search Chanikya"}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/add")}
              className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
              <span>Create a free listing</span>
            </button>
            <button
              type="button"
              onClick={() => setBuddhiOpen(true)}
              className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
            >
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-[var(--brand-gold)] animate-gold-pulse" />
              <span>Ask Buddhi AI</span>
            </button>
          </div>

          {/* Quick Category & Hub Pills */}
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-1.5">
            {QUICK_CATEGORIES.map((cat) => (
              <button
                key={cat.label}
                type="button"
                onClick={() => (cat.route ? navigate(cat.route) : handleSearchSubmit(cat.q!, "all"))}
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 px-3 py-1 text-xs text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] transition cursor-pointer"
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Small Liquid Glass Capsules — Click Any Capsule to Open Big */}
        <section aria-label="Chanikya Liquid Glass Quick Access" className="mx-auto flex w-full max-w-4xl flex-col items-center space-y-3.5 pt-2 text-center">
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--gold-ink)]">
              For Buyers &amp; Clients · Tap any Liquid Glass capsule to open
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {BUYER_PILLS.map((pill) => {
                const Icon = pill.icon;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setActiveSheet(pill.id)}
                    className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
                  >
                    <Icon className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
                    <span>{pill.label}</span>
                    <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--gold-ink)]">
                      {pill.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--gold-ink)]">
              For Businesses, Builders &amp; Pros · 0% Commissions
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {CREATOR_PILLS.map((pill) => {
                const Icon = pill.icon;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setActiveSheet(pill.id)}
                    className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
                  >
                    <Icon className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
                    <span>{pill.label}</span>
                    <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--gold-ink)]">
                      {pill.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Liquid Glass Tool Dock: Trust Grader + Launchpad + Studio/Language Explorer */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setActiveSheet("tool_grader")}
              className="liquid-glass-pill inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold text-[var(--ink-primary)] cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4 text-[var(--brand-gold)] animate-gold-pulse" />
              <span>Instant Trust &amp; Store Grader</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSheet("tool_launchpad")}
              className="liquid-glass-pill inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold text-[var(--ink-primary)] cursor-pointer"
            >
              <Rocket className="h-4 w-4 text-[var(--brand-gold)]" />
              <span>Indie Launchpad</span>
              {launches[0] && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--accent)] px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-[var(--accent-ink)]">
                  <ArrowUp className="h-2.5 w-2.5" /> {launches.length} Live
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveSheet("tool_capabilities")}
              className="liquid-glass-pill inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold text-[var(--ink-primary)] cursor-pointer"
            >
              <Globe2 className="h-4 w-4 text-[var(--brand-gold)]" />
              <span>6 Containers · 10 Languages · 5 Fonts</span>
            </button>
          </div>
        </section>
      </div>

      <LiquidGlassFeatureModal
        sheetId={activeSheet}
        onClose={() => setActiveSheet(null)}
        navigate={navigate}
        openXrayFor={openXrayFor}
        launches={launches}
        onUpvote={handleUpvote}
        onStartVideo={(targetName, roomSlug) => {
          api.createRtcRoom({
            title: `${targetName} · Live Pitch Call`,
            host_name: "Chanikya Visitor",
            profile_slug: roomSlug,
            call_mode: "video",
          }).then((room) => setActiveCall({ roomId: room.room_id, title: room.title })).catch(() => undefined);
        }}
        activeLanguage={i18n.language}
        onChangeLanguage={(code) => void i18n.changeLanguage(code)}
      />

      {activeCall && (
        <VideoCallModal
          roomId={activeCall.roomId}
          title={activeCall.title}
          displayName="Chanikya Visitor"
          onClose={() => setActiveCall(null)}
        />
      )}
    </div>
  );
}
