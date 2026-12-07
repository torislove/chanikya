import { useEffect, useState } from "react";
import { ArrowUpRight, Newspaper, TrendingDown, TrendingUp } from "lucide-react";
import { api } from "../api/client";
import { MarketChart } from "../components/MarketChart";
import type { MarketsSnapshot, NewsItem } from "../types";

const COUNTRIES = [
  ["", "All countries"],
  ["IN", "India"],
  ["US", "United States"],
  ["GB", "UK"],
  ["AU", "Australia"],
  ["AE", "UAE"],
];

const SECTORS = [
  ["", "All sectors"],
  ["finance", "Finance"],
  ["tech", "Tech"],
  ["manufacturing", "Manufacturing"],
  ["retail", "Retail"],
  ["real_estate", "Real estate"],
  ["logistics", "Logistics"],
  ["energy", "Energy"],
  ["policy", "Policy"],
];

export function NewsPage() {
  const [country, setCountry] = useState("");
  const [sector, setSector] = useState("");
  const [markets, setMarkets] = useState<MarketsSnapshot | null>(null);
  const [activeTicker, setActiveTicker] = useState("NIFTY50");
  const [items, setItems] = useState<NewsItem[]>([]);
  const [feeds, setFeeds] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.markets().then(setMarkets).catch(() => undefined);
    api.newsFeeds().then((r) => setFeeds(r.feeds)).catch(() => undefined);
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .news({ country: country || undefined, sector: sector || undefined, limit: 50 })
      .then(setItems)
      .finally(() => setLoading(false));
  }, [country, sector]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
          <Newspaper className="h-4 w-4" /> Markets &amp; Chronological News
        </div>
        <h1 className="mt-1 text-xl font-semibold">Pure business signals — zero clickbait, zero article scraping</h1>
      </div>

      {/* Interactive Markets Board */}
      {markets && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Indices &amp; FX</h2>
            <span className="rounded border border-[var(--border-gold)] bg-[var(--warn-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--warn)]">
              {markets.simulated ? "Simulated sample · labelled honestly" : `Delayed · ${markets.as_of}`}
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
            <div className="grid grid-cols-2 gap-2 content-start">
              {Object.entries(markets.tickers).map(([name, val]) => {
                const prev = markets.previous_close?.[name];
                const up = prev === undefined ? true : val >= prev;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setActiveTicker(name)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left cursor-pointer ${
                      activeTicker === name
                        ? "border-[var(--border-gold)] bg-[var(--accent-soft)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40"
                    }`}
                  >
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">{name}</span>
                    <span className={`inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold ${up ? "text-[var(--ok)]" : "text-[var(--bad)]"}`}>
                      {val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>

            {markets.tickers[activeTicker] !== undefined && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 p-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold">{activeTicker}</span>
                  <span className="font-mono-tabular text-[var(--accent)]">{markets.tickers[activeTicker]}</span>
                </div>
                <MarketChart symbol={activeTicker} basePrice={markets.tickers[activeTicker]} />
              </div>
            )}
          </div>
        </section>
      )}

      {/* Business News Feed */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Headlines · Metadata Only</h2>
          <div className="flex gap-2">
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
            >
              {COUNTRIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
            >
              {SECTORS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-[var(--ink-muted)]">Loading headlines…</p>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4 text-xs text-[var(--ink-muted)]">
            No headlines match that filter yet. Run <code className="font-mono-tabular">uv run python -m api.ingest_news --once</code> to ingest official RSS metadata.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {items.map((item) => (
              <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                <a
                  href={item.canonical_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start justify-between gap-3 text-sm font-medium hover:text-[var(--accent)]"
                >
                  <span>{item.headline}</span>
                  <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 opacity-40 group-hover:opacity-100" />
                </a>
                <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  {[item.sector_tag || "general", item.country_tag || "global", item.source_name, item.published_at ? new Date(item.published_at).toLocaleString() : "undated"].join(" · ")}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {feeds.length > 0 && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">RSS Feed Health</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {feeds.map((f, i) => (
              <div key={i} className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3 py-2">
                <span>{String(f.name)}</span>
                <span className={Number(f.consecutive_failures) > 0 ? "text-[var(--bad)]" : "text-[var(--ok)]"}>
                  {Number(f.consecutive_failures) > 0 ? `${f.consecutive_failures} failures` : "healthy"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
