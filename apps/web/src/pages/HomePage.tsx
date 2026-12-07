import React, { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Briefcase,
  Building2,
  EyeOff,
  GraduationCap,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { MarketChart } from "../components/MarketChart";
import type { MarketsSnapshot, NewsItem, PillarItem, PulseData, SearchMode } from "../types";

export function HomePage() {
  const { mode, setMode, country, navigate, vault } = useAppState();
  const [query, setQuery] = useState("");
  const [searchMode, setSearchMode] = useState<SearchMode>("auto");
  const [markets, setMarkets] = useState<MarketsSnapshot | null>(null);
  const [pulse, setPulse] = useState<PulseData | null>(null);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [pillars, setPillars] = useState<PillarItem[]>([]);
  const [activeTicker, setActiveTicker] = useState<string>("NIFTY50");
  const [showChart, setShowChart] = useState(false);

  useEffect(() => {
    if (mode !== "work") return;
    Promise.allSettled([
      api.markets().then(setMarkets),
      api.pulse().then(setPulse),
      api.news({ country: country !== "ALL" ? country : undefined, limit: 6 }).then(setNews),
      api.categories().then((d) => setPillars(d.pillars)),
    ]);
  }, [mode, country]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (mode === "study") {
      navigate(`/study${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      return;
    }
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (country !== "ALL") params.set("country", country);
    params.set("mode", searchMode);
    navigate(`/search?${params.toString()}`);
  };

  /* ---------------- DHYĀNA / PRIVATE: TRUE STILLNESS ---------------- */
  if (mode === "dhyana" || mode === "private") {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-2xl flex-col items-center justify-center px-4 py-12 text-center">
        <img src="/brand/chanikya-emblem.svg" alt="Chanikya" className="h-24 w-24 drop-shadow-2xl" />
        <h1 className="mt-4 text-sm font-bold uppercase tracking-[0.36em] text-[var(--accent)]">Chanikya</h1>
        <p className="mt-2 max-w-md text-xs text-[var(--ink-secondary)]">
          {mode === "private"
            ? "Private ephemeral session. Nothing searched or opened here is written to your local vault."
            : "Dhyāna (ध्यान) — sustained, undivided attention. Search only; zero feeds, zero ads, zero noise."}
        </p>

        <form onSubmit={handleSearch} className="mt-7 w-full space-y-3">
          <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2 shadow-[var(--shadow-soft)] focus-within:border-[var(--border-gold)]">
            <Search className="ml-2.5 h-4 w-4 text-[var(--ink-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search businesses, trades, professionals, or open knowledge…"
              aria-label="Focused search"
              className="flex-1 bg-transparent px-2 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
            >
              Search
            </button>
          </div>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setMode("work")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <Briefcase className="h-3.5 w-3.5 text-[var(--accent)]" /> Enter Work Command Center
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("study");
              navigate("/study");
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <GraduationCap className="h-3.5 w-3.5 text-[var(--info)]" /> Open Study (Gurukul)
          </button>
          {mode === "private" && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[color:rgba(235,107,90,0.4)] bg-[var(--bad-soft)] px-3 py-1.5 text-xs text-[var(--bad)]">
              <EyeOff className="h-3.5 w-3.5" /> Ephemeral
            </span>
          )}
        </div>
      </div>
    );
  }

  /* ---------------- STUDY MODE NEW TAB ---------------- */
  if (mode === "study") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 space-y-8">
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--info-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--info)]">
            <GraduationCap className="h-3.5 w-3.5" /> Study Mode · Gurukul
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">Open research, papers &amp; free textbooks</h1>
          <p className="text-xs text-[var(--ink-secondary)]">
            Zero paywall bypass. Direct metadata links to OpenAlex, arXiv, PubMed, OpenStax, Gutenberg &amp; GitHub.
          </p>
        </div>

        <form onSubmit={handleSearch} className="mx-auto max-w-2xl">
          <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2 shadow-[var(--shadow-soft)] focus-within:border-[var(--border-gold)]">
            <Search className="ml-2.5 h-4 w-4 text-[var(--ink-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. retrieval augmented generation, organic chemistry, linear algebra…"
              className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none"
            />
            <button type="submit" className="rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
              Search Study
            </button>
          </div>
        </form>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Saved Papers ({vault.papers.length})</h2>
              <button type="button" onClick={() => navigate("/vault")} className="text-xs text-[var(--accent)] hover:underline cursor-pointer">
                Open Vault
              </button>
            </div>
            {vault.papers.length ? (
              <ul className="space-y-2">
                {vault.papers.slice(0, 4).map((p) => (
                  <li key={p.url} className="text-xs">
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-medium text-[var(--ink-primary)] hover:underline">
                      {p.title}
                    </a>
                    <div className="text-[11px] text-[var(--ink-muted)]">{p.source_label} · {p.year || "undated"}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">Save papers from Gurukul into your local vault for instant citation export.</p>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Study Guarantees</h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Every result declares its source and licence (CC0, CC-BY, Public Domain). Non-commercial textbooks link directly to the publisher — never rehosted.
            </p>
            <button type="button" onClick={() => navigate("/study")} className="mt-2 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)] cursor-pointer">
              Browse Full Source Directory
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- WORK MODE: BUSINESS COMMAND CENTER ---------------- */
  const tickers = markets ? Object.entries(markets.tickers) : [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      {/* Market & FX Ticker Strip */}
      {markets && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--accent)]">Markets &amp; FX</span>
              <span className="rounded border border-[var(--border-gold)] bg-[var(--warn-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--warn)]">
                {markets.simulated ? "Simulated sample · not live quotes" : `Delayed · ${markets.as_of}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowChart(!showChart)}
              className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              {showChart ? "Hide Chart" : "Expand Chart"}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
            {tickers.map(([name, val]) => {
              const prev = markets.previous_close?.[name];
              const up = prev === undefined ? true : val >= prev;
              const selected = activeTicker === name && showChart;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    setActiveTicker(name);
                    setShowChart(true);
                  }}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                    selected
                      ? "border-[var(--border-gold)] bg-[var(--accent-soft)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 hover:border-[var(--border-strong)]"
                  }`}
                >
                  <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">{name}</span>
                  <span className={`inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold ${up ? "text-[var(--ok)]" : "text-[var(--bad)]"}`}>
                    {val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  </span>
                </button>
              );
            })}
          </div>

          {showChart && markets.tickers[activeTicker] !== undefined && (
            <div className="border-t border-[var(--border-subtle)] pt-3">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink-primary)]">{activeTicker} · 30-day trend view</span>
                <span className="font-mono-tabular text-[var(--ink-muted)]">{markets.tickers[activeTicker]}</span>
              </div>
              <MarketChart symbol={activeTicker} basePrice={markets.tickers[activeTicker]} />
            </div>
          )}
        </section>
      )}

      {/* Command Search Hero */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 text-center space-y-4">
        <div className="flex items-center justify-center gap-2.5">
          <img src="/brand/chanikya-emblem.svg" alt="" className="h-9 w-9" />
          <div className="text-left">
            <h1 className="text-base font-semibold tracking-tight">Commercial Discovery Command Center</h1>
            <p className="text-xs text-[var(--ink-muted)]">Direct verified businesses, practitioners, B2B suppliers &amp; jobs — zero ad tax</p>
          </div>
        </div>

        <form onSubmit={handleSearch} className="mx-auto max-w-2xl space-y-3">
          <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1.5 focus-within:border-[var(--border-gold)]">
            <Search className="ml-2.5 h-4 w-4 text-[var(--ink-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search CNC machining, dentist, CA, freight forwarder, kirana…"
              className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none"
            />
            <button type="submit" className="rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
              Search
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {(
              [
                ["auto", "Auto (All)"],
                ["b2c", "B2C Local"],
                ["b2b", "B2B Commercial"],
              ] as Array<[SearchMode, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSearchMode(id)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  searchMode === id
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </form>

        {/* All-Categories Quick Pillar Chips */}
        {pillars.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5 pt-1">
            {pillars.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => navigate(`/search?pillar=${encodeURIComponent(p.id)}`)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2.5 py-1 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 2-Column Asymmetric Grid: News Left, Index Pulse + Actions Right */}
      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Business News · Chronological</h2>
            <button type="button" onClick={() => navigate("/news")} className="text-xs text-[var(--accent)] hover:underline cursor-pointer">
              All headlines
            </button>
          </div>
          {news.length ? (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {news.map((item) => (
                <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                  <a
                    href={item.canonical_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start justify-between gap-2 text-sm font-medium text-[var(--ink-primary)] hover:text-[var(--accent)]"
                  >
                    <span>{item.headline}</span>
                    <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-40 group-hover:opacity-100" />
                  </a>
                  <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                    {[item.sector_tag, item.country_tag, item.source_name].filter(Boolean).join(" · ")}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4 text-xs text-[var(--ink-muted)]">
              No stored headlines yet. Run <code className="font-mono-tabular">uv run python -m api.ingest_news --once</code> to pull RSS metadata feeds.
            </div>
          )}
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Local Index Pulse</h2>
            {pulse ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <div className="font-mono-tabular text-xl font-semibold text-[var(--accent)]">{pulse.businesses}</div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Businesses</div>
                  </div>
                  <div>
                    <div className="font-mono-tabular text-xl font-semibold text-[var(--accent)]">{pulse.countries}</div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Countries</div>
                  </div>
                  <div>
                    <div className="font-mono-tabular text-xl font-semibold text-[var(--ok)]">{pulse.reachable_pct}%</div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Reachable</div>
                  </div>
                  <div>
                    <div className="font-mono-tabular text-xl font-semibold text-[var(--ok)]">{pulse.fresh_pct}%</div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Fresh</div>
                  </div>
                </div>
                <p className="text-xs text-[var(--ink-muted)]">
                  {pulse.top_cities.map((c) => `${c.city} (${c.count})`).join(" · ") || "No cities indexed yet"}
                </p>
              </>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">Loading index pulse…</p>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Quick Actions &amp; Vault</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => navigate("/add")}
                className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3 text-left text-xs font-medium hover:border-[var(--border-gold)] cursor-pointer"
              >
                <Building2 className="h-4 w-4 text-[var(--accent)]" /> Add / Claim Business
              </button>
              <button
                type="button"
                onClick={() => navigate("/vault")}
                className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3 text-left text-xs font-medium hover:border-[var(--border-gold)] cursor-pointer"
              >
                <Bookmark className="h-4 w-4 text-[var(--ok)]" /> Vault ({vault.businesses.length + vault.papers.length})
              </button>
              <button
                type="button"
                onClick={() => navigate("/jobs")}
                className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3 text-left text-xs font-medium hover:border-[var(--border-gold)] cursor-pointer"
              >
                <Briefcase className="h-4 w-4 text-[var(--info)]" /> Karma Jobs
              </button>
              <button
                type="button"
                onClick={() => setMode("dhyana")}
                className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3 text-left text-xs font-medium hover:border-[var(--border-gold)] cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-[var(--ok)]" /> Return to Dhyāna
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
