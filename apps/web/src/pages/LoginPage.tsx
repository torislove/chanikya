import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Landmark,
  LogOut,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  UserCheck,
} from "lucide-react";
import { api } from "../api/client";
import { pitchesApi } from "../api/pitchesAndPrefill";
import { AuthCard } from "../components/auth/AuthCard";
import { useAppState } from "../context/AppStateContext";
import type { ChanikyaAccount, LinkedBusinessSummary } from "../types";
import type { PrefillMatchItem } from "../types/startupInvestors";
import { buildOnboardingUrl } from "../utils/onboardingPrefill";

export function LoginPage() {
  const { activeTab, country, navigate } = useAppState();
  const [account, setAccount] = useState<ChanikyaAccount | null>(null);
  const [linked, setLinked] = useState<LinkedBusinessSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [bizSearch, setBizSearch] = useState("");
  const [bizCity, setBizCity] = useState("Guntur");
  const [matches, setMatches] = useState<PrefillMatchItem[]>([]);
  const [searchingScraper, setSearchingScraper] = useState(false);

  const nextRoute = new URLSearchParams(activeTab.route.split("?")[1] || "").get("next") || "";

  const loadAccount = () => {
    setLoading(true);
    api
      .authMe()
      .then((res) => {
        setAccount(res.account);
        setLinked(res.linked_businesses || []);
      })
      .catch(() => {
        setAccount(null);
        setLinked([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAccount();
    window.addEventListener("chanikya:auth-changed", loadAccount);
    return () => window.removeEventListener("chanikya:auth-changed", loadAccount);
  }, []);

  const handleLogout = async () => {
    await api.logoutAccount().catch(() => undefined);
    setAccount(null);
    setLinked([]);
    window.dispatchEvent(new Event("chanikya:auth-changed"));
  };

  const runPostLoginScraper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bizSearch.trim().length < 2) return;
    setSearchingScraper(true);
    try {
      const res = await pitchesApi.prefillMatch({
        name: bizSearch.trim(),
        city: bizCity.trim() || undefined,
        country: country !== "ALL" ? country : "IN",
      });
      setMatches(res.matches || []);
    } finally {
      setSearchingScraper(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-10">
      <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] items-start">
        <section className="space-y-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--gold-ink)]">
            <ShieldCheck className="h-3.5 w-3.5" /> Chanikya Verified Account
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold leading-tight text-[var(--ink-primary)]">
            One account for direct trade, free storefronts &amp; startup pitches.
          </h1>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            Sign in seamlessly with <strong className="text-[var(--ink-primary)]">Google</strong>, Gmail OTP, or your verified business mobile number.
            Shops, solo professionals, startups (₹200 pitch), and Angel Investors all connect directly with zero middlemen.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { title: "1-Tap Google Sign-In", desc: "Verify with Gmail Workspace or mobile OTP in seconds." },
              { title: "Scraper-Powered Onboarding", desc: "Auto-fetch your trade address, phone & GPS coordinates right after login." },
              { title: "₹200 Startup Pitches & Angels", desc: "Launch verified startup pitches or enroll as an Angel Investor free." },
              { title: "Multi-Device Vault", desc: "Sync saved suppliers, clinics, startups & notes across web & mobile." },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink-primary)]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
                  {item.title}
                </div>
                <p className="text-xs text-[var(--ink-muted)]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          {loading ? (
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--ink-muted)]">
              Checking account session…
            </div>
          ) : account ? (
            <div className="rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-6 space-y-5 shadow-xl">
              <div className="flex items-center gap-3.5">
                {account.avatar_url ? (
                  <img
                    src={account.avatar_url}
                    alt={account.display_name}
                    className="h-14 w-14 rounded-2xl object-cover border border-[var(--border-gold)]"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--gold-ink)] border border-[var(--border-gold)]">
                    <UserCheck className="h-6 w-6" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-base font-bold text-[var(--ink-primary)] truncate">{account.display_name}</div>
                  <div className="text-xs text-[var(--ink-muted)] truncate">
                    {account.email || account.contact_target} ·{" "}
                    <span className="capitalize font-semibold text-[var(--brand-gold)]">{account.role_type}</span>
                  </div>
                </div>
              </div>

              {/* Post-Login Smart Scraper Onboarding Match */}
              <form onSubmit={runPostLoginScraper} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2.5 text-xs">
                <div className="font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Post-Login Scraper Auto-Onboard
                </div>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Enter your shop, clinic, factory, or trade name to pull details from our directory &amp; scraper into `/add` in 1 tap:
                </p>
                <div className="grid gap-2 sm:grid-cols-[1.2fr_0.9fr_auto]">
                  <input
                    value={bizSearch}
                    onChange={(e) => setBizSearch(e.target.value)}
                    placeholder="Business / Practice Name…"
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2"
                  />
                  <input
                    value={bizCity}
                    onChange={(e) => setBizCity(e.target.value)}
                    placeholder="City"
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2"
                  />
                  <button
                    type="submit"
                    disabled={searchingScraper}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--accent)] px-3.5 py-2 font-bold text-[var(--accent-ink)] cursor-pointer disabled:opacity-50"
                  >
                    <Search className="h-3.5 w-3.5" /> {searchingScraper ? "Scanning…" : "Match"}
                  </button>
                </div>
                {matches.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {matches.map((m, idx) => (
                      <button
                        key={`${m.name}-${idx}`}
                        type="button"
                        onClick={() =>
                          navigate(
                            buildOnboardingUrl({
                              name: m.name,
                              category: m.category,
                              city: m.city,
                              country: m.country,
                              archetype: account.role_type === "professional" ? "freelancer_pro" : "business",
                            }) + (m.phone ? `&phone=${encodeURIComponent(m.phone)}` : "") + (m.website ? `&website=${encodeURIComponent(m.website)}` : ""),
                          )
                        }
                        className="w-full text-left rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-2 hover:opacity-90 cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--ink-primary)] truncate">{m.name}</div>
                          <div className="text-[11px] text-[var(--ink-muted)] truncate">
                            {m.category || "Business"} · {m.city} · {m.source === "live_scraper" ? "Live Scraper Match" : "Verified Index"}
                          </div>
                        </div>
                        <span className="font-semibold text-[var(--gold-ink)] shrink-0">Auto-Fill →</span>
                      </button>
                    ))}
                  </div>
                )}
              </form>

              {linked.length > 0 && (
                <div className="space-y-1.5 text-xs">
                  <div className="font-bold text-[var(--ink-primary)]">Your Linked Storefronts ({linked.length})</div>
                  {linked.slice(0, 3).map((s) => (
                    <button
                      key={s.slug}
                      type="button"
                      onClick={() => navigate(`/b/${s.slug}`)}
                      className="w-full flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 hover:border-[var(--border-gold)] cursor-pointer"
                    >
                      <span className="font-semibold truncate">{s.trade_name} ({s.city})</span>
                      <span className="text-[11px] capitalize text-[var(--brand-gold)]">{s.sabha_membership_status || "approved"}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => navigate("/add")}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-3 text-xs font-semibold text-[var(--gold-ink)] cursor-pointer hover:opacity-90"
                >
                  <span className="inline-flex items-center gap-1.5"><Store className="h-4 w-4" /> Free Storefront</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/showcase")}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer hover:border-[var(--border-gold)]"
                >
                  <span className="inline-flex items-center gap-1.5"><Rocket className="h-4 w-4 text-[var(--brand-gold)]" /> ₹200 Startup Pitch</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/investors")}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer hover:border-[var(--border-gold)]"
                >
                  <span className="inline-flex items-center gap-1.5"><Landmark className="h-4 w-4 text-[var(--brand-gold)]" /> Angel Investors</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/vault")}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer hover:border-[var(--border-gold)]"
                >
                  <span className="inline-flex items-center gap-1.5"><Bookmark className="h-4 w-4 text-[var(--brand-gold)]" /> Saved Vault</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                <a
                  href="/admin/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-gold)] hover:underline"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Open Admin Workbench
                </a>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-4 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:border-[var(--bad)] hover:text-[var(--bad)] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </button>
              </div>
            </div>
          ) : (
            <AuthCard
              onSuccess={(acc) => {
                setAccount(acc);
                if (nextRoute && nextRoute.startsWith("/")) {
                  navigate(nextRoute);
                } else if (acc.role_type === "startup" || acc.role_type === "investor") {
                  navigate(acc.role_type === "investor" ? "/investors" : "/showcase");
                }
              }}
            />
          )}
        </section>
      </div>
    </div>
  );
}
