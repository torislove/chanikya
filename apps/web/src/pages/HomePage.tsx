import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowUp,
  Compass,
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

const LIQUID_DOCK_BUTTONS: Array<{
  id: GlassSheetId;
  label: string;
  tag?: string;
  icon: typeof Compass;
}> = [
  { id: "dock_discover", label: "Discover & Save", tag: "In-Browser", icon: Compass },
  { id: "dock_stores", label: "Websites & Quotes", tag: "60s Build", icon: Store },
  { id: "dock_sabha", label: "Sabha & Peer Pods", tag: "5-15 Pods", icon: Users },
  { id: "dock_launchpad", label: "Launchpad & Bounties", icon: Rocket },
  { id: "dock_trust", label: "Trust Grader & Embed", tag: "X-Ray", icon: ShieldCheck },
];

export function HomePage() {
  const { t, i18n } = useTranslation();
  const {
    navigate,
    openXrayFor,
    setBuddhiOpen,
    askBuddhi,
    addRecentSearch,
    addBookmark,
    userLocation,
  } = useAppState();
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

        <div className="mx-auto flex w-full flex-col items-center space-y-4 text-center">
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

          {/* Clean Primary Action Row */}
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
        </div>

        {/* Simplified 5-Button Liquid Glass Quick Dock — Each Opens Big */}
        <section aria-label="Chanikya Workspace Dock" className="mx-auto flex w-full max-w-4xl flex-col items-center space-y-2.5 pt-3 text-center">
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--gold-ink)]">
            Zero Commissions · Tap any Liquid Glass workspace to open
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {LIQUID_DOCK_BUTTONS.map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setActiveSheet(btn.id)}
                  className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
                >
                  <Icon className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
                  <span>{btn.label}</span>
                  {btn.id === "dock_launchpad" && launches.length > 0 ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--accent)] px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-[var(--accent-ink)]">
                      <ArrowUp className="h-2.5 w-2.5" /> {launches.length} Live
                    </span>
                  ) : btn.tag ? (
                    <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--gold-ink)]">
                      {btn.tag}
                    </span>
                  ) : null}
                </button>
              );
            })}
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
        onSaveBookmark={(title, route) => addBookmark(title, route, "Indie Makers")}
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
