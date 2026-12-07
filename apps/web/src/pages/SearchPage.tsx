import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Columns3,
  ExternalLink,
  LayoutGrid,
  Map as MapIcon,
  MessageCircle,
  Phone,
  Radio,
  Search,
  Sparkles,
  Table2,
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
import { MapPanel } from "../components/MapPanel";
import { BusinessDrawer } from "../components/BusinessDrawer";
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
  const [showMap, setShowMap] = useState(true);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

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
  }, [params]);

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
        limit: 30,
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
  }, [q, filterCountry, city, category, kind, mode, exact, userLocation]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      runSearch();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [runSearch]);

  const startLiveRefresh = () => {
    const term = q.trim() || category || city;
    if (term.length < 2) {
      setLiveStatus("Enter at least 2 characters to stream live results.");
      return;
    }
    setLiveCards([]);
    setLiveStatus("Connecting to live refresh bridge…");
    const url = `/stream?q=${encodeURIComponent(term)}${filterCountry ? `&country=${encodeURIComponent(filterCountry)}` : ""}`;
    const source = new EventSource(url);
    let count = 0;

    source.addEventListener("card", (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as BusinessCard & { event?: string; detail?: string };
        if (parsed.event === "notice") {
          setLiveStatus(parsed.detail || "Streaming…");
          return;
        }
        count += 1;
        setLiveCards((prev) => [...prev, parsed]);
        setLiveStatus(`Streamed ${count} fresh ${count === 1 ? "record" : "records"}…`);
      } catch {
        // ignore malformed chunk
      }
    });
    source.addEventListener("done", () => {
      setLiveStatus(`Live refresh finished (${count} received).`);
      source.close();
    });
    source.onerror = () => {
      source.close();
      if (!count) setLiveStatus("Live refresh ended without additional results.");
    };
  };

  const displayedCards = useMemo(() => {
    if (!pillar || category) return cards;
    const allowed = new Set(categories.map((c) => c.id));
    const filtered = cards.filter((c) => !c.category_id || allowed.has(c.category_id));
    return filtered.length ? filtered : cards;
  }, [cards, categories, pillar, category]);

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
            onClick={startLiveRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--accent)] cursor-pointer"
          >
            <Radio className="h-3.5 w-3.5" /> Live Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowMap(!showMap)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer ${
              showMap ? "border-[var(--border-gold)] text-[var(--accent)]" : "border-[var(--border-subtle)] text-[var(--ink-secondary)]"
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" /> {showMap ? "Hide Map" : "Show Map"}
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
            <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-0.5">
              <button
                type="button"
                aria-pressed={viewMode === "cards"}
                onClick={() => setViewMode("cards")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  viewMode === "cards" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--ink-muted)]"
                }`}
              >
                <LayoutGrid className="h-3 w-3" /> Cards
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  viewMode === "table" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--ink-muted)]"
                }`}
              >
                <Table2 className="h-3 w-3" /> Spec Table
              </button>
            </div>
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

      {liveStatus && (
        <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs text-[var(--ink-primary)]">
          <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-[var(--accent)]" />
          {liveStatus}
        </div>
      )}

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

      {/* Split Discovery Grid */}
      <div className={showMap ? "grid gap-4 lg:grid-cols-[1.45fr_1fr]" : ""}>
        <div className="space-y-3">
          {loading && !cards.length ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--ink-muted)]">
              Searching index…
            </div>
          ) : displayedCards.length === 0 && liveCards.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center space-y-2">
              <p className="text-sm font-medium">No indexed businesses match that filter yet.</p>
              <p className="text-xs text-[var(--ink-muted)]">
                Widen your city/category filter, trigger Live Refresh, or add the business yourself.
              </p>
            </div>
          ) : viewMode === "table" ? (
            <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--gold-ink)]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-bold">Business</th>
                    <th className="px-3.5 py-2.5 font-bold">Location</th>
                    <th className="px-3.5 py-2.5 font-bold">Verified Contact</th>
                    <th className="px-3.5 py-2.5 font-bold">Trust / Proof</th>
                    <th className="px-3.5 py-2.5 font-bold text-end">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {[...liveCards, ...displayedCards].map((card, i) => {
                    const saved = vault.businesses.some((b) => b.id === card.id);
                    const waHref =
                      card.primary_contact && (card.primary_contact_type === "phone" || card.primary_contact_type === "whatsapp")
                        ? `https://wa.me/${card.primary_contact.replace(/[^0-9]/g, "")}`
                        : null;
                    return (
                      <tr key={`${card.id}-tbl-${i}`} onMouseEnter={() => setSelectedId(card.id)} className="hover:bg-[var(--bg-hover)]">
                        <td className="px-3.5 py-2.5">
                          <button type="button" onClick={() => setDrawerId(card.id)} className="font-semibold text-[var(--ink-primary)] hover:underline cursor-pointer text-start">
                            {card.name}
                          </button>
                        </td>
                        <td className="px-3.5 py-2.5 text-[var(--ink-muted)]">
                          {[card.city, formatCountry(card.country)].filter(Boolean).join(", ")}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono-tabular">
                          {card.primary_contact || "—"}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <VerificationBadge level={card.verification_level} />
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center justify-end gap-1.5">
                            {waHref && (
                              <a href={waHref} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[var(--ok)] px-2.5 py-1 text-[10px] font-semibold text-white">
                                WhatsApp
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleSaveBusiness(card)}
                              className="rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
                            >
                              {saved ? "Saved" : "Save"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDrawerId(card.id)}
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[10px] font-bold text-[var(--accent-ink)] cursor-pointer"
                            >
                              <Columns3 className="h-3 w-3" /> Details
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {[...liveCards, ...displayedCards].map((card, i) => {
                const fresh = formatFreshness(card.freshness_days);
                const saved = vault.businesses.some((b) => b.id === card.id);
                const phoneHref = contactHref(card.primary_contact_type, card.primary_contact);
                const waHref =
                  card.primary_contact && (card.primary_contact_type === "phone" || card.primary_contact_type === "whatsapp")
                    ? `https://wa.me/${card.primary_contact.replace(/[^0-9]/g, "")}`
                    : null;

                return (
                  <article
                    key={`${card.id}-${i}`}
                    onMouseEnter={() => setSelectedId(card.id)}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
                      selectedId === card.id
                        ? "border-[var(--border-gold)] bg-[var(--bg-elevated)]/80"
                        : "border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setDrawerId(card.id)}
                          className="text-left text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          {card.name}
                        </button>
                        <VerificationBadge level={card.verification_level} />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                        <span>{[card.suburb, card.city, formatCountry(card.country)].filter(Boolean).join(", ")}</span>
                        {card.distance_m != null && <span className="font-mono-tabular">· {formatDistance(card.distance_m)}</span>}
                      </div>

                      {card.primary_contact ? (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-tabular text-xs font-medium text-[var(--ink-primary)]">{card.primary_contact}</span>
                          <TrustBadge trust={card.primary_contact_trust} />
                        </div>
                      ) : (
                        <div className="text-xs text-[var(--ink-muted)]">No direct contact recorded</div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className={fresh.stale ? "text-[var(--warn)]" : "text-[var(--ok)]"}>{fresh.text}</span>
                        {card.registry_status && (
                          <span className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--ink-secondary)]">
                            {card.registry_authority || "registry"}: {card.registry_status}
                          </span>
                        )}
                        {card.live && (
                          <span className="rounded border border-[var(--border-gold)] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--accent)]">
                            live stream
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 1-Click Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2.5 text-[11px]">
                      {phoneHref && (
                        <a
                          href={phoneHref}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1 font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                        >
                          <Phone className="h-3 w-3 text-[var(--ok)]" /> Call
                        </a>
                      )}
                      {waHref && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1 font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                        >
                          <MessageCircle className="h-3 w-3 text-[var(--ok)]" /> WhatsApp
                        </a>
                      )}
                      {card.website && (
                        <a
                          href={card.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1 font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        >
                          <ExternalLink className="h-3 w-3" /> Web
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleSaveBusiness(card)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium cursor-pointer ${
                          saved ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "bg-[var(--bg-elevated)] text-[var(--ink-secondary)]"
                        }`}
                      >
                        <Bookmark className="h-3 w-3" /> {saved ? "Saved" : "Save"}
                      </button>
                      {card.domain_root && (
                        <button
                          type="button"
                          onClick={() => openXrayFor(card.domain_root!)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1 font-medium text-[var(--accent)] cursor-pointer"
                        >
                          X-Ray
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDrawerId(card.id)}
                        className="ml-auto text-[var(--accent)] font-medium hover:underline cursor-pointer"
                      >
                        Evidence →
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {showMap && (
          <div className="lg:sticky lg:top-4 lg:h-[calc(100vh-220px)]">
            <MapPanel
              cards={[...liveCards, ...displayedCards]}
              selectedId={selectedId}
              onSelect={(id) => {
                setSelectedId(id);
                setDrawerId(id);
              }}
            />
          </div>
        )}
      </div>

      <BusinessDrawer businessId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}
