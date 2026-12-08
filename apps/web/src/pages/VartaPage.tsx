import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowUpRight,
  Calendar,
  Clock,
  Images,
  MapPin,
  Newspaper,
  Search,
  Sparkles,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";
import { VartaPublishModal } from "../components/sabha/VartaPublishModal";
import { VartaArticleReaderModal } from "../components/varta/VartaArticleReaderModal";
import type { BusinessPost, LinkedBusinessSummary } from "../types";

const ARTICLE_KIND_LABELS: Record<string, string> = {
  news: "Official News",
  event: "Event / Expo",
  press_release: "Press Release",
  product_launch: "Branch / Product Launch",
};

export function VartaPage() {
  const { t } = useTranslation();
  const { activeTab, country, navigate } = useAppState();
  const urlParams = new URLSearchParams(activeTab.route.split("?")[1] || "");
  const initialQ = urlParams.get("q") || "";
  const deepArticleSlug = urlParams.get("article") || "";

  const [articles, setArticles] = useState<BusinessPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(initialQ);
  const [kindFilter, setKindFilter] = useState("");
  const [myTab, setMyTab] = useState(false);
  const [ownedSites, setOwnedSites] = useState<LinkedBusinessSummary[]>([]);
  const [showPublish, setShowPublish] = useState(false);
  const [activeArticle, setActiveArticle] = useState<BusinessPost | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    api.listPublishingProfiles().then((res) => setOwnedSites(res.sites as LinkedBusinessSummary[])).catch(() => undefined);
  }, []);

  const loadArticles = useCallback(() => {
    setLoading(true);
    const ownedSlug = myTab && ownedSites[0] ? ownedSites[0].slug : undefined;
    api
      .vartaFeed({
        country: !myTab && country !== "ALL" ? country : undefined,
        q: query.trim() || undefined,
        include_expired: myTab,
        profile_slug: ownedSlug,
        limit: 40,
      })
      .then((res) => setArticles(res.articles || []))
      .catch(() => setArticles([]))
      .finally(() => setLoading(false));
  }, [country, query, myTab, ownedSites]);

  useEffect(() => {
    loadArticles();
  }, [loadArticles]);

  useEffect(() => {
    if (!deepArticleSlug) return;
    api
      .vartaArticle(deepArticleSlug)
      .then((res) => setActiveArticle(res.article))
      .catch(() => undefined);
  }, [deepArticleSlug]);

  const handleRenew = async (art: BusinessPost) => {
    try {
      const ord = await api.vartaCheckout({
        profile_slug: art.profile_slug,
        article_kind: (art.article_kind as "news" | "event" | "press_release" | "product_launch") || "news",
        payment_channel: "upi_qr",
      });
      const res = await api.vartaRenew(art.id, { profile_slug: art.profile_slug, varta_order_id: ord.order_id });
      setStatusMsg(res.detail);
      setActiveArticle(null);
      loadArticles();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Could not renew article.");
    }
  };

  const ownedSet = new Set(ownedSites.map((s) => s.slug));
  const visibleArticles = kindFilter
    ? articles.filter((a) => (a.article_kind || "news") === kindFilter)
    : articles;
  const leadStory = !myTab && !kindFilter && visibleArticles.length > 0 ? visibleArticles[0] : null;
  const gridStories = leadStory ? visibleArticles.slice(1) : visibleArticles;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      {/* Standalone Chanikya Vārtā Editorial Hero */}
      <header className="chanikya-hero-surface relative overflow-hidden rounded-3xl border border-[var(--border-gold)] p-6 sm:p-8 shadow-sm">
        <div className="grid gap-6 md:grid-cols-[1fr_250px] md:items-center">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-black/25 px-3 py-1 text-[11px] font-bold tracking-wide text-[var(--brand-gold)]">
              <Newspaper className="h-3.5 w-3.5" /> CHANIKYA VĀRTĀ · चाणक्य वार्ता PRESSROOM
            </div>
            <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
              {t("varta_panel_title", "Chanikya Vārtā (वार्ता) — Official News & Event Articles")}
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed opacity-90 sm:text-sm">
              {t(
                "varta_panel_desc",
                "Verified company announcements, branch launches & trade expos with Cover + 5 Photos and full SEO Meta Tags. Free to read; publish for 30 days at ₹199.",
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowPublish((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-bold text-[var(--accent-ink)] shadow-sm cursor-pointer hover:opacity-95"
              >
                <Newspaper className="h-4 w-4" />
                {t("varta_cta_publish", "Publish News / Event Article (₹199)")}
              </button>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/25 px-3.5 py-2 text-[11px] font-medium">
                <Clock className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> 30-Day Active Edition · 5 Photos + SEO Meta
              </span>
            </div>
          </div>

          <div className="hidden md:block overflow-hidden rounded-2xl border border-white/15 bg-black/20 p-2">
            <img
              src="/images/examples/community-news.svg"
              alt="Chanikya Vārtā News & Events"
              className="aspect-video w-full rounded-xl object-cover"
            />
          </div>
        </div>
      </header>

      {statusMsg && (
        <div role="status" className="rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] px-4 py-3 text-xs font-semibold text-[var(--ok)]">
          {statusMsg}
        </div>
      )}

      {showPublish && (
        <VartaPublishModal
          onCreateSite={() => navigate("/add")}
          onClose={() => setShowPublish(false)}
          onPublished={(msg) => {
            setStatusMsg(msg);
            setShowPublish(false);
            loadArticles();
          }}
        />
      )}

      {/* Search & Edition Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { id: "", label: "All Editions" },
            { id: "news", label: "Business News" },
            { id: "event", label: "Events & Expos" },
            { id: "press_release", label: "Press Releases" },
            { id: "product_launch", label: "New Openings" },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => {
                setMyTab(false);
                setKindFilter(pill.id);
              }}
              className={`rounded-full px-3.5 py-1.5 font-semibold cursor-pointer ${
                !myTab && kindFilter === pill.id
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
              }`}
            >
              {pill.label}
            </button>
          ))}
          {ownedSites.length > 0 && (
            <button
              type="button"
              onClick={() => setMyTab((v) => !v)}
              className={`rounded-full px-3.5 py-1.5 font-semibold cursor-pointer ${
                myTab
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "border border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]"
              }`}
            >
              My News Articles &amp; Renewals
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadArticles();
          }}
          className="flex items-center gap-2 text-xs"
        >
          <label className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-1.5">
            <Search className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search news, cities, launches…"
              className="w-44 bg-transparent focus:outline-none sm:w-56"
            />
          </label>
          <button
            type="submit"
            className="rounded-full border border-[var(--border-gold)] bg-[var(--bg-canvas)] px-3.5 py-1.5 font-semibold hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            {t("search_button", "Search")}
          </button>
        </form>
      </div>

      {/* Lead Story Spotlight */}
      {leadStory && (
        <article
          onClick={() => setActiveArticle(leadStory)}
          className="grid gap-5 overflow-hidden rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 sm:grid-cols-[1.15fr_1fr] items-center cursor-pointer hover:shadow-md transition"
        >
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-black/20" onClick={(e) => e.stopPropagation()}>
            {(() => {
              const vs = leadStory as typeof leadStory & { embed_url?: string | null; video_url?: string | null };
              const embed = vs.embed_url || (vs.video_url?.includes("youtube") ? vs.video_url : null);
              if (embed) {
                return (
                  <iframe
                    src={embed}
                    title={leadStory.title}
                    loading="lazy"
                    allowFullScreen
                    className="aspect-video w-full border-0"
                  />
                );
              }
              return (
                <img
                  src={leadStory.cover_image_url || leadStory.photo_url || "/images/examples/community-news.svg"}
                  alt={leadStory.title}
                  className="aspect-video w-full object-cover"
                />
              );
            })()}
          </div>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-bold text-[var(--gold-ink)]">
                <Sparkles className="h-3 w-3" /> Lead Dispatch · {ARTICLE_KIND_LABELS[leadStory.article_kind || "news"]}
              </span>
              {leadStory.days_left !== null && leadStory.days_left !== undefined && (
                <span className="rounded-full bg-[var(--ok-soft)] px-2.5 py-0.5 font-semibold text-[var(--ok)]">
                  {leadStory.days_left}d left
                </span>
              )}
            </div>
            <h2 className="font-heading text-2xl font-bold leading-snug text-[var(--ink-primary)]">
              {leadStory.title}
            </h2>
            {leadStory.subtitle && (
              <p className="text-xs font-medium text-[var(--ink-secondary)]">{leadStory.subtitle}</p>
            )}
            <p className="text-xs leading-relaxed text-[var(--ink-muted)] line-clamp-3">{leadStory.body}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <span className="font-semibold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
                {leadStory.trade_name} <VerificationBadge level={leadStory.verification_level || "self_listed"} />
              </span>
              <span className="font-bold text-[var(--brand-gold)] inline-flex items-center gap-1">
                Read Full Story {(leadStory.media_urls?.length || 0) > 1 ? `(${leadStory.media_urls?.length} Photos)` : ""} →
              </span>
            </div>
          </div>
        </article>
      )}

      {/* Articles Feed Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]" />
          ))}
        </div>
      ) : visibleArticles.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center space-y-3">
          <Newspaper className="mx-auto h-10 w-10 text-[var(--brand-gold)] opacity-75" />
          <h2 className="font-heading text-lg font-bold">No Chanikya Vārtā articles match yet</h2>
          <p className="mx-auto max-w-md text-xs text-[var(--ink-muted)]">
            Publish your organization&apos;s official news update, branch launch, or trade expo with Cover + 5 photos and SEO Meta Tags (active 30 days at ₹199).
          </p>
          <button
            type="button"
            onClick={() => setShowPublish(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
          >
            <Newspaper className="h-3.5 w-3.5" /> {t("varta_cta_publish", "Publish News / Event Article (₹199)")}
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {gridStories.map((art) => {
            const photoCount = (art.media_urls?.length || 0) + (art.cover_image_url ? 1 : 0);
            return (
              <article
                key={art.id}
                onClick={() => setActiveArticle(art)}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-sm transition hover:border-[var(--border-gold)] cursor-pointer"
              >
                <div>
                  {(() => {
                    const vs = art as typeof art & { source_platform?: string | null; embed_url?: string | null; video_url?: string | null };
                    const embed = vs.embed_url || (vs.video_url?.includes("youtube") ? vs.video_url : null);
                    if (embed) {
                      return (
                        <div className="aspect-video w-full bg-black border-b border-[var(--border-subtle)]" onClick={(e) => e.stopPropagation()}>
                          <iframe
                            src={embed}
                            title={art.title}
                            loading="lazy"
                            allowFullScreen
                            className="h-full w-full border-0"
                          />
                        </div>
                      );
                    }
                    return null;
                  })()}
                  {!(art as typeof art & { embed_url?: string | null }).embed_url && (art.cover_image_url || art.photo_url) && (
                    <div className="relative">
                      <img
                        src={art.cover_image_url || art.photo_url || ""}
                        alt={art.title}
                        loading="lazy"
                        className="aspect-video w-full object-cover border-b border-[var(--border-subtle)]"
                      />
                      {photoCount > 1 && (
                        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          <Images className="h-3 w-3 text-amber-300" /> {Math.min(6, photoCount)} photos
                        </span>
                      )}
                    </div>
                  )}
                  <div className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--gold-ink)]">
                        {ARTICLE_KIND_LABELS[art.article_kind || "news"] || "Official News"}
                      </span>
                      <span className="text-[var(--ink-muted)]">
                        {art.days_left !== null && art.days_left !== undefined
                          ? (art.expired ? "Expired" : `${art.days_left}d left`)
                          : `${art.city ? `${art.city}, ` : ""}${formatCountry(art.country)}`}
                      </span>
                    </div>

                    <h2 className="font-heading text-base font-bold leading-snug text-[var(--ink-primary)]">
                      {art.title}
                    </h2>
                    <p className="text-xs leading-relaxed text-[var(--ink-secondary)] line-clamp-3">
                      {art.subtitle || art.body}
                    </p>

                    {(art.event_date || art.event_venue) && (
                      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-[11px] text-[var(--ink-secondary)]">
                        {art.event_date && (
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Calendar className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> {art.event_date}
                          </span>
                        )}
                        {art.event_venue && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> {art.event_venue}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-4 py-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)] truncate">
                    <span className="truncate">{art.trade_name}</span>
                    <VerificationBadge level={art.verification_level || "self_listed"} />
                  </span>
                  {art.expired && ownedSet.has(art.profile_slug) ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleRenew(art);
                      }}
                      className="rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-bold text-[var(--accent-ink)] shrink-0 cursor-pointer"
                    >
                      Renew ₹199
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 shrink-0 font-semibold text-[var(--brand-gold)]">
                      Read Article <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeArticle && (
        <VartaArticleReaderModal
          article={activeArticle}
          onClose={() => setActiveArticle(null)}
          onNavigate={navigate}
          canRenew={ownedSet.has(activeArticle.profile_slug)}
          onRenew={handleRenew}
        />
      )}

      {/* Free Google News, RSS Syndication & Transparency Links */}
      <aside className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-3 text-[11px] text-[var(--ink-muted)]">
        <span className="font-semibold text-[var(--ink-secondary)]">Chanikya Vārtā Newsroom Feeds &amp; Press Policies:</span>
        <div className="flex flex-wrap items-center gap-3">
          <a href="/varta/rss.xml" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--brand-gold)] underline">RSS 2.0 Feed</a>
          <a href="/varta/news-sitemap.xml" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--brand-gold)] underline">Google News Sitemap</a>
          <a href="/varta/sitemap.xml" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--brand-gold)] underline">Archive Sitemap</a>
          <a href="/varta/about" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--brand-gold)] underline">About Vārtā</a>
          <a href="/varta/editorial-policy" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--brand-gold)] underline">Editorial Policy</a>
          <a href="/varta/contact" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--brand-gold)] underline">Press Contact</a>
        </div>
      </aside>
    </div>
  );
}
