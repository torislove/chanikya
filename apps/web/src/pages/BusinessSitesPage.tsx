import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Globe, MapPin, Plus, Store } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";
import { BrowseStatus } from "../components/BrowseStatus";
import { TemplateGallery } from "../components/site/TemplateGallery";
import { useBrowseResults } from "../api/useBrowseResults";

const BUSINESS_TYPES = [
  { id: "", label: "All Businesses & Professionals" },
  { id: "manufacturer", label: "Manufacturer" },
  { id: "wholesaler_b2b", label: "Wholesaler / B2B" },
  { id: "retail_b2c", label: "Retail / Local Shop" },
  { id: "service_provider", label: "Service Provider" },
  { id: "exporter_importer", label: "Exporter / Importer" },
  { id: "contractor", label: "Contractor / Agency" },
  { id: "professional", label: "Independent Professional" },
  { id: "freelancer", label: "Freelancer / Consultant" },
];

export function BusinessSitesPage() {
  const { t } = useTranslation();
  const { activeTab, country, navigate } = useAppState();
  const params = useMemo(() => new URLSearchParams(activeTab.route.split("?")[1] || ""), [activeTab.route]);

  const [q, setQ] = useState(params.get("q") || "");
  const [btype, setBtype] = useState("");

  const loadSites = useCallback(async (signal: AbortSignal) => {
    const response = await api.listSites({
      q: q.trim() || undefined,
      country: country !== "ALL" ? country : undefined,
      business_type: btype || undefined,
    }, signal);
    return response.sites;
  }, [q, country, btype]);
  const { result, reload } = useBrowseResults(loadSites);

  useEffect(() => {
    setQ(params.get("q") || "");
    if (params.get("create") === "1") {
      navigate("/add?source=sites");
    }
  }, [params, navigate]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-gold)]">
            <Store className="h-4 w-4" /> Free Hosted Websites &amp; Online Storefronts
          </div>
          <h1 className="mt-1 font-heading text-2xl font-bold">
            {t("sites_hero_title", "Free Business Websites & Online Stores")}
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            {t("sites_hero_explain", "Every business gets a free page with WhatsApp quote cart, photos & product import.")}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Get a fast hosted website, online catalog, direct WhatsApp/B2B quote buttons, and an embeddable widget for your external site.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/add?source=sites")}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Build Free Website &amp; Store
        </button>
      </div>

      <TemplateGallery
        compact
        onSelectTemplate={(key) => navigate(`/add?template=${encodeURIComponent(key)}`)}
      />

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && reload()}
          aria-label="Search business websites"
          maxLength={120}
          placeholder="Search businesses, professionals, cities, or categories…"
          className="flex-1 min-w-[200px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
        />
        <select
          aria-label="Business type"
          value={btype}
          onChange={(e) => setBtype(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
        >
          {BUSINESS_TYPES.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
        <button type="button" onClick={reload} className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium cursor-pointer">
          Filter
        </button>
      </div>

      {/* Hosted Business Websites Grid */}
      {result.status === "loading" ? (
        <BrowseStatus message="Loading hosted business websites…" />
      ) : result.status === "error" ? (
        <BrowseStatus message="Business websites could not be loaded." retry={reload} />
      ) : result.items.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((site) => (
            <article
              key={site.slug}
              onClick={() => navigate(`/b/${site.slug}`)}
              className="relative flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 hover:border-[var(--border-gold)] transition"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-heading text-base font-bold text-[var(--ink-primary)]">{site.trade_name}</h3>
                    <div className="text-[11px] font-medium text-[var(--brand-gold)] capitalize">
                      {site.business_type.replaceAll("_", " ")} · {site.category}
                    </div>
                  </div>
                  <VerificationBadge level={site.verification_level} />
                </div>

                {site.tagline && <p className="text-xs text-[var(--ink-secondary)] line-clamp-2">{site.tagline}</p>}

                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
                    {[site.suburb, site.city, formatCountry(site.country)].filter(Boolean).join(", ")}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                <span className="inline-flex items-center gap-1 text-[var(--ink-muted)]">
                  <Globe className="h-3.5 w-3.5" /> {site.item_count || 0} products · {site.post_count || 0} posts
                </span>
                <a href={`#/b/${encodeURIComponent(site.slug)}`}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    navigate(`/b/${encodeURIComponent(site.slug)}`);
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--brand-gold)] hover:underline after:absolute after:inset-0"
                  aria-label={`Open website for ${site.trade_name}`}
                >
                  Open Website <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--ink-muted)]">
          No business websites match yet. Click <strong>Build Free Website &amp; Store</strong> to publish yours in 60 seconds.
        </div>
      )}
    </div>
  );
}
