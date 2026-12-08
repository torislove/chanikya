import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Eye,
  LayoutTemplate,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
} from "lucide-react";
import { api } from "../../api/client";
import type { BusinessCard, ChanikyaAccount, LinkedBusinessSummary } from "../../types";
import { buildOnboardingUrl } from "../../utils/onboardingPrefill";

interface MembershipWelcomeBannerProps {
  account: ChanikyaAccount | null;
  country: string;
  linkedBusinesses: LinkedBusinessSummary[];
  onNavigate: (route: string) => void;
  onOpenAuth: () => void;
}

export function MembershipWelcomeBanner({
  account,
  country,
  linkedBusinesses,
  onNavigate,
  onOpenAuth,
}: MembershipWelcomeBannerProps) {
  const [searchText, setSearchText] = useState("");
  const [searching, setSearching] = useState(false);
  const [matches, setMatches] = useState<BusinessCard[]>([]);
  const [searchedOnce, setSearchedOnce] = useState(false);

  const pendingSite = linkedBusinesses.find((b) => b.sabha_membership_status === "pending");
  const rejectedSite = linkedBusinesses.find((b) => b.sabha_membership_status === "rejected");

  const runBusinessLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    if (q.length < 2) return;
    setSearching(true);
    setSearchedOnce(true);
    try {
      const res = await api.search({
        q,
        country: country !== "ALL" ? country : undefined,
        limit: 5,
      });
      setMatches(res.cards || []);
    } catch {
      setMatches([]);
    } finally {
      setSearching(false);
    }
  };

  if (pendingSite) {
    const appliedMs = pendingSite.membership_applied_at ? Date.parse(pendingSite.membership_applied_at) : NaN;
    const hoursLeft = Number.isFinite(appliedMs)
      ? Math.max(1, Math.round(24 - (Date.now() - appliedMs) / 3_600_000))
      : 24;

    return (
      <section className="rounded-3xl border border-[var(--border-gold)] bg-gradient-to-br from-[var(--accent-soft)] via-[var(--bg-panel)] to-[var(--bg-panel)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-[11px] font-bold text-[var(--gold-ink)]">
              <Clock className="h-3.5 w-3.5" /> Free Membership Under Admin Review · Approved Within 24 Hours (~{hoursLeft}h left)
            </div>
            <h2 className="font-heading text-lg font-bold text-[var(--ink-primary)]">
              Watching Chanikya Sabha Free while {pendingSite.trade_name} finishes 24h verification
            </h2>
            <p className="max-w-2xl text-xs text-[var(--ink-secondary)]">
              Posting in Sabha unlocks automatically once Admin approves your free membership within 24 hours. Meanwhile, everything else is open right now:
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(`/b/${encodeURIComponent(pendingSite.slug)}`)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer shrink-0"
          >
            <Store className="h-3.5 w-3.5" /> Edit Your Free Website
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center gap-2">
            <Eye className="h-4 w-4 text-[var(--ok)] shrink-0" />
            <div>
              <div className="font-bold">Watch Sabha Now</div>
              <div className="text-[11px] text-[var(--ink-muted)]">Browse &amp; save live deals</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("/groups")}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center gap-2 text-left hover:border-[var(--border-gold)] cursor-pointer"
          >
            <Users className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
            <div>
              <div className="font-bold">Circles &amp; Communities</div>
              <div className="text-[11px] text-[var(--ink-muted)]">Join &amp; discuss now</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/showcase")}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center gap-2 text-left hover:border-[var(--border-gold)] cursor-pointer"
          >
            <Rocket className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
            <div>
              <div className="font-bold">Pitch &amp; Showcase</div>
              <div className="text-[11px] text-[var(--ink-muted)]">Share work &amp; apps freely</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/sites")}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center gap-2 text-left hover:border-[var(--border-gold)] cursor-pointer"
          >
            <LayoutTemplate className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
            <div>
              <div className="font-bold">6 Free Templates</div>
              <div className="text-[11px] text-[var(--ink-muted)]">Customize your free site</div>
            </div>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ok-soft)] px-3 py-1 text-[11px] font-bold text-[var(--ok)]">
            <Sparkles className="h-3.5 w-3.5" /> WATCH SABHA FREE · POST OFFERS WITH FREE CHANIKYA MEMBERSHIP
          </div>
          <h2 className="font-heading text-xl font-bold text-[var(--ink-primary)]">
            {rejectedSite
              ? `Action needed for ${rejectedSite.trade_name}: ${rejectedSite.membership_review_note || "Update proofs"}`
              : "Want to post products & offers in Chanikya Sabha? Apply Free (₹0)"}
          </h2>
          <p className="max-w-3xl text-xs leading-relaxed text-[var(--ink-secondary)]">
            Search your business below to claim &amp; apply for free membership — or fill the 60-second form. You immediately receive a{" "}
            <strong>Free Website + 6 Pro Templates</strong>. Admin approves Sabha posting within <strong>24 hours</strong> (until then, you can watch Sabha and freely join Circles, Communities, Pitch &amp; Jobs!).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!account && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-full border border-[var(--border-gold)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Just Searching? Sign in with Google
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate("/sites")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold hover:border-[var(--border-gold)] cursor-pointer"
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Free Websites &amp; Templates
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/add")}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Fill Free Membership Form
          </button>
        </div>
      </div>

      {/* Step 1: Search Your Existing Business to Claim & Apply Free */}
      <form onSubmit={runBusinessLookup} className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs">
        <Search className="h-4 w-4 text-[var(--brand-gold)] ml-1.5 shrink-0" />
        <input
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search your existing clinic, shop, or factory (e.g. Guntur Dental, Sri Krishna Bakery)…"
          className="flex-1 min-w-[220px] bg-transparent px-1 py-1 text-xs focus:outline-none"
        />
        <button
          type="submit"
          disabled={searching || searchText.trim().length < 2}
          className="rounded-full bg-[var(--accent)] px-4 py-1.5 font-bold text-[var(--accent-ink)] cursor-pointer disabled:opacity-50"
        >
          {searching ? "Finding Business…" : "Find My Business & Apply Free"}
        </button>
      </form>

      {searchedOnce && (
        <div className="space-y-2">
          {matches.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {matches.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold truncate">{m.name}</div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate">
                      {m.category_id || "Business"} · {m.city}, {m.country}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(buildOnboardingUrl({ card: m }))}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] border border-[var(--ok)]/40 px-3 py-1.5 text-[11px] font-bold text-[var(--ok)] hover:opacity-90 cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Apply Free Membership
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs">
              <span className="text-[var(--ink-muted)]">No existing match found for &ldquo;{searchText}&rdquo; — add your business in 60 seconds with your free website!</span>
              <button
                type="button"
                onClick={() => onNavigate(buildOnboardingUrl({ query: searchText, name: searchText }))}
                className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                Create &amp; Apply Free →
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
