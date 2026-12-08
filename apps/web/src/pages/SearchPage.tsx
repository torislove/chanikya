import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, RefreshCw, Search } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import {
  BusinessDiscoveryCard,
  ChanikyaZoneLoader,
  MissingBusinessCallout,
  PaginationBar,
} from "../components/BusinessDiscoveryCard";
import { BusinessDrawer } from "../components/BusinessDrawer";
import { buildOnboardingUrl } from "../utils/onboardingPrefill";
import type { BusinessCard, CategoryItem, PillarItem, SearchMode } from "../types";

export function SearchPage() {
  const { activeTab, country, openXrayFor, vault, toggleSaveBusiness, saveManyBusinesses, navigate, userLocation, locateMe, clearLocation } = useAppState();
  const params = useMemo(() => new URLSearchParams(activeTab.route.split("?")[1] || ""), [activeTab.route]);

  const [q, setQ] = useState(params.get("q") || "");
  const [exact, setExact] = useState(params.get("exact") === "1");
  const [correctedQuery, setCorrectedQuery] = useState<string | null>(null);
  const [filterCountry, setFilterCountry] = useState(params.get("country") || (country !== "ALL" ? country : ""));
  const [city, setCity] = useState(params.get("city") || "");
  const [pillar, setPillar] = useState(params.get("pillar") || "");
  const [category, setCategory] = useState(params.get("category") || "");
  const [kind, setKind] = useState(params.get("kind") || "");
  const [mode, setMode] = useState<SearchMode>((params.get("mode") as SearchMode) || "auto");
  const [page, setPage] = useState(Math.max(1, Number(params.get("page") || "1") || 1));
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const topRef = useRef<HTMLDivElement | null>(null);
  const PAGE_SIZE = 24;

  const [pillars, setPillars] = useState<PillarItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [cards, setCards] = useState<BusinessCard[]>([]);
  const [total, setTotal] = useState(0);
  const [engine, setEngine] = useState("postgres");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);

  const [liveCards, setLiveCards] = useState<BusinessCard[]>([]);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);

  useEffect(() => {
    api
      .categories({ pillar: pillar || undefined, country: filterCountry || undefined })
      .then((res) => {
        setPillars(res.pillars);
        setCategories(res.categories);
      })
      .catch(() => undefined);
  }, [pillar, filterCountry]);

  useEffect(() => {
    setQ(params.get("q") || "");
    if (params.get("pillar")) setPillar(params.get("pillar") || "");
    if (params.get("country") !== null) setFilterCountry(params.get("country") || "");
    if (params.get("mode")) setMode(params.get("mode") as SearchMode);
  }, [params]);

  useEffect(() => {
    setPage(1);
  }, [q, filterCountry, city, category, kind, exact]);

  const runSearch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.search({
        q: q.trim() || undefined,
        country: filterCountry.trim().toUpperCase() || undefined,
        city: city.trim() || undefined,
        category: category || undefined,
        kind: kind || undefined,
        lat: userLocation?.lat,
        lon: userLocation?.lon,
        radius_m: userLocation ? 25000 : undefined,
        mode,
        exact: exact ? true : undefined,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      });
      setCards(res.cards);
      setTotal(res.total);
      setEngine(res.engine);
      setCorrectedQuery(res.was_corrected && res.corrected_query ? res.corrected_query : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }, [q, filterCountry, city, category, kind, mode, exact, page, userLocation]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      runSearch();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [runSearch]);

  const startZoneSearch = () => {
    const term = q.trim() || category || city;
    if (term.length < 2) {
      setLiveStatus("Enter at least 2 characters to search.");
      return;
    }
    setLiveCards([]);
    setLiveStatus("Searching Chanikya…");
    const url = `/stream?q=${encodeURIComponent(term)}${filterCountry ? `&country=${encodeURIComponent(filterCountry)}` : ""}&deep=1`;
    const source = new EventSource(url);

    source.addEventListener("card", (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as BusinessCard & { event?: string };
        if (parsed.event === "notice") return;
        setLiveCards((prev) => [...prev, parsed]);
      } catch {
        // ignore malformed chunk
      }
    });
    source.addEventListener("done", () => {
      setLiveStatus(null);
      source.close();
    });
    source.onerror = () => {
      source.close();
      setLiveStatus(null);
    };
  };

  const displayedCards = useMemo(() => {
    let base = cards;
    if (pillar && !category) {
      const allowed = new Set(categories.map((c) => c.id));
      const filtered = base.filter((c) => !c.category_id || allowed.has(c.category_id));
      if (filtered.length) base = filtered;
    }
    if (verifiedOnly) {
      base = base.filter((c) => Boolean(c.primary_contact || c.website));
    }
    return base;
  }, [cards, categories, pillar, category, verifiedOnly]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 space-y-4">
      {/* Filter Header */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch();
        }}
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setExact(false);
              }}
              placeholder="Search business, dentist, CNC, plumber, city…"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] py-2 pl-9 pr-3 text-sm focus:border-[var(--border-gold)] focus:outline-none"
            />
          </div>
          <button type="submit" className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
            Search
          </button>
          <button
            type="button"
            onClick={() => (userLocation ? clearLocation() : locateMe())}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
              userLocation
                ? "border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]"
                : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
            }`}
          >
            {userLocation ? "Near You ✓" : "Near Me"}
          </button>
          <button
            type="button"
            onClick={startZoneSearch}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--accent)] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Results
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <select
            value={pillar}
            onChange={(e) => {
              setPillar(e.target.value);
              setCategory("");
            }}
            aria-label="Category pillar"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
          >
            <option value="">All 15 Pillars</option>
            {pillars.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Specific category"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
          >
            <option value="">All Categories ({categories.length})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            value={filterCountry}
            maxLength={2}
            onChange={(e) => setFilterCountry(e.target.value.toUpperCase())}
            placeholder="Country (IN, US…)"
            aria-label="Country code"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs uppercase"
          />

          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City (Bengaluru, Dubai…)"
            aria-label="City"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
          />

          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            aria-label="Entity type"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
          >
            <option value="">Businesses &amp; Pros</option>
            <option value="business">Businesses only</option>
            <option value="practitioner">Practitioners / Freelancers</option>
            <option value="branch">Branches</option>
          </select>

          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as SearchMode)}
            aria-label="Intent mode"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
          >
            <option value="auto">Auto Intent</option>
            <option value="b2c">B2C Local</option>
            <option value="b2b">B2B Commercial</option>
          </select>
        </div>
      </form>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-mono-tabular font-semibold text-[var(--ink-primary)]">{total}</span>
          <span className="text-[var(--ink-muted)]">
            {total === 1 ? "match" : "matches"} · engine: {engine} · zero paid placement
          </span>
        </div>
        {total > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => saveManyBusinesses(cards)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--gold-ink)] cursor-pointer hover:opacity-90"
            >
              <Bookmark className="h-3.5 w-3.5" /> Save Visible to Browser
            </button>
            <button
              type="button"
              onClick={() => navigate("/vault")}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1 text-[11px] font-semibold hover:border-[var(--border-gold)] cursor-pointer"
            >
              Saved ({vault.businesses.length}) →
            </button>
          </div>
        )}
      </div>

      <ChanikyaZoneLoader status={liveStatus} />

      {correctedQuery && (
        <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2 text-xs">
          Showing results for <strong className="font-semibold text-[var(--ink-primary)]">{correctedQuery}</strong> ·{" "}
          <button
            type="button"
            onClick={() => setExact(true)}
            className="underline hover:text-[var(--ink-primary)] cursor-pointer"
          >
            Search instead for “{q}”
          </button>
        </div>
      )}

      {error && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-xs text-[var(--bad)]">{error}</div>}

      {/* Full-Width Liquid Glass Card Grid */}
      <div className="space-y-3">
          {loading && !cards.length ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--ink-muted)]">
              <img
                src="/brand/chanikya-loader.svg"
                alt="Searching"
                className="mx-auto mb-2 h-9 w-9 animate-spin"
                style={{ animationDuration: "2.4s" }}
              />
              Searching local listings…
            </div>
          ) : displayedCards.length === 0 && liveCards.length === 0 ? (
            <div className="space-y-3">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center space-y-2">
                <p className="text-sm font-medium">No indexed businesses match that filter yet.</p>
                <p className="text-xs text-[var(--ink-muted)]">
                  Widen your city/category filter, refresh results, or add the missing listing free in 60 seconds.
                </p>
              </div>
              <MissingBusinessCallout
                query={q}
                city={city}
                onAddBusiness={(name, targetCity, archetype) => {
                  navigate(
                    buildOnboardingUrl({
                      name,
                      city: targetCity || city,
                      country: filterCountry || (country !== "ALL" ? country : undefined),
                      category: category || undefined,
                      query: q,
                      archetype,
                    }),
                  );
                }}
              />
            </div>
          ) : (
          <div ref={topRef} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "auto", label: "All Commerce" },
                      { id: "b2c", label: "Local & Consumer (B2C)" },
                      { id: "b2b", label: "Suppliers & Labs (B2B)" },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMode(m.id);
                        setPage(1);
                      }}
                      className={`rounded-full px-3 py-1 font-medium cursor-pointer ${
                        mode === m.id
                          ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={verifiedOnly}
                    onClick={() => setVerifiedOnly((v) => !v)}
                    className={`rounded-full px-3 py-1 font-medium cursor-pointer ${
                      verifiedOnly
                        ? "border border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    Direct Contact Only
                  </button>
                </div>
              </div>

              {total > PAGE_SIZE && (
                <PaginationBar
                  page={page}
                  totalItems={total}
                  pageSize={PAGE_SIZE}
                  onPageChange={(nextPage) => {
                    setPage(nextPage);
                    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                />
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[...liveCards, ...displayedCards].map((card, i) => (
                  <BusinessDiscoveryCard
                    key={`${card.id}-${i}`}
                    card={card}
                    selected={selectedId === card.id}
                    saved={vault.businesses.some((b) => b.id === card.id)}
                    onSelect={() => setSelectedId(card.id)}
                    onOpenDetails={() => setDrawerId(card.id)}
                    onToggleSave={() => toggleSaveBusiness(card)}
                    onOpenXray={openXrayFor}
                    onClaimBusiness={(c) => {
                      navigate(
                        buildOnboardingUrl({
                          card: c,
                          query: q,
                          category: category || undefined,
                          city: c.city || city,
                        }),
                      );
                    }}
                  />
                ))}
              </div>

              {total > PAGE_SIZE && (
                <PaginationBar
                  page={page}
                  totalItems={total}
                  pageSize={PAGE_SIZE}
                  onPageChange={(nextPage) => {
                    setPage(nextPage);
                    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                />
              )}

              <MissingBusinessCallout
                query={q}
                city={city}
                onAddBusiness={(name, targetCity, archetype) => {
                  navigate(
                    buildOnboardingUrl({
                      name,
                      city: targetCity || city,
                      country: filterCountry || (country !== "ALL" ? country : undefined),
                      category: category || undefined,
                      query: q,
                      archetype,
                    }),
                  );
                }}
              />
            </div>
          )}
      </div>

      <BusinessDrawer businessId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}
