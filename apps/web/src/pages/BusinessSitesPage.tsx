import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, CheckCircle2, Globe, MapPin, Plus, ShieldCheck, Store, X } from "lucide-react";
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
  const [showBuilder, setShowBuilder] = useState(params.get("create") === "1");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
    if (params.get("create") === "1") setShowBuilder(true);
  }, [params]);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const fd = new FormData(e.currentTarget);
    const payments = String(fd.get("payment_methods") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const hours = String(fd.get("hours") || "").trim();
    try {
      const res = await api.createSite({
        slug: String(fd.get("slug") || "").trim().toLowerCase(),
        trade_name: String(fd.get("trade_name") || "").trim(),
        legal_name: String(fd.get("legal_name") || "").trim() || null,
        business_type: String(fd.get("business_type") || "service_provider"),
        category: String(fd.get("category") || "General Business").trim(),
        tagline: String(fd.get("tagline") || "").trim() || null,
        about: String(fd.get("about") || "").trim() || null,
        year_established: fd.get("year_established") ? Number(fd.get("year_established")) : null,
        team_size: String(fd.get("team_size") || "").trim() || null,
        country: String(fd.get("country") || "IN").trim().toUpperCase(),
        city: String(fd.get("city") || "").trim(),
        suburb: String(fd.get("suburb") || "").trim() || null,
        postcode: String(fd.get("postcode") || "").trim() || null,
        address_line: String(fd.get("address_line") || "").trim() || null,
        phone: String(fd.get("phone") || "").trim() || null,
        whatsapp: String(fd.get("whatsapp") || "").trim() || null,
        email: String(fd.get("email") || "").trim() || null,
        external_website: String(fd.get("external_website") || "").trim() || null,
        registry_authority: String(fd.get("registry_authority") || "").trim() || null,
        registry_id: String(fd.get("registry_id") || "").trim() || null,
        operating_hours: hours ? { hours } : {},
        payment_methods: payments,
        genuineness_accepted: fd.get("genuineness_accepted") === "on",
      });
      setShowBuilder(false);
      navigate(`/b/${res.site.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create business website.");
    } finally {
      setSubmitting(false);
    }
  };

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
          onClick={() => setShowBuilder(!showBuilder)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 cursor-pointer"
        >
          {showBuilder ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showBuilder ? "Close Builder" : "Build Free Website & Store"}
        </button>
      </div>

      {!showBuilder && (
        <TemplateGallery
          compact
          onSelectTemplate={(key) => navigate(`/add?template=${encodeURIComponent(key)}`)}
        />
      )}

      {/* Create Free Business / Professional Website Form */}
      {showBuilder && (
        <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="font-heading text-base font-bold">Create Your Genuine Business or Professional Website</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Open to all shops, factories, wholesalers, exporters, clinics, agencies, independent professionals &amp; freelancers worldwide. Never enter PAN, Aadhaar, SSN, or bank details.
            </p>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input name="trade_name" required minLength={2} placeholder="Business or Professional Name *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="slug" required minLength={3} maxLength={49} placeholder="Website URL slug (e.g. apex-solar-pune) *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-mono-tabular" />
              <select name="business_type" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                {BUSINESS_TYPES.slice(1).map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
              <input name="category" required placeholder="Category / Specialty (e.g. Packaging, CA, Solar) *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="legal_name" placeholder="Legal / Registered Name (optional)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="tagline" placeholder="Short headline (what you sell or offer)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="country" required maxLength={2} defaultValue={country === "ALL" ? "IN" : country} placeholder="Country (IN, US, GB, AE) *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs uppercase" />
              <input name="city" required placeholder="City *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="suburb" placeholder="Area / Suburb" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="phone" placeholder="Direct Phone (+91...)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="whatsapp" placeholder="WhatsApp Number (+91...)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="email" type="email" placeholder="Business Email" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="external_website" placeholder="Existing Website URL (optional)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="registry_authority" placeholder="Public Registry (GSTIN, EIN, Companies House)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="registry_id" placeholder="Public Registry Number (optional)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="hours" placeholder="Operating Hours (e.g. Mon-Sat 9:00-19:00)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="payment_methods" placeholder="Payments (UPI, Cards, Wire, Invoice)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="year_established" type="number" min={1850} max={2030} placeholder="Year Established" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            </div>

            <textarea name="about" rows={3} placeholder="Describe your business, products, services, capabilities, and service locations…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />

            {/* Mandatory Genuineness Declaration */}
            <label className="flex items-start gap-3 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-3.5 text-xs cursor-pointer">
              <input type="checkbox" name="genuineness_accepted" required className="mt-0.5 accent-[var(--accent)]" />
              <div className="space-y-0.5">
                <div className="font-semibold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[var(--brand-gold)]" /> Mandatory Genuineness Declaration (Required)
                </div>
                <p className="text-[var(--ink-secondary)]">
                  I certify that this business or professional practice is genuine and legally active, all contact details, pricing, and public registrations are accurate, and I will never publish fraudulent, misleading, or prohibited content on Chanikya.
                </p>
              </div>
            </label>

            {error && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-xs text-[var(--bad)]">{error}</div>}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-6 py-2.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? "Publishing Website…" : "Accept Declaration & Publish Free Website"}
            </button>
          </form>
        </section>
      )}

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
