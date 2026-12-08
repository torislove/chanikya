import { Download, LogIn, Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { useAppState } from "../context/AppStateContext";

export function SiteFooter() {
  const { navigate } = useAppState();

  return (
    <footer className="mt-12 border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)]">
      <div className="mx-auto max-w-[92rem] px-4 sm:px-6 py-10 space-y-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* 1. Brand & Core Moto */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <img src="/brand/chanikya-emblem.svg" alt="Chanikya" className="h-9 w-9 shrink-0" />
              <div>
                <div className="chanikya-gold-text font-heading text-base font-bold leading-none">
                  Chanikya
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)] mt-1">
                  100% Pure Business Engine
                </div>
              </div>
            </button>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Verified local shops, factories, clinics, direct owner numbers, free websites, and press releases — built cleanly with zero middlemen and zero personal tracking.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--gold-ink)]">
              <ShieldCheck className="h-3.5 w-3.5" /> Zero AI Slop · Privacy-First
            </div>
          </div>

          {/* 2. Explore Directory */}
          <div className="space-y-2.5 text-xs">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
              Explore Directory
            </h3>
            <ul className="space-y-1.5 text-[var(--ink-muted)]">
              {[
                ["/search", "Find Verified Businesses"],
                ["/categories", "34 Umbrellas & 434+ Trades"],
                ["/sites", "Free Business Websites"],
                ["/feed", "Sabha Free Offers & Trade"],
                ["/varta", "Chanikya Vārtā Newsroom"],
              ].map(([route, label]) => (
                <li key={route}>
                  <button
                    type="button"
                    onClick={() => navigate(route)}
                    className="hover:text-[var(--brand-gold)] transition cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* 3. Platform & Downloads */}
          <div className="space-y-2.5 text-xs">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
              Apps, Account &amp; Tools
            </h3>
            <ul className="space-y-1.5 text-[var(--ink-muted)]">
              <li>
                <button type="button" onClick={() => navigate("/add")} className="font-semibold text-[var(--gold-ink)] hover:underline cursor-pointer">
                  + Create Free Website &amp; Store
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate("/downloads")} className="inline-flex items-center gap-1 hover:text-[var(--brand-gold)] cursor-pointer">
                  <Download className="h-3 w-3" /> Downloads &amp; Install App
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate("/login")} className="inline-flex items-center gap-1 hover:text-[var(--brand-gold)] cursor-pointer">
                  <LogIn className="h-3 w-3" /> Sign In (Google / OTP)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate("/showcase")} className="hover:text-[var(--brand-gold)] cursor-pointer">
                  ₹200 Startup Pitches &amp; Apps
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate("/investors")} className="hover:text-[var(--brand-gold)] cursor-pointer">
                  Angel Investors &amp; VCs
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate("/groups")} className="hover:text-[var(--brand-gold)] cursor-pointer">
                  Trade Circles &amp; Groups
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate("/jobs")} className="hover:text-[var(--brand-gold)] cursor-pointer">
                  Jobs &amp; Open Bounties
                </button>
              </li>
            </ul>
          </div>

          {/* 4. Contact, Policy & Admin */}
          <div className="space-y-2.5 text-xs">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
              Contact, Trust &amp; Admin
            </h3>
            <div className="space-y-2 text-[var(--ink-muted)]">
              <a
                href="mailto:manojkadiyala8@gmail.com"
                className="flex items-center gap-1.5 hover:text-[var(--brand-gold)] transition"
              >
                <Mail className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
                manojkadiyala8@gmail.com
              </a>
              <button
                type="button"
                onClick={() => navigate("/contact")}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--gold-ink)] hover:opacity-90 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Open Contact &amp; Help Desk
              </button>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px] text-[var(--ink-muted)]">
              <a href="/varta/about" target="_blank" rel="noreferrer" className="hover:text-[var(--brand-gold)] underline">
                About Vārtā
              </a>
              <a href="/varta/editorial-policy" target="_blank" rel="noreferrer" className="hover:text-[var(--brand-gold)] underline">
                Editorial Policy
              </a>
              <a href="/varta/rss.xml" target="_blank" rel="noreferrer" className="hover:text-[var(--brand-gold)] underline">
                RSS 2.0
              </a>
              <a href="/admin/" target="_blank" rel="noreferrer" className="font-semibold text-[var(--brand-gold)] hover:underline">
                Admin Panel →
              </a>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-5 text-[11px] text-[var(--ink-muted)]">
          <span>
            © {new Date().getFullYear()} Chanikya Business Browser · Direct Trade, Legal Compliance &amp; Free Websites
          </span>
          <span>
            IN · US · UK · AU · AE + 11 Global Market Taxonomies
          </span>
        </div>
      </div>
    </footer>
  );
}
