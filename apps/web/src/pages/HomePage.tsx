import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowUp,
  Compass,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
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
  news: "/varta",
};

const SUGGESTION_KIND: Partial<Record<WebSearchMode, SuggestItem["kind"]>> = {
  b2c: "business",
  b2b: "business",
  sites: "site",
  business: "business",
  showcase: "showcase",
  products: "product",
};

const LIQUID_DOCK_BUTTONS: Array<{
  id: GlassSheetId;
  key: string;
  tagKey: string;
  fallbackLabel: string;
  fallbackTag: string;
  icon: typeof Compass;
}> = [
  { id: "dock_discover", key: "dock_discover", tagKey: "dock_discover_tag", fallbackLabel: "Find & Save", fallbackTag: "Works Offline", icon: Compass },
  { id: "dock_stores", key: "dock_stores", tagKey: "dock_stores_tag", fallbackLabel: "Free Websites", fallbackTag: "Ready in 60s", icon: Store },
  { id: "dock_sabha", key: "dock_sabha", tagKey: "dock_sabha_tag", fallbackLabel: "Free Offers Feed", fallbackTag: "Up to 3 Photos", icon: Users },
  { id: "dock_launchpad", key: "dock_launchpad", tagKey: "dock_launchpad_tag", fallbackLabel: "Pitch & Showcase", fallbackTag: "With Photos", icon: Rocket },
  { id: "dock_trust", key: "dock_trust", tagKey: "dock_trust_tag", fallbackLabel: "Verify Any Site", fallbackTag: "Trust Check", icon: ShieldCheck },
];

export function HomePage() {
  const { t, i18n } = useTranslation();
  const {
    navigate,
    openXrayFor,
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
    const locSuffix = userLocation ? `&lat=${userLocation.lat}&lon=${userLocation.lon}&radius_m=25000` : "";
    if (!q) {
      if (scope === "news") {
        navigate("/varta");
        return;
      }
      if (scope === "b2c" || scope === "b2b") {
        navigate(`/search?mode=${scope}${userLocation ? `&lat=${userLocation.lat}&lon=${userLocation.lon}&radius_m=25000` : ""}`);
        return;
      }
      const destination = BROWSE_ROUTES[scope];
      if (destination) {
        navigate(destination);
        return;
      }
      navigate(`/search${userLocation ? `?lat=${userLocation.lat}&lon=${userLocation.lon}&radius_m=25000` : ""}`);
      return;
    }
    if (scope === "news") {
      navigate(`/varta?q=${encodeURIComponent(q)}`);
      return;
    }
    if (scope === "b2c" || scope === "b2b") {
      navigate(`/omni?q=${encodeURIComponent(q)}&scope=business&lane=${scope}${locSuffix}`);
      return;
    }
    navigate(`/omni?q=${encodeURIComponent(q)}&scope=${scope}${locSuffix}`);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-180px)] max-w-5xl flex-col items-center justify-center px-4 py-8 text-center">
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
              placeholder={t("search_placeholder", "Search businesses, products, reels, categories, cities…")}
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
              <span>{t("search_button", "Search")}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/add")}
              className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
              <span>{t("cta_create_site", "Create Free Website")}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] text-[var(--ink-secondary)]">
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1">{t("guide_home_1", "1. Search any clinic, shop, or supplier")}</span>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1">{t("guide_home_2", "2. Call or WhatsApp directly — 0% fee")}</span>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1">{t("guide_home_3", "3. Create your free website in 60 seconds")}</span>
          </div>
        </div>

        {/* Simplified 5-Button Liquid Glass Quick Dock — Beginner Friendly */}
        <section aria-label="Chanikya Workspace Dock" className="mx-auto flex w-full max-w-4xl flex-col items-center space-y-2.5 pt-3 text-center">
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--gold-ink)]">
            {t("benefits_zero_fee", "0% Commissions · Direct Call & WhatsApp · Free Websites & Photo Offers")}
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
                  <span>{t(btn.key, btn.fallbackLabel)}</span>
                  {btn.id === "dock_launchpad" && launches.length > 0 ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--accent)] px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-[var(--accent-ink)]">
                      <ArrowUp className="h-2.5 w-2.5" /> {launches.length} Live
                    </span>
                  ) : (
                    <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--gold-ink)]">
                      {t(btn.tagKey, btn.fallbackTag)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs text-[var(--ink-muted)]">
            <button type="button" onClick={() => navigate("/categories")} className="hover:text-[var(--brand-gold)] underline cursor-pointer">
              34 Umbrellas · 434+ Categories
            </button>
            <span>·</span>
            <button type="button" onClick={() => navigate("/downloads")} className="hover:text-[var(--brand-gold)] underline cursor-pointer">
              Downloads &amp; App
            </button>
            <span>·</span>
            <button type="button" onClick={() => navigate("/login")} className="hover:text-[var(--brand-gold)] underline cursor-pointer">
              Sign In (Google / OTP)
            </button>
            <span>·</span>
            <button type="button" onClick={() => navigate("/contact")} className="hover:text-[var(--brand-gold)] underline cursor-pointer">
              Contact Desk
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
