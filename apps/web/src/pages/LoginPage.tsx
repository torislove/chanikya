import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  LogOut,
  ShieldCheck,
  Sparkles,
  Store,
  UserCheck,
} from "lucide-react";
import { api } from "../api/client";
import { AuthCard } from "../components/auth/AuthCard";
import { useAppState } from "../context/AppStateContext";
import type { ChanikyaAccount } from "../types";

export function LoginPage() {
  const { activeTab, navigate } = useAppState();
  const [account, setAccount] = useState<ChanikyaAccount | null>(null);
  const [loading, setLoading] = useState(true);

  const nextRoute = new URLSearchParams(activeTab.route.split("?")[1] || "").get("next") || "";

  const loadAccount = () => {
    setLoading(true);
    api
      .authMe()
      .then((res) => setAccount(res.account))
      .catch(() => setAccount(null))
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
    window.dispatchEvent(new Event("chanikya:auth-changed"));
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-10">
      <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] items-start">
        <section className="space-y-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--gold-ink)]">
            <ShieldCheck className="h-3.5 w-3.5" /> Chanikya Verified Account
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold leading-tight text-[var(--ink-primary)]">
            One account for direct trade, free storefronts &amp; verified Sabha.
          </h1>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            Sign in seamlessly with <strong className="text-[var(--ink-primary)]">Google</strong>, Gmail OTP, or your verified business mobile number.
            Searching businesses, phone numbers, and directories always stays free without any account gate.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { title: "1-Tap Google Sign-In", desc: "Connect your verified Gmail or Workspace account cleanly in seconds." },
              { title: "Free Website & Storefront", desc: "Claim or publish your business website, GSTIN, Labour Licence & 50 photos." },
              { title: "24h Sabha Membership", desc: "Free offer & B2B posts verified within 24 hours with zero commission." },
              { title: "Multi-Device Vault", desc: "Sync saved suppliers, hospitals, and notes across desktop & mobile." },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-1"
              >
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
                  <div className="text-base font-bold text-[var(--ink-primary)] truncate">
                    {account.display_name}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)] truncate">
                    {account.email || account.contact_target} ·{" "}
                    <span className="capitalize font-semibold text-[var(--brand-gold)]">{account.role_type}</span>
                  </div>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => navigate("/add")}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-3 text-xs font-semibold text-[var(--gold-ink)] cursor-pointer hover:opacity-90"
                >
                  <span className="inline-flex items-center gap-1.5"><Store className="h-4 w-4" /> My Free Storefront</span>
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
                }
              }}
            />
          )}
        </section>
      </div>
    </div>
  );
}
