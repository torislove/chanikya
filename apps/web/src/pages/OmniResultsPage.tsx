import { useEffect, useMemo, useRef, useState } from "react";
import { Briefcase, Building2, Megaphone, RefreshCw, Store, Users } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";
import { BrowseStatus } from "../components/BrowseStatus";
import {
  BusinessDiscoveryCard,
  ChanikyaZoneLoader,
  CommerceLaneBar,
  MissingBusinessCallout,
  PaginationBar,
  inferCommerceLane,
  type CommerceLane,
} from "../components/BusinessDiscoveryCard";
import { BusinessDrawer } from "../components/BusinessDrawer";
import { ModeBarAboveSearch } from "../components/ModeBarAboveSearch";
import {
  cacheKey,
  classifySearchIntent,
  readUserRamCache,
  writeUserRamCache,
} from "../utils/userRamSearchCache";
import { buildOnboardingUrl } from "../utils/onboardingPrefill";
import type { BusinessCard, OmniResponse } from "../types";

type ResultTab = "all" | "business" | "sites" | "feed" | "groups" | "jobs" | "showcase" | "products" | "news";

const RESULT_TABS: Array<{ id: ResultTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "business", label: "Businesses" },
  { id: "sites", label: "Websites & Stores" },
  { id: "showcase", label: "People" },
  { id: "products", label: "Products" },
  { id: "news", label: "Chanikya Vārtā (News)" },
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
  const routeLane = params.get("lane");
  const initialLane: CommerceLane =
    routeLane === "b2c" || routeLane === "b2b" || routeLane === "pro" ? routeLane : "all";
  const pageParam = Math.max(1, Number(params.get("page") || "1") || 1);
  const tab = RESULT_TABS.find(({ id }) => id === routeScope)?.id ?? "all";
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<OmniResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [liveCards, setLiveCards] = useState<BusinessCard[]>([]);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [lane, setLane] = useState<CommerceLane>(initialLane);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [page, setPage] = useState(pageParam);
  const [showingAll, setShowingAll] = useState(false);
  const directoryTopRef = useRef<HTMLElement | null>(null);
  const deepStreamRef = useRef<EventSource | null>(null);
  const PAGE_SIZE = 18;

  useEffect(() => {
    setQueryInput(qParam);
    setLane(routeLane === "b2c" || routeLane === "b2b" || routeLane === "pro" ? routeLane : "all");
    setPage(pageParam);
  }, [qParam, routeLane, pageParam]);

  useEffect(() => {
    setData(null);
    setError(null);
    setSelectedId(null);
    setDrawerId(null);
    setLiveCards([]);
    setLiveStatus(null);
    setShowAlternatives(false);
    if (!qParam.trim()) {
      setLoading(false);
      return;
    }

    const ramKey = cacheKey(qParam, country, exactParam);
    const cached = attempt === 0 ? readUserRamCache(ramKey) : null;
    if (cached) {
      setData(cached.omni);
      setLiveCards(cached.liveCards);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let liveSource: EventSource | null = null;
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
      if (controller.signal.aborted) return;
      setData(results);
      writeUserRamCache(ramKey, results, []);
      const effectiveStreamQ = (results.parsed.effective_query || qParam).trim();
      const intentInfo = classifySearchIntent(effectiveStreamQ, results.parsed.category_name, results.parsed.city);
      const hasExactHit =
        intentInfo.nameTokens.length > 0 &&
        results.businesses.cards.some((c) => intentInfo.nameTokens.every((w) => c.name.toLowerCase().includes(w)));
      const needsStream =
        effectiveStreamQ.length >= 3 &&
        ((intentInfo.isSpecificBusiness && !hasExactHit) ||
          (!intentInfo.isSpecificBusiness && results.businesses.cards.length < 120));

      if (needsStream) {
        const cc = results.parsed.country || (country !== "ALL" ? country : "");
        const streamUrl = `/stream?q=${encodeURIComponent(effectiveStreamQ)}${cc ? `&country=${encodeURIComponent(cc)}` : ""}`;
        setLiveStatus("Searching Chanikya…");
        liveSource = new EventSource(streamUrl);
        let collected: BusinessCard[] = [];
        liveSource.addEventListener("card", (ev) => {
          try {
            const payload = JSON.parse(ev.data) as BusinessCard & { event?: string };
            if (payload.event === "notice") return;
            collected = [...collected, payload];
            setLiveCards(collected);
            writeUserRamCache(ramKey, results, collected);
          } catch {
            // ignore malformed stream frame
          }
        });
        liveSource.addEventListener("done", () => {
          writeUserRamCache(ramKey, results, collected);
          setLiveStatus(null);
          liveSource?.close();
        });
        liveSource.onerror = () => {
          liveSource?.close();
          setLiveStatus(null);
        };
      }
    }).catch((err) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load search results.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => {
      controller.abort();
      liveSource?.close();
      deepStreamRef.current?.close();
    };
  }, [qParam, exactParam, country, latParam, lonParam, radiusParam, attempt]);

  const updateResultsRoute = (key: "scope" | "exact" | "lane" | "page", value: string) => {
    const nextParams = new URLSearchParams(params);
    if (!value || (key === "lane" && value === "all") || (key === "page" && value === "1")) {
      nextParams.delete(key);
    } else {
      nextParams.set(key, value);
    }
    navigate("/omni?" + nextParams.toString());
  };

  const triggerExpandedSweep = () => {
    const streamQ = (data?.parsed.effective_query || qParam).trim();
    if (streamQ.length < 2 || !data) return;
    deepStreamRef.current?.close();
    const cc = data.parsed.country || (country !== "ALL" ? country : "");
    const url = `/stream?q=${encodeURIComponent(streamQ)}${cc ? `&country=${encodeURIComponent(cc)}` : ""}&deep=1`;
    setLiveStatus("Searching Chanikya…");
    const source = new EventSource(url);
    deepStreamRef.current = source;
    const ramKey = cacheKey(qParam, country, exactParam);
    let collected = [...liveCards];

    source.addEventListener("card", (ev) => {
      try {
        const payload = JSON.parse(ev.data) as BusinessCard & { event?: string };
        if (payload.event === "notice") return;
        collected = [...collected, payload];
        setLiveCards(collected);
        writeUserRamCache(ramKey, data, collected);
      } catch {
        // ignore malformed frame
      }
    });
    source.addEventListener("done", () => {
      writeUserRamCache(ramKey, data, collected);
      setLiveStatus(null);
      source.close();
    });
    source.onerror = () => {
      source.close();
      setLiveStatus(null);
    };
  };

  const handleSearchSubmit = (nextQ: string) => {
    const trimmed = nextQ.trim();
    if (!trimmed) return;
    const locSuffix = userLocation ? `&lat=${userLocation.lat}&lon=${userLocation.lon}&radius_m=25000` : "";
    navigate(`/omni?q=${encodeURIComponent(trimmed)}&scope=${tab}${locSuffix}`);
  };

  const parsed = data?.parsed;
  const indexedCards = useMemo(() => data?.businesses.cards || [], [data]);
  const cards = useMemo(() => {
    const effective = data?.parsed.effective_query || qParam;
    const info = classifySearchIntent(effective, data?.parsed.category_name, data?.parsed.city);
    const qWords = info.nameTokens;
    const seen = new Set(indexedCards.map((c) => `${c.name.toLowerCase().trim()}::${(c.city || "").toLowerCase().trim()}`));
    const extra = liveCards.filter((c) => {
      const k = `${c.name.toLowerCase().trim()}::${(c.city || "").toLowerCase().trim()}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    const combined = [...indexedCards, ...extra];
    if (qWords.length === 0) return combined;
    const isExact = (name: string) => qWords.every((w) => name.toLowerCase().includes(w));
    return [...combined].sort((a, b) => Number(isExact(b.name)) - Number(isExact(a.name)));
  }, [indexedCards, liveCards, qParam]);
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
  const intentInfo = useMemo(
    () => classifySearchIntent(data?.parsed.effective_query || qParam, data?.parsed.category_name, data?.parsed.city),
    [qParam, data?.parsed.effective_query, data?.parsed.category_name, data?.parsed.city],
  );
  const exactMatches = useMemo(
    () =>
      intentInfo.isSpecificBusiness && intentInfo.nameTokens.length > 0
        ? cards.filter((c) => intentInfo.nameTokens.every((w) => c.name.toLowerCase().includes(w)))
        : [],
    [cards, intentInfo],
  );
  const baseBusinessCards =
    intentInfo.isSpecificBusiness && exactMatches.length > 0 && !showAlternatives ? exactMatches : cards;

  const laneCounts = useMemo(() => {
    const c = { all: baseBusinessCards.length, b2c: 0, b2b: 0, pro: 0 };
    for (const card of baseBusinessCards) {
      c[inferCommerceLane(card)] += 1;
    }
    return c;
  }, [baseBusinessCards]);

  const visibleBusinessCards = useMemo(() => {
    return baseBusinessCards.filter((card) => {
      if (lane !== "all" && inferCommerceLane(card) !== lane) return false;
      if (verifiedOnly && !card.primary_contact && !card.website) return false;
      return true;
    });
  }, [baseBusinessCards, lane, verifiedOnly]);

  const totalPages = Math.max(1, Math.ceil(visibleBusinessCards.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedBusinessCards = useMemo(() => {
    if (showingAll) return visibleBusinessCards;
    const start = (safePage - 1) * PAGE_SIZE;
    return visibleBusinessCards.slice(start, start + PAGE_SIZE);
  }, [visibleBusinessCards, safePage, showingAll]);

  const handlePageChange = (nextPage: number) => {
    setShowingAll(false);
    setPage(nextPage);
    updateResultsRoute("page", String(nextPage));
    directoryTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleLaneChange = (nextLane: CommerceLane) => {
    setLane(nextLane);
    setPage(1);
    setShowingAll(false);
    updateResultsRoute("lane", nextLane);
  };

  const navigateToAdd = (name: string, targetCity?: string, archetype: "business" | "freelancer_pro" = "business") => {
    navigate(
      buildOnboardingUrl({
        name,
        city: targetCity || parsed?.city,
        country: parsed?.country || (country !== "ALL" ? country : undefined),
        category: parsed?.category_name,
        query: parsed?.effective_query || qParam,
        archetype,
      }),
    );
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
          Saved Filters →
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
          <img
            src="/brand/chanikya-loader.svg"
            alt="Searching"
            className="mx-auto mb-2 h-10 w-10 animate-spin"
            style={{ animationDuration: "2.4s" }}
          />
          Searching Chanikya…
        </div>
      )}

      {error && <BrowseStatus message={error} retry={() => setAttempt((value) => value + 1)} />}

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

      <ChanikyaZoneLoader status={liveStatus} />

      {!loading && data && resultCounts[tab] === 0 && !liveStatus && (
        <div className="space-y-4">
          <BrowseStatus message={tab === "all" ? "No indexed businesses matched directly yet." : "No matches in this category."} />
          {(tab === "all" || tab === "business") && (
            <MissingBusinessCallout
              query={qParam}
              city={parsed?.city}
              specificBusiness={intentInfo.isSpecificBusiness}
              onAddBusiness={navigateToAdd}
            />
          )}
        </div>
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

      {/* Verified Businesses Full Card Grid */}
      {(tab === "all" || tab === "business") && (visibleBusinessCards.length > 0 || baseBusinessCards.length > 0) && (
        <section ref={directoryTopRef} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-heading font-bold">
              <Building2 className="h-4 w-4 text-[var(--brand-gold)]" />{" "}
              {intentInfo.isSpecificBusiness && exactMatches.length > 0 && !showAlternatives
                ? `Exact Business Match (${visibleBusinessCards.length})`
                : `Verified Businesses & Professionals (${visibleBusinessCards.length})`}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {!intentInfo.isSpecificBusiness && !liveStatus && data && (
                <button
                  type="button"
                  onClick={triggerExpandedSweep}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--gold-ink)] hover:opacity-90 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" /> Load More Clinics &amp; Shops
                </button>
              )}
              {intentInfo.isSpecificBusiness && exactMatches.length > 0 && cards.length > exactMatches.length && (
                <button
                  type="button"
                  onClick={() => setShowAlternatives((v) => !v)}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1 text-[11px] font-medium text-[var(--brand-gold)] hover:border-[var(--border-gold)] cursor-pointer"
                >
                  {showAlternatives
                    ? "Show exact match only"
                    : `See nearby businesses in ${parsed?.city || "this area"} (${cards.length - exactMatches.length}) ↓`}
                </button>
              )}
            </div>
          </div>

          {!intentInfo.isSpecificBusiness && baseBusinessCards.length > 1 && (
            <CommerceLaneBar
              lane={lane}
              onLaneChange={handleLaneChange}
              counts={laneCounts}
              verifiedOnly={verifiedOnly}
              onToggleVerifiedOnly={() => {
                setVerifiedOnly((v) => !v);
                setPage(1);
              }}
            />
          )}

          {visibleBusinessCards.length > PAGE_SIZE && (
            <PaginationBar
              page={safePage}
              totalItems={visibleBusinessCards.length}
              pageSize={PAGE_SIZE}
              showingAll={showingAll}
              onPageChange={handlePageChange}
              onToggleShowAll={() => {
                setShowingAll((v) => !v);
                setPage(1);
              }}
            />
          )}

          {pagedBusinessCards.length === 0 ? (
            <BrowseStatus
              message="No listings matched that B2C/B2B lane or direct-contact filter."
              retry={() => {
                setLane("all");
                setVerifiedOnly(false);
              }}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pagedBusinessCards.map((card) => (
                <BusinessDiscoveryCard
                  key={card.id}
                  card={card}
                  selected={selectedId === card.id}
                  saved={vault.businesses.some((b) => b.id === card.id)}
                  onSelect={() => setSelectedId(card.id)}
                  onOpenDetails={() => setDrawerId(card.id)}
                  onToggleSave={() => toggleSaveBusiness(card)}
                  onOpenXray={openXrayFor}
                  onClaimBusiness={(c) =>
                    navigate(
                      buildOnboardingUrl({
                        card: c,
                        query: parsed?.effective_query || qParam,
                        category: parsed?.category_name,
                        city: c.city || parsed?.city,
                      }),
                    )
                  }
                />
              ))}
            </div>
          )}

          {visibleBusinessCards.length > PAGE_SIZE && (
            <PaginationBar
              page={safePage}
              totalItems={visibleBusinessCards.length}
              pageSize={PAGE_SIZE}
              showingAll={showingAll}
              onPageChange={handlePageChange}
              onToggleShowAll={() => {
                setShowingAll((v) => !v);
                setPage(1);
              }}
            />
          )}

          <MissingBusinessCallout
            query={qParam}
            city={parsed?.city}
            specificBusiness={intentInfo.isSpecificBusiness}
            onAddBusiness={navigateToAdd}
          />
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
