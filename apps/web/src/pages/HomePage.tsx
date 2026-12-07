import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  ArrowUp,
  Briefcase,
  Building2,
  Code2,
  Download,
  MapPin,
  Megaphone,
  Phone,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  Store,
  Sparkles,
  Users,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { ModeBarAboveSearch } from "../components/ModeBarAboveSearch";
import { SearchModes, type WebSearchMode } from "../components/SearchModes";
import type { ShowcaseSummary, SuggestItem } from "../types";

const QUICK_CATEGORIES = [
  { label: "Dentists in Guntur", q: "dentists in guntur" },
  { label: "Dentists in Bengaluru", q: "dentists in bengaluru" },
  { label: "CNC & Manufacturing", q: "cnc machining pune" },
  { label: "Guntur Spices & Exports", q: "spices guntur" },
  { label: "Chartered Accountants", q: "chartered accountant" },
  { label: "Chanikya Sabha", route: "/feed" },
  { label: "Community Groups", route: "/groups" },
];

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

export function HomePage() {
  const { t } = useTranslation();
  const { navigate, setXrayOpen, openXrayFor, setBuddhiOpen, askBuddhi, addRecentSearch, userLocation } = useAppState();
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<WebSearchMode>("all");
  const [graderInput, setGraderInput] = useState("");
  const [launches, setLaunches] = useState<ShowcaseSummary[]>([]);

  useEffect(() => {
    api.listShowcase().then((res) => setLaunches(res.profiles.slice(0, 3))).catch(() => undefined);
  }, []);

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
    <div className="mx-auto max-w-5xl px-4 pb-12 pt-8 text-center sm:pt-14">
      <div className="w-full space-y-7">
        <header className="space-y-4">
          <img
            src="/brand/chanikya-emblem.svg"
            alt=""
            className="mx-auto h-16 w-16 object-contain sm:h-20 sm:w-20"
          />
          <div className="space-y-1.5">
            <h1 className="font-heading text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
              {t("home_headline", "Your world of business.")}
            </h1>
            <p className="mx-auto max-w-xl text-sm text-[var(--ink-muted)]">
              {t("home_sub", "Search, discover, connect and accomplish.")}
            </p>
          </div>
        </header>
        <div className="space-y-4">
          <ModeBarAboveSearch
            key={mode}
            query={query}
            onQueryChange={setQuery}
            onSubmit={(text) => handleSearchSubmit(text, mode)}
            allowSuggestion={(item) => mode === "all" || item.kind === "correction" || item.kind === SUGGESTION_KIND[mode]}
            placeholder={t("search_placeholder", "Search anything or ask AI…")}
          />
          <SearchModes mode={mode} onChange={setMode} />

          {/* Two Clean Google-Style Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (query.trim()) addRecentSearch(query.trim());
                handleSearchSubmit(query, mode);
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-2.5 text-xs font-semibold text-[var(--accent-ink)] shadow-xs hover:opacity-90 transition cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{mode === "ai" ? "Ask Buddhi" : "Search Chanikya"}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/add")}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-gold)] bg-[var(--bg-panel)] px-6 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--accent-soft)] transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
              <span>Create a free listing</span>
            </button>
          </div>

          <button type="button" onClick={() => setBuddhiOpen(true)}
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--accent-soft)]">
            <Sparkles aria-hidden="true" className="h-4 w-4 text-[var(--brand-gold)]" />
            Ask Buddhi AI
            <span className="hidden text-xs font-normal text-[var(--ink-muted)] sm:inline">Research businesses and suppliers</span>
          </button>

          {/* Instant Category & Hub Pills */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
            {QUICK_CATEGORIES.map((cat) => (
              <button
                key={cat.label}
                type="button"
                onClick={() => (cat.route ? navigate(cat.route) : handleSearchSubmit(cat.q!, "all"))}
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1 text-xs text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] transition cursor-pointer"
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Balanced 2-Column Showcase — Crisp Spacing, Zero Stretching, Direct Access to Every Tool */}
        <div className="mx-auto grid w-full max-w-4xl items-start gap-4 pt-4 sm:grid-cols-2 text-left">
          {/* Column 1: For Buyers, Clients & Job Seekers */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand-gold)]">
                  For Buyers &amp; Clients
                </div>
                <h2 className="font-heading text-base font-bold text-[var(--ink-primary)]">
                  Find Verified Businesses, Stores &amp; Jobs
                </h2>
              </div>
              <MapPin className="h-5 w-5 text-[var(--brand-gold)] shrink-0" />
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => navigate("/search")}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] transition cursor-pointer"
              >
                <Phone className="h-4 w-4 text-[var(--ok)] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">Location Search, Map &amp; Direct Contacts</div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">Call or WhatsApp directly · Export CSV &amp; vCard</div>
                </div>
                <Download className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => navigate("/sites")}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] transition cursor-pointer"
              >
                <Store className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">Online Storefronts &amp; B2B Quotes</div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">Browse catalogs &amp; order directly with zero middlemen</div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setXrayOpen(true)}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] transition cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">Website Check &amp; Registry Facts</div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">Verify GSTIN, GLEIF, Companies House &amp; domain ownership</div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => navigate("/jobs")}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] transition cursor-pointer"
              >
                <Briefcase className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">Fee-Free Business Jobs</div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">Direct hiring across local trades, pro roles &amp; apprenticeships</div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
              </button>
            </div>
          </section>

          {/* Column 2: For Every Business & Professional on Earth */}
          <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand-gold)]">
                  For Every Business &amp; Professional
                </div>
                <h2 className="font-heading text-base font-bold text-[var(--ink-primary)]">
                  Promote, Sell &amp; Connect Free
                </h2>
              </div>
              <Building2 className="h-5 w-5 text-[var(--brand-gold)] shrink-0" />
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => navigate("/add")}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] transition cursor-pointer"
              >
                <Store className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">Free Website &amp; Online Storefront</div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">Instant catalog, Genuine Pledge badge &amp; WhatsApp orders</div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => navigate("/feed")}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] transition cursor-pointer"
              >
                <Megaphone className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">Chanikya Sabha (Verified Business Social)</div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">Post company news, wholesale offers &amp; local promotions</div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => navigate("/groups")}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] transition cursor-pointer"
              >
                <Users className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">City &amp; Industry Community Groups</div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">Join trade guilds, post RFQs &amp; earn trusted referrals</div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => navigate("/sites")}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] transition cursor-pointer"
              >
                <Code2 className="h-4 w-4 text-[var(--ok)] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">Embed Directly on Your External Website</div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">1-line widget linking your Store, Feed &amp; Verified badge</div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
              </button>
            </div>
          </section>
        </div>

        <div className="grid gap-4 text-start md:grid-cols-2">
          {/* Free Customer Acquisition Hook: Business Health & Domain Grader */}
          <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--gold-ink)]">Free Customer Acquisition Tool</div>
                <h2 className="font-heading text-base font-bold text-[var(--ink-primary)]">Instant Business Trust &amp; Store Grader</h2>
              </div>
              <ShieldCheck className="h-5 w-5 text-[var(--brand-gold)] shrink-0" />
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              Enter your existing website (`example.com`) to inspect SSL &amp; Registry trust, or enter your business name to launch your free store in 60 seconds.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                value={graderInput}
                onChange={(e) => setGraderInput(e.target.value)}
                placeholder="Enter shop name or domain (e.g. myshop.com)"
                className="flex-1 min-w-[180px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const val = graderInput.trim();
                  if (val.includes(".") && !val.includes(" ")) {
                    openXrayFor(val);
                  } else {
                    navigate(`/add${val ? `?name=${encodeURIComponent(val)}` : ""}`);
                  }
                }}
                className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer shrink-0"
              >
                {graderInput.includes(".") && !graderInput.includes(" ") ? "Inspect Domain →" : "Launch Free Store →"}
              </button>
            </div>
          </section>

          {/* Trending Indie Apps, Startups & Pro Showcases */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--gold-ink)]">Chanikya Launchpad</div>
                <h2 className="font-heading text-base font-bold text-[var(--ink-primary)]">Trending Indie Apps &amp; Startups</h2>
              </div>
              <button type="button" onClick={() => navigate("/showcase")} className="inline-flex items-center gap-1 text-xs font-bold text-[var(--gold-ink)] hover:underline cursor-pointer">
                <Rocket className="h-3.5 w-3.5" /> Pitch Yours Free
              </button>
            </div>
            {launches.length > 0 ? (
              <div className="space-y-1.5">
                {launches.map((l) => (
                  <button
                    key={l.handle}
                    type="button"
                    onClick={() => navigate(`/u/${l.handle}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-start hover:border-[var(--border-gold)] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--ink-primary)] truncate">{l.display_name}</div>
                      <div className="text-[11px] text-[var(--ink-muted)] truncate">{l.headline}</div>
                    </div>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-[var(--gold-ink)] shrink-0">
                      <ArrowUp className="h-3 w-3" /> {l.upvotes ?? 0}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">Showcase SaaS apps, AI tools &amp; creative studios free on Chanikya Launchpad.</p>
            )}
          </section>
        </div>

        <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-4 text-center">
          <div className="text-xs font-bold text-[var(--gold-ink)]">
            {t("benefits_zero_fee", "0% Commissions · Direct Buyer Contact · Free Websites, Circles & HD Video Calls")}
          </div>
          <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
            6 Multi-Container Storefronts · 10 Regional &amp; Global Languages · 5 Brand Font Studios · Side-by-Side Product Comparison &amp; Multi-Item RFQ Cart
          </p>
        </section>
      </div>
    </div>
  );
}
