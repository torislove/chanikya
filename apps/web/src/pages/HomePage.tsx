import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Briefcase,
  Building2,
  EyeOff,
  GraduationCap,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { MarketChart } from "../components/MarketChart";
import { ModeBarAboveSearch } from "../components/ModeBarAboveSearch";
import { MetricsLedger } from "../components/MetricsLedger";
import { PillarSvg } from "../components/PillarIcons";
import { SacredMedallion } from "../components/SacredMedallion";
import { getStrings } from "../i18n/translations";
import { getThemeMeta } from "../themeRegistry";
import type { MarketsSnapshot, NewsItem, PillarItem, PulseData, SearchScope } from "../types";

const MODE_HERO_META: Record<SearchScope, { sanskrit: string; subtitle: string; ctaLabel: string; ctaRoute: string }> = {
  dhyana: {
    sanskrit: "चाणक्य",
    subtitle: "The Cosmic Sanctuary of Verified Knowledge & Commerce",
    ctaLabel: "ENTER 3D COSMOS →",
    ctaRoute: "/explore",
  },
  artha: {
    sanskrit: "अर्थशास्त्र",
    subtitle: "Pāṭaliputra Verified Trade, Direct Contacts & Legal Registries",
    ctaLabel: "EXPLORE ARTHA DIRECTORY →",
    ctaRoute: "/search",
  },
  gurukul: {
    sanskrit: "गुरुकुल · नालन्दा",
    subtitle: "250M+ Open Papers, Free Textbooks & Offline Kosha Vault",
    ctaLabel: "OPEN GURUKUL LIBRARY →",
    ctaRoute: "/study",
  },
  karya: {
    sanskrit: "कार्य & पत्र",
    subtitle: "3-Lane Fee-Free Careers, Skilled Trades & Patra ATS Resumes",
    ctaLabel: "BROWSE FEE-FREE ROLES →",
    ctaRoute: "/jobs",
  },
  showcase: {
    sanskrit: "प्रतिष्ठा श्रेणी",
    subtitle: "Verifiable Proof-of-Work Guilds & Direct @handle Portfolios",
    ctaLabel: "EXPLORE VERIFIED GUILDS →",
    ctaRoute: "/showcase",
  },
  kavacha: {
    sanskrit: "कवच वज्र",
    subtitle: "Zero Ad Auctions, Hard-Locked Privacy & Family Protection",
    ctaLabel: "CONFIGURE KAVACHA SHIELD →",
    ctaRoute: "/blocking",
  },
  buddhi: {
    sanskrit: "बुद्धि · वाक्",
    subtitle: "Theme-Aware Conversational AI, Vāk Voice & Inline Builders",
    ctaLabel: "OPEN VIŚVA-CANVAS →",
    ctaRoute: "/explore",
  },
};

const GUIDED_TRAILS = [
  {
    numeral: "I ∥",
    title: "Trade Trail · Local Makers → Verified GSTIN → Exports",
    detail: "Explore verified manufacturers, direct contacts & registry proofs on the Cosmic Graph",
    route: "/explore?domain=artha",
  },
  {
    numeral: "II ⟿",
    title: "Study Trail · Foundations → Peer-Reviewed PDFs → Open Code",
    detail: "Connect linear algebra & AI concepts straight to OpenStax, arXiv & OpenAlex",
    route: "/explore?domain=gurukul",
  },
  {
    numeral: "III ✺",
    title: "Career Trail · Verified Skills → Direct Company Hiring",
    detail: "Jump into 3-lane fee-free jobs, @handle guilds, and build your Patra ATS CV",
    route: "/explore?domain=karya",
  },
];

export function HomePage() {
  const { mode, searchScope, resolvedTheme, country, navigate, vault, lang } = useAppState();
  const t = getStrings(lang);
  const themeMeta = getThemeMeta(resolvedTheme);

  const [query, setQuery] = useState("");
  const [markets, setMarkets] = useState<MarketsSnapshot | null>(null);
  const [pulse, setPulse] = useState<PulseData | null>(null);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [pillars, setPillars] = useState<PillarItem[]>([]);
  const [activeTicker, setActiveTicker] = useState<string>("NIFTY50");
  const [showChart, setShowChart] = useState(false);

  useEffect(() => {
    api.pulse().then(setPulse).catch(() => undefined);
    if (mode !== "work") return;
    Promise.allSettled([
      api.markets().then(setMarkets),
      api.news({ country: country !== "ALL" ? country : undefined, limit: 6 }).then(setNews),
      api.categories().then((d) => setPillars(d.pillars)),
    ]);
  }, [mode, country]);

  const handleOmniSubmit = (text: string, scope: SearchScope) => {
    const q = text.trim();
    if (!q) {
      if (scope === "gurukul") navigate("/study");
      else if (scope === "karya") navigate("/jobs");
      else if (scope === "showcase") navigate("/showcase");
      else if (scope === "kavacha") navigate("/blocking");
      else navigate("/search");
      return;
    }
    if (scope === "gurukul") {
      navigate(`/study?q=${encodeURIComponent(q)}`);
      return;
    }
    if (scope === "karya") {
      navigate(`/jobs`);
      return;
    }
    navigate(`/omni?q=${encodeURIComponent(q)}&scope=${scope}${scope === "buddhi" ? "&ai=1" : ""}`);
  };

  /* ---------------- DHYĀNA / PRIVATE: MONUMENTAL VIŚVARŪPA SANCTUARY ---------------- */
  if (mode === "dhyana" || mode === "private") {
    const heroMeta = MODE_HERO_META[searchScope] || MODE_HERO_META.dhyana;
    return (
      <div className="mx-auto flex min-h-[calc(100vh-80px)] max-w-4xl flex-col items-center justify-center px-6 py-10 text-center space-y-6">
        <div className="space-y-2.5 max-w-2xl mx-auto">
          <h1
            className={`font-display-serif text-6xl sm:text-7xl font-semibold tracking-tight text-[var(--ink-primary)] leading-none transition-all duration-300 ${
              searchScope === "showcase" ? "italic" : ""
            }`}
          >
            Chanikya
          </h1>
          <div className="flex items-center justify-center gap-2 text-xs text-[var(--accent)]">
            <span className="font-deva text-base">{heroMeta.sanskrit}</span>
            <span className="opacity-50">—</span>
            <span className="font-editorial-serif italic text-[var(--ink-secondary)]">
              {heroMeta.subtitle}
            </span>
          </div>
          {/* Viśvarūpa Diamond Hairline Rule */}
          <svg viewBox="0 0 600 12" className="mx-auto h-3 w-64 text-[var(--accent)] opacity-75" aria-hidden="true">
            <line x1="0" y1="6" x2="290" y2="6" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" />
            <polygon points="293,6 300,1 307,6 300,11" fill="currentColor" />
            <line x1="310" y1="6" x2="600" y2="6" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" />
          </svg>
          <p className="mx-auto max-w-lg font-editorial-serif italic text-xs text-[var(--ink-secondary)]">
            {mode === "private"
              ? "Private ephemeral session — zero history or saved vault state."
              : t.tagline}
          </p>
        </div>

        <ModeBarAboveSearch query={query} onQueryChange={setQuery} onSubmit={handleOmniSubmit} />

        {/* Viśvarūpa Archival 4-Column Metrics Row inside Hero */}
        {pulse && (
          <div className="grid w-full max-w-2xl grid-cols-2 sm:grid-cols-4 divide-x divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] py-3">
            <div className="px-3">
              <div className="font-display-serif text-3xl font-semibold text-[var(--ink-primary)] tabular">{pulse.businesses}</div>
              <div className="text-[9px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">Indexed Businesses</div>
            </div>
            <div className="px-3">
              <div className="font-display-serif text-3xl font-semibold text-[var(--ink-primary)] tabular">{pulse.countries}</div>
              <div className="text-[9px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">Countries Active</div>
            </div>
            <div className="px-3">
              <div className="font-display-serif text-3xl font-semibold text-[var(--accent)] tabular">{pulse.reachable_pct}%</div>
              <div className="text-[9px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">Direct Verified</div>
            </div>
            <div className="px-3">
              <div className="font-display-serif text-3xl font-semibold text-[var(--ink-primary)] tabular">86</div>
              <div className="text-[9px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">Taxonomic Trades</div>
            </div>
          </div>
        )}

        {/* Viśvarūpa Primary Editorial CTAs */}
        <div className="flex items-center justify-center gap-4 flex-wrap pt-1">
          <button
            type="button"
            onClick={() => navigate(heroMeta.ctaRoute)}
            className="liquid-glass rounded-[2px] border border-[var(--border-gold)] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] transition cursor-pointer"
          >
            {heroMeta.ctaLabel}
          </button>
          <button
            type="button"
            onClick={() => navigate("/explore")}
            className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-secondary)] hover:text-[var(--accent)] transition cursor-pointer"
          >
            VIŚVA-CANVAS MAP →
          </button>
        </div>

        {/* Guided Discovery Trails in 3D Liquid Glass */}
        <div className="w-full space-y-2 pt-2 text-left">
          <div className="grid gap-2.5 sm:grid-cols-3">
            {GUIDED_TRAILS.map((trail) => (
              <button
                key={trail.route}
                type="button"
                onClick={() => navigate(trail.route)}
                className="liquid-glass rounded-[2px] border border-[var(--border-subtle)] p-3.5 text-left hover:border-[var(--border-gold)] transition cursor-pointer"
              >
                <div className="font-mono-tabular text-[10px] font-semibold text-[var(--accent)]">{trail.numeral}</div>
                <div className="mt-1 font-display-serif text-base font-semibold text-[var(--ink-primary)] leading-snug">
                  {trail.title.split("·")[1]?.trim() || trail.title}
                </div>
                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{trail.detail}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Crystal-Clear 1-Click Guided Paths for Everyone */}
        <div className="grid w-full gap-2.5 sm:grid-cols-3 text-left">
          <button
            type="button"
            onClick={() => navigate("/study")}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 p-3 hover:border-[var(--border-gold)] transition cursor-pointer"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--info)]">
              <GraduationCap className="h-3.5 w-3.5" /> Students &amp; Study
            </div>
            <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{t.paths.students}</p>
          </button>

          <button
            type="button"
            onClick={() => navigate("/showcase")}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 p-3 hover:border-[var(--border-gold)] transition cursor-pointer"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ok)]">
              <Briefcase className="h-3.5 w-3.5" /> Pros &amp; Freelancers
            </div>
            <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{t.paths.pros}</p>
          </button>

          <button
            type="button"
            onClick={() => navigate("/add")}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 p-3 hover:border-[var(--border-gold)] transition cursor-pointer"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
              <Building2 className="h-3.5 w-3.5" /> Companies &amp; Shops
            </div>
            <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{t.paths.businesses}</p>
          </button>
        </div>

        {mode === "private" && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[color:rgba(235,107,90,0.4)] bg-[var(--bad-soft)] px-3 py-1 text-xs text-[var(--bad)]">
            <EyeOff className="h-3.5 w-3.5" /> Private Ephemeral Mode
          </span>
        )}
      </div>
    );
  }

  /* ---------------- STUDY MODE NEW TAB ---------------- */
  if (mode === "study") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 space-y-8">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2">
            <SacredMedallion scope={searchScope === "dhyana" ? "gurukul" : searchScope} size={44} active />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
              {themeMeta.name} · Gurukul
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Open research, papers &amp; free textbooks</h1>
        </div>

        <ModeBarAboveSearch query={query} onQueryChange={setQuery} onSubmit={handleOmniSubmit} />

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
              <p className="text-xs text-[var(--ink-muted)]">Save papers from Gurukul into your local vault for instant BibTeX export.</p>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Student Guarantee</h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Zero paywall bypass. Every paper &amp; textbook names its source and licence (CC0, CC-BY, Public Domain).
            </p>
            <button type="button" onClick={() => navigate("/study")} className="mt-2 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)] cursor-pointer">
              Browse Full Source Directory
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- WORK MODE: COMMAND CENTER ---------------- */
  const tickers = markets ? Object.entries(markets.tickers) : [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 space-y-5">
        {/* Masked Heritage Art Header Showcase + Quick Explore */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-3 text-left">
            <SacredMedallion scope={searchScope} size={46} active />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display-serif text-2xl sm:text-3xl font-semibold tracking-tight">
                  Global Commercial &amp; Knowledge Command Center
                </h1>
                <span className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                  {themeMeta.name}
                </span>
              </div>
              <p className="font-editorial-serif italic text-xs text-[var(--ink-muted)]">
                Type, speak via Vāk Voice, or explore the 60fps Knowledge &amp; Commerce Constellation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate("/explore")}
            className="shrink-0 rounded border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] transition cursor-pointer"
          >
            Open Viśva-Canvas Map →
          </button>
        </div>

        {pulse && (
          <MetricsLedger
            cells={[
              { label: "Verified Businesses", value: pulse.businesses, highlight: true },
              { label: "Countries Active", value: pulse.countries },
              { label: "Reachable Phone %", value: `${pulse.reachable_pct}%`, highlight: true },
              { label: "Freshness %", value: `${pulse.fresh_pct}%` },
              { label: "Taxonomic Sectors", value: "86 / 15" },
            ]}
          />
        )}

        <div className="mx-auto max-w-3xl">
          <ModeBarAboveSearch query={query} onQueryChange={setQuery} onSubmit={handleOmniSubmit} />
        </div>

        {pillars.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {pillars.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => navigate(`/search?pillar=${encodeURIComponent(p.id)}`)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2.5 py-1 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <PillarSvg id={p.id} className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {markets && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--accent)]">Markets &amp; FX</span>
              <span className="rounded border border-[var(--border-gold)] bg-[var(--warn-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--warn)]">
                {markets.simulated ? "Simulated sample · not live quotes" : `Delayed · ${markets.as_of}`}
              </span>
            </div>
            <button type="button" onClick={() => setShowChart(!showChart)} className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer">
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
                  onClick={() => { setActiveTicker(name); setShowChart(true); }}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                    selected ? "border-[var(--border-gold)] bg-[var(--accent-soft)]" : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50"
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
              <MarketChart symbol={activeTicker} basePrice={markets.tickers[activeTicker]} />
            </div>
          )}
        </section>
      )}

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
                  <a href={item.canonical_url} target="_blank" rel="noopener noreferrer" className="group flex items-start justify-between gap-2 text-sm font-medium hover:text-[var(--accent)]">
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
            <p className="text-xs text-[var(--ink-muted)]">No stored headlines yet.</p>
          )}
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Local Index Pulse</h2>
            {pulse && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div><div className="font-mono-tabular text-xl font-semibold text-[var(--accent)]">{pulse.businesses}</div><div className="text-[10px] uppercase text-[var(--ink-muted)]">Businesses</div></div>
                  <div><div className="font-mono-tabular text-xl font-semibold text-[var(--accent)]">{pulse.countries}</div><div className="text-[10px] uppercase text-[var(--ink-muted)]">Countries</div></div>
                  <div><div className="font-mono-tabular text-xl font-semibold text-[var(--ok)]">{pulse.reachable_pct}%</div><div className="text-[10px] uppercase text-[var(--ink-muted)]">Reachable</div></div>
                  <div><div className="font-mono-tabular text-xl font-semibold text-[var(--ok)]">{pulse.fresh_pct}%</div><div className="text-[10px] uppercase text-[var(--ink-muted)]">Fresh</div></div>
                </div>
                <p className="text-xs text-[var(--ink-muted)]">{pulse.top_cities.map((c) => `${c.city} (${c.count})`).join(" · ")}</p>
              </>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 grid grid-cols-2 gap-2.5">
            <button type="button" onClick={() => navigate("/add")} className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3 text-left text-xs font-medium hover:border-[var(--border-gold)] cursor-pointer">
              <Building2 className="h-4 w-4 text-[var(--accent)]" /> Add / Claim
            </button>
            <button type="button" onClick={() => navigate("/vault")} className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3 text-left text-xs font-medium hover:border-[var(--border-gold)] cursor-pointer">
              <Bookmark className="h-4 w-4 text-[var(--ok)]" /> Vault ({vault.businesses.length + vault.papers.length})
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
