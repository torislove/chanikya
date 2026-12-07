import { useState } from "react";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Code2,
  Download,
  MapPin,
  Megaphone,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Store,
  Sparkles,
  Users,
} from "lucide-react";
import { useAppState } from "../context/AppStateContext";
import { ModeBarAboveSearch } from "../components/ModeBarAboveSearch";
import type { SearchScope } from "../types";

const QUICK_CATEGORIES = [
  { label: "Dentists in Guntur", q: "dentists in guntur" },
  { label: "Dentists in Bengaluru", q: "dentists in bengaluru" },
  { label: "CNC & Manufacturing", q: "cnc machining pune" },
  { label: "Guntur Spices & Exports", q: "spices guntur" },
  { label: "Chartered Accountants", q: "chartered accountant" },
  { label: "Chanikya Sabha", route: "/feed" },
  { label: "Community Groups", route: "/groups" },
];

export function HomePage() {
  const { navigate, setXrayOpen, setBuddhiOpen, addRecentSearch, userLocation } = useAppState();
  const [query, setQuery] = useState("");

  const handleSearchSubmit = (text: string, scope: SearchScope) => {
    const q = text.trim();
    const locSuffix = userLocation ? `&lat=${userLocation.lat}&lon=${userLocation.lon}&radius_m=25000` : "";
    if (!q) {
      navigate(`/search${userLocation ? `?lat=${userLocation.lat}&lon=${userLocation.lon}&radius_m=25000` : ""}`);
      return;
    }
    navigate(`/omni?q=${encodeURIComponent(q)}&scope=${scope}${locSuffix}`);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-56px)] max-w-5xl flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-full space-y-7">
        {/* 100% Pure Gold Ultra-Sharp Transparent Chanikya Emblem + Gold Brand Lockup */}
        <div className="space-y-3">
          <img
            src="/brand/chanikya-emblem.svg"
            alt="Chanikya Business Browser"
            className="mx-auto h-32 w-32 sm:h-36 sm:w-36 object-contain"
          />
          <div className="space-y-1.5">
            <h1 className="chanikya-gold-text font-heading text-4xl sm:text-5xl font-bold tracking-tight">
              Chanikya
            </h1>
            <p className="mx-auto max-w-xl text-sm text-[var(--ink-muted)]">
              Find businesses, products, jobs, and suppliers. Create a free listing or connect with businesses on Chanikya Sabha.
            </p>
          </div>
        </div>

        {/* True Google-Grade Centered Pill Search Bar */}
        <div className="space-y-4">
          <ModeBarAboveSearch query={query} onQueryChange={setQuery} onSubmit={handleSearchSubmit} autoFocus />

          {/* Two Clean Google-Style Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (query.trim()) addRecentSearch(query.trim());
                handleSearchSubmit(query, "all");
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-2.5 text-xs font-semibold text-[var(--accent-ink)] shadow-xs hover:opacity-90 transition cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search Chanikya</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/add")}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-gold)] bg-[var(--bg-panel)] px-6 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--accent-soft)] transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
              <span>Promote Your Business or Profession (Free)</span>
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
      </div>
    </div>
  );
}
