import { ArrowRight, Sparkles, Store } from "lucide-react";
import type { WebsiteTemplateKey } from "../../types";
import { WEBSITE_TEMPLATES } from "./templateConfigs";

const TEMPLATE_IMAGES: Record<WebsiteTemplateKey, string> = {
  clinic_health: "/images/examples/dental-clinic.webp",
  industrial_b2b: "/images/examples/cnc-workshop.webp",
  retail_shop: "/images/examples/local-bakery.webp",
  pro_studio: "/images/examples/pro-portfolio.webp",
  trades_service: "/images/examples/spice-trade.webp",
  modern_classic: "/images/examples/saas-app-pitch.svg",
};

export function TemplateGallery({
  onSelectTemplate,
  compact = false,
}: {
  onSelectTemplate: (key: WebsiteTemplateKey) => void;
  compact?: boolean;
}) {
  return (
    <section className="rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--brand-gold)]">
            <Sparkles className="h-3.5 w-3.5" /> Free Website &amp; Showcase Templates
          </div>
          <h2 className="mt-0.5 font-heading text-lg font-bold">
            Pick a Free Website Template (₹0 Forever · Ready in 60s)
          </h2>
          <p className="text-xs text-[var(--ink-muted)]">
            Every business, clinic &amp; professional gets a free hosted website, WhatsApp Quote Cart, 50-photo gallery &amp; instant customization.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ok)]/40 bg-[var(--ok-soft)] px-3 py-1 text-[11px] font-bold text-[var(--ok)]">
          <Store className="h-3.5 w-3.5" /> All 6 Templates Included Free
        </span>
      </div>

      <div className={`grid gap-3 ${compact ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
        {WEBSITE_TEMPLATES.map((tpl) => (
          <div
            key={tpl.key}
            className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] transition hover:border-[var(--border-gold)]"
          >
            <div>
              <div className="relative overflow-hidden border-b border-[var(--border-subtle)]">
                <img
                  src={TEMPLATE_IMAGES[tpl.key]}
                  alt={tpl.name}
                  loading="lazy"
                  className="aspect-video w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute left-2.5 top-2.5 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-bold text-amber-300 backdrop-blur-sm">
                  {tpl.heroBadge}
                </span>
              </div>
              <div className="p-3.5 space-y-1">
                <div className="font-heading text-sm font-bold text-[var(--ink-primary)]">{tpl.name}</div>
                <p className="text-[11px] text-[var(--ink-muted)] line-clamp-2">{tpl.bestFor}</p>
                {!compact && (
                  <p className="text-[11px] text-[var(--ink-secondary)] pt-0.5">{tpl.accentNote}</p>
                )}
              </div>
            </div>
            <div className="px-3.5 pb-3.5">
              <button
                type="button"
                onClick={() => onSelectTemplate(tpl.key)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-bold text-[var(--gold-ink)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] transition cursor-pointer"
              >
                Use Free {tpl.shortLabel} Template <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
