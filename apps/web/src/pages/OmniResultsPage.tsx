import { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Briefcase,
  Building2,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  Sparkles,
  Store,
  Users,
  Volume2,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import {
  TrustBadge,
  VerificationBadge,
  contactHref,
  formatCountry,
  formatDistance,
  formatFreshness,
} from "../components/Badges";
import { BrowseStatus } from "../components/BrowseStatus";
import { BusinessDrawer } from "../components/BusinessDrawer";
import { MapPanel } from "../components/MapPanel";
import { ModeBarAboveSearch } from "../components/ModeBarAboveSearch";
import type { BuddhiResponse, OmniResponse } from "../types";

type ResultTab = "all" | "business" | "sites" | "feed" | "groups" | "jobs" | "showcase" | "products" | "news";

const RESULT_TABS: Array<{ id: ResultTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "business", label: "Businesses & Map" },
  { id: "sites", label: "Websites & Stores" },
  { id: "showcase", label: "People" },
  { id: "products", label: "Products" },
  { id: "news", label: "Company news" },
  { id: "feed", label: "Chanikya Sabha" },
  { id: "groups", label: "Groups" },
  { id: "jobs", label: "Jobs" },
];

export function OmniResultsPage() {
  const { activeTab, country, navigate, openXrayFor, vault, toggleSaveBusiness, userLocation } = useAppState();
  const params = useMemo(() => new URLSearchParams(activeTab.route.split("?")[1] || ""), [activeTab.route]);

  const qParam = params.get("q") || "";
  const exactParam = params.get("exact") === "1";
  const latParam = params.get("lat") ? Number(params.get("lat")) : userLocation?.lat;
  const lonParam = params.get("lon") ? Number(params.get("lon")) : userLocation?.lon;
  const radiusParam = params.get("radius_m") ? Number(params.get("radius_m")) : (latParam != null ? 25000 : undefined);

  const [queryInput, setQueryInput] = useState(qParam);
  const routeScope = params.get("scope");
  const tab = RESULT_TABS.find(({ id }) => id === routeScope)?.id ?? "all";
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<OmniResponse | null>(null);
  const [aiBrief, setAiBrief] = useState<BuddhiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setQueryInput(qParam);
  }, [qParam]);

  useEffect(() => {
    setData(null);
    setAiBrief(null);
    setError(null);
    setSelectedId(null);
    setDrawerId(null);
    setSpeaking(false);
    window.speechSynthesis?.cancel();
    if (!qParam.trim()) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const searchParams = {
      q: qParam.trim(),
      country: country !== "ALL" ? country : undefined,
      scope: "auto",
      exact: exactParam,
      lat: latParam,
      lon: lonParam,
      radius_m: radiusParam,
    };

    api.omni(searchParams, controller.signal).then((results) => {
      if (!controller.signal.aborted) setData(results);
    }).catch((err) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load search results.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    api.buddhiAsk({ ...searchParams, active_mode: "all" }, controller.signal).then((brief) => {
      if (!controller.signal.aborted) setAiBrief(brief);
    }).catch(() => {
      // The search results can render independently of the optional AI summary.
    });

    return () => {
      controller.abort();
      window.speechSynthesis?.cancel();
    };
  }, [qParam, exactParam, country, latParam, lonParam, radiusParam, attempt]);

  const updateResultsRoute = (key: "scope" | "exact", value: string) => {
    const nextParams = new URLSearchParams(params);
    nextParams.set(key, value);
    navigate("/omni?" + nextParams.toString());
  };

  const speakSummary = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleSearchSubmit = (nextQ: string) => {
    const trimmed = nextQ.trim();
    if (!trimmed) return;
    const locSuffix = userLocation ? `&lat=${userLocation.lat}&lon=${userLocation.lon}&radius_m=25000` : "";
    navigate(`/omni?q=${encodeURIComponent(trimmed)}&scope=${tab}${locSuffix}`);
  };

  const parsed = data?.parsed;
  const cards = data?.businesses.cards || [];
  const sites = data?.sites || [];
  const storeItems = data?.store_items || [];
  const posts = data?.posts || [];
  const people = data?.showcase || [];
  const news = posts.filter((post) => post.post_type === "company_news");
  const visiblePosts = tab === "news" ? news : posts;
  const visibleSites = tab === "products" ? [] : sites;
  const groups = data?.groups || [];
  const jobs = data?.jobs.items || [];
  const resultCounts = {
    all: cards.length + sites.length + storeItems.length + posts.length + groups.length + jobs.length + people.length + Number(Boolean(data?.xray)),
    business: cards.length,
    sites: sites.length + storeItems.length + Number(Boolean(data?.xray)),
    showcase: people.length,
    products: storeItems.length,
    news: news.length,
    feed: posts.length,
    groups: groups.length,
    jobs: jobs.length,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 space-y-5">
      <ModeBarAboveSearch query={queryInput} onQueryChange={setQueryInput} onSubmit={handleSearchSubmit} />

      {/* Google-Style Horizontal Result Tabs */}
      <div className="flex items-center gap-5 border-b border-[var(--border-subtle)] overflow-x-auto">
        {RESULT_TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => updateResultsRoute("scope", t.id)}
              className={`relative pb-2.5 text-xs whitespace-nowrap transition cursor-pointer ${
                active ? "font-semibold text-[var(--ink-primary)]" : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {t.label}
              {active && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--brand-gold)]" />}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => navigate(`/search?q=${encodeURIComponent(parsed?.effective_query || qParam)}`)}
          className="ml-auto pb-2.5 text-xs font-medium text-[var(--brand-gold)] whitespace-nowrap hover:underline cursor-pointer"
        >
          Advanced Filters &amp; CSV Export →
        </button>
      </div>

      {/* Google-Style Auto Typo Correction Banner */}
      {!loading && parsed?.was_corrected && parsed.corrected_query && (
        <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2.5 text-sm">
          <span>Showing results for </span>
          <strong className="font-semibold text-[var(--ink-primary)]">{parsed.corrected_query}</strong>
          <span className="mx-2 text-[var(--ink-muted)]">·</span>
          <button
            type="button"
            onClick={() => updateResultsRoute("exact", "1")}
            className="text-xs font-medium text-[var(--ink-secondary)] underline hover:text-[var(--ink-primary)] cursor-pointer"
          >
            Search instead for “{parsed.raw}”
          </button>
        </div>
      )}

      {loading && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--ink-muted)]">
          <img src="/brand/chanikya-loader.svg" alt="Searching" className="mx-auto mb-2 h-10 w-10" />
          Searching businesses, websites, storefronts, social posts, groups, and jobs…
        </div>
      )}

      {error && <BrowseStatus message={error} retry={() => setAttempt((value) => value + 1)} />}

      {/* Business AI Quick Summary (All tab) */}
      {!loading && tab === "all" && aiBrief && (
        <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--brand-gold)]" />
              <span className="font-heading text-xs font-bold text-[var(--ink-primary)]">Business AI Summary</span>
              {(parsed?.suburb || parsed?.city) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)]">
                  <MapPin className="h-3 w-3 text-[var(--brand-gold)]" />
                  {[parsed.suburb, parsed.city, formatCountry(parsed.country)].filter(Boolean).join(", ")}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => speakSummary(aiBrief.speech_text)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-medium cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" /> {speaking ? "Stop" : "Read Aloud"}
            </button>
          </div>
          <p className="text-sm leading-relaxed text-[var(--ink-primary)]">{aiBrief.summary}</p>
          {aiBrief.visual_cards && aiBrief.visual_cards.length > 0 && (
            <div className="flex flex-wrap gap-2" aria-label="Related listings">
              {aiBrief.visual_cards.slice(0, 4).map((source) => (
                <button key={source.route + source.title} type="button" onClick={() => navigate(source.route)}
                  className="rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)]">
                  {source.title}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Website Verification Match */}
      {!loading && (tab === "all" || tab === "sites") && data?.xray && (
        <section className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-panel)] p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[var(--ok)]">Website Check · {data.xray.host}</div>
            <div className="text-sm font-semibold">{data.xray.business?.name || data.xray.showcase?.display_name || "Not listed yet"}</div>
          </div>
          <button type="button" onClick={() => openXrayFor(data.xray!.host)} className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
            Inspect Website
          </button>
        </section>
      )}

      {!loading && data && resultCounts[tab] === 0 && (
        <BrowseStatus message={tab === "all" ? "No results found. Try a different search." : "No matches in this category."} />
      )}

      {!loading && (tab === "all" || tab === "showcase") && people.length > 0 && (
        <section aria-label="People" className="space-y-3">
          <h2 className="font-heading text-sm font-semibold">People and professional profiles</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {people.map((person) => (
              <button key={person.handle} type="button" onClick={() => navigate("/u/" + encodeURIComponent(person.handle))}
                className="space-y-1 rounded-[var(--panel-radius)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:border-[var(--border-gold)]">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-semibold">{person.display_name}</span>
                  <VerificationBadge level={person.verification_level} />
                </div>
                <p className="text-sm text-[var(--ink-secondary)]">{person.headline || "@" + person.handle}</p>
                <p className="text-xs text-[var(--ink-muted)]">{[person.city, formatCountry(person.country)].filter(Boolean).join(", ")}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Hosted Business Websites & Store Products */}
      {!loading && (tab === "all" || tab === "sites" || tab === "products") && (visibleSites.length > 0 || storeItems.length > 0) && (
        <section className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-heading font-bold">
              <Store className="h-4 w-4 text-[var(--brand-gold)]" /> {tab === "products" ? "Products" : "Hosted websites and storefronts"} ({visibleSites.length + storeItems.length})
            </span>
            <button type="button" onClick={() => navigate("/sites")} className="text-[var(--brand-gold)] hover:underline cursor-pointer">
              All Websites &amp; Stores →
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleSites.map((s) => (
              <button
                key={s.slug}
                type="button"
                onClick={() => navigate(`/b/${s.slug}`)}
                className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-4 text-left hover:bg-[var(--accent-soft)] transition cursor-pointer space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-heading text-sm font-bold">{s.trade_name}</div>
                  <VerificationBadge level={s.verification_level} />
                </div>
                <div className="text-[11px] text-[var(--brand-gold)] capitalize">{s.business_type.replaceAll("_", " ")} · {s.category}</div>
                {s.tagline && <p className="text-xs text-[var(--ink-secondary)] line-clamp-2">{s.tagline}</p>}
                <div className="text-[11px] text-[var(--ink-muted)]">{s.city}, {formatCountry(s.country)} · {s.item_count || 0} store items</div>
              </button>
            ))}
            {storeItems.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => it.profile_slug && navigate(`/b/${it.profile_slug}`)}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:border-[var(--border-gold)] transition cursor-pointer space-y-1"
              >
                <div className="text-xs font-bold text-[var(--brand-gold)]">Store Item · {it.trade_name}</div>
                <div className="text-sm font-semibold">{it.title}</div>
                <div className="font-mono-tabular text-xs font-semibold">
                  {it.price_amount != null ? `${it.currency} ${it.price_amount.toLocaleString()} / ${it.unit}` : "Request Quote"}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Businesses & Map */}
      {!loading && (tab === "all" || tab === "business") && cards.length > 0 && (
        <section className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-heading font-bold">
                <Building2 className="h-4 w-4 text-[var(--brand-gold)]" /> Verified Directory Businesses ({data?.businesses.total})
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {cards.map((card) => {
                const fresh = formatFreshness(card.freshness_days);
                const saved = vault.businesses.some((b) => b.id === card.id);
                const phoneHref = contactHref(card.primary_contact_type, card.primary_contact);
                const waHref =
                  card.primary_contact && (card.primary_contact_type === "phone" || card.primary_contact_type === "whatsapp")
                    ? `https://wa.me/${card.primary_contact.replace(/[^0-9]/g, "")}`
                    : null;
                return (
                  <article
                    key={card.id}
                    onMouseEnter={() => setSelectedId(card.id)}
                    className="flex flex-col justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 hover:border-[var(--border-gold)] transition"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <button type="button" onClick={() => setDrawerId(card.id)} className="text-left text-sm font-semibold hover:underline cursor-pointer">
                          {card.name}
                        </button>
                        <VerificationBadge level={card.verification_level} />
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {[card.suburb, card.city, formatCountry(card.country)].filter(Boolean).join(", ")}
                        {card.distance_m != null && <span className="font-mono-tabular"> · {formatDistance(card.distance_m)}</span>}
                      </div>
                      {card.primary_contact && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-tabular text-xs font-medium">{card.primary_contact}</span>
                          <TrustBadge trust={card.primary_contact_trust} />
                        </div>
                      )}
                      <div className={`text-[11px] ${fresh.stale ? "text-[var(--warn)]" : "text-[var(--ok)]"}`}>{fresh.text}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2 text-[11px]">
                      {phoneHref && (
                        <a href={phoneHref} className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-medium">
                          <Phone className="h-3 w-3 text-[var(--ok)]" /> Call
                        </a>
                      )}
                      {waHref && (
                        <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-medium">
                          <MessageCircle className="h-3 w-3 text-[var(--ok)]" /> WhatsApp
                        </a>
                      )}
                      <button type="button" onClick={() => toggleSaveBusiness(card)} className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 cursor-pointer">
                        <Bookmark className="h-3 w-3" /> {saved ? "Saved" : "Save"}
                      </button>
                      <button type="button" onClick={() => setDrawerId(card.id)} className="ml-auto font-medium text-[var(--brand-gold)] hover:underline cursor-pointer">
                        Details →
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          <div className="lg:sticky lg:top-4 lg:h-[420px]">
            <MapPanel cards={cards} selectedId={selectedId} onSelect={(id) => { setSelectedId(id); setDrawerId(id); }} />
          </div>
        </section>
      )}

      {/* Business Social Feed, Groups & Jobs */}
      {!loading && (
        <div className="grid gap-4 md:grid-cols-3">
          {(tab === "all" || tab === "feed" || tab === "news") && visiblePosts.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 font-heading text-xs font-bold">
                <Megaphone className="h-4 w-4 text-[var(--brand-gold)]" /> {tab === "news" ? "Company news" : "Social feed"} ({visiblePosts.length})
              </div>
              {visiblePosts.map((p) => (
                <button key={p.id} type="button" onClick={() => navigate(`/b/${p.profile_slug}`)} className="block w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-left hover:border-[var(--border-gold)] cursor-pointer">
                  <div className="text-[10px] font-bold uppercase text-[var(--brand-gold)]">{p.post_type.replaceAll("_", " ")} · {p.trade_name}</div>
                  <div className="text-xs font-semibold">{p.title}</div>
                </button>
              ))}
            </section>
          )}

          {(tab === "all" || tab === "groups") && groups.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 font-heading text-xs font-bold">
                <Users className="h-4 w-4 text-[var(--brand-gold)]" /> Community Groups ({groups.length})
              </div>
              {groups.map((g) => (
                <button key={g.slug} type="button" onClick={() => navigate(`/groups/${g.slug}`)} className="block w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-left hover:border-[var(--border-gold)] cursor-pointer">
                  <div className="text-xs font-semibold">{g.name}</div>
                  <div className="text-[11px] text-[var(--ink-muted)]">{g.city} · {g.member_count || 0} members</div>
                </button>
              ))}
            </section>
          )}

          {(tab === "all" || tab === "jobs") && jobs.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 font-heading text-xs font-bold">
                <Briefcase className="h-4 w-4 text-[var(--brand-gold)]" /> Fee-Free Jobs ({data?.jobs.total})
              </div>
              {jobs.map((j) => (
                <button key={j.id} type="button" onClick={() => navigate("/jobs")} className="block w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-left hover:border-[var(--border-gold)] cursor-pointer">
                  <div className="text-xs font-semibold">{j.title}</div>
                  <div className="text-[11px] text-[var(--ink-muted)]">{j.employer_name} · {j.is_remote ? "Remote" : j.city || j.country}</div>
                </button>
              ))}
            </section>
          )}
        </div>
      )}

      {/* Customer Acquisition Banner */}
      {!loading && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] px-5 py-3.5 text-xs">
          <div>
            <span className="font-semibold text-[var(--ink-primary)]">Own a business or practise as a professional?</span>{" "}
            <span className="text-[var(--ink-muted)]">Launch your free website &amp; online store, post on the Business Feed, and get direct leads.</span>
          </div>
          <button
            type="button"
            onClick={() => navigate("/add")}
            className="rounded-full bg-[var(--accent)] px-4 py-1.5 font-semibold text-[var(--accent-ink)] cursor-pointer shrink-0"
          >
            Create Free Website →
          </button>
        </section>
      )}

      <BusinessDrawer businessId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}
