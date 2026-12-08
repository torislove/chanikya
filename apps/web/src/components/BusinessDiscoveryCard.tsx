import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Globe2,
  MessageCircle,
  Phone,
  PlusCircle,
  ShieldCheck,
  Star,
} from "lucide-react";
import type { BusinessCard } from "../types";
import {
  TrustBadge,
  VerificationBadge,
  contactHref,
  formatCountry,
  formatDistance,
  formatFreshness,
} from "./Badges";

export type CommerceLane = "all" | "b2c" | "b2b" | "pro";

const B2B_HINT_RE = /\b(lab|labs|supplier|suppliers|wholesale|wholesaler|manufacturer|manufacturing|distributor|distributors|dealer|dealers|traders|enterprises|industries|factory|machining|packaging|exporter|export|b2b|surgical|equipments?|Agency|agencies|chemicals)\b/i;

export function inferCommerceLane(card: BusinessCard): "b2b" | "b2c" | "pro" {
  if (card.kind === "practitioner" || /^dr\.?\s+/i.test(card.name)) return "pro";
  const probe = `${card.name} ${card.category_id || ""} ${card.description_owner || ""}`;
  if (B2B_HINT_RE.test(probe)) return "b2b";
  return "b2c";
}

export function ChanikyaZoneLoader({ status }: { status: string | null }) {
  if (!status) return null;
  return (
    <div className="glass-liquid rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] px-4 py-2.5 text-xs text-[var(--ink-primary)] flex items-center gap-3">
      <img
        src="/brand/chanikya-loader.svg"
        alt="Chanikya"
        className="h-6 w-6 shrink-0 animate-spin"
        style={{ animationDuration: "2.4s" }}
      />
      <span className="font-medium truncate">{status}</span>
    </div>
  );
}

export function CommerceLaneBar({
  lane,
  onLaneChange,
  counts,
  verifiedOnly,
  onToggleVerifiedOnly,
}: {
  lane: CommerceLane;
  onLaneChange: (next: CommerceLane) => void;
  counts: { all: number; b2c: number; b2b: number; pro: number };
  verifiedOnly: boolean;
  onToggleVerifiedOnly: () => void;
}) {
  const { t } = useTranslation();
  const pills: Array<{ id: CommerceLane; label: string; count: number }> = [
    { id: "all", label: t("lane_all"), count: counts.all },
    { id: "b2c", label: t("lane_b2c"), count: counts.b2c },
    { id: "b2b", label: t("lane_b2b"), count: counts.b2b },
    { id: "pro", label: t("lane_pro"), count: counts.pro },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {pills.map((p) => {
        const active = lane === p.id;
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={active}
            onClick={() => onLaneChange(p.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition cursor-pointer ${
              active
                ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold shadow-sm"
                : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
            }`}
          >
            <span>{p.label}</span>
            <span className="font-mono-tabular text-[10px] opacity-80">({p.count})</span>
          </button>
        );
      })}
      <button
        type="button"
        aria-pressed={verifiedOnly}
        onClick={onToggleVerifiedOnly}
        className={`ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1.5 font-medium transition cursor-pointer ${
          verifiedOnly
            ? "border border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)] font-semibold"
            : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
        }`}
      >
        <ShieldCheck className="h-3.5 w-3.5" /> {t("lane_direct_only")}
      </button>
    </div>
  );
}

export function PaginationBar({
  page,
  totalItems,
  pageSize,
  showingAll,
  onPageChange,
  onToggleShowAll,
}: {
  page: number;
  totalItems: number;
  pageSize: number;
  showingAll?: boolean;
  onPageChange: (nextPage: number) => void;
  onToggleShowAll?: () => void;
}) {
  const { t } = useTranslation();
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize && !showingAll) return null;

  const startItem = showingAll ? 1 : (page - 1) * pageSize + 1;
  const endItem = showingAll ? totalItems : Math.min(totalItems, page * pageSize);

  const pageNumbers: number[] = [];
  const startPage = Math.max(1, page - 2);
  const endPage = Math.min(totalPages, startPage + 4);
  for (let p = startPage; p <= endPage; p++) pageNumbers.push(p);

  return (
    <nav
      aria-label="Results pagination"
      className="glass-liquid flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-3 text-xs"
    >
      <div className="text-[var(--ink-muted)] font-mono-tabular">
        Showing <strong className="text-[var(--ink-primary)]">{startItem}–{endItem}</strong> of{" "}
        <strong className="text-[var(--ink-primary)]">{totalItems}</strong> listings
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {!showingAll && totalPages > 1 && (
          <>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 font-medium hover:border-[var(--border-gold)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> {t("btn_prev")}
            </button>
            {startPage > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => onPageChange(1)}
                  className="h-7 min-w-7 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono-tabular hover:border-[var(--border-gold)] cursor-pointer"
                >
                  1
                </button>
                {startPage > 2 && <span className="px-1 text-[var(--ink-muted)]">…</span>}
              </>
            )}
            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                aria-current={num === page ? "page" : undefined}
                onClick={() => onPageChange(num)}
                className={`h-7 min-w-7 rounded-full px-2.5 font-mono-tabular font-semibold cursor-pointer ${
                  num === page
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-gold)]"
                }`}
              >
                {num}
              </button>
            ))}
            {endPage < totalPages && (
              <>
                {endPage < totalPages - 1 && <span className="px-1 text-[var(--ink-muted)]">…</span>}
                <button
                  type="button"
                  onClick={() => onPageChange(totalPages)}
                  className="h-7 min-w-7 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono-tabular hover:border-[var(--border-gold)] cursor-pointer"
                >
                  {totalPages}
                </button>
              </>
            )}
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 font-medium hover:border-[var(--border-gold)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              {t("btn_next")} <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </>
        )}
        {onToggleShowAll && (
          <button
            type="button"
            onClick={onToggleShowAll}
            className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 font-semibold text-[var(--gold-ink)] hover:opacity-90 cursor-pointer"
          >
            {showingAll ? `Paginate (${pageSize}/page)` : `${t("btn_view_all")} (${totalItems})`}
          </button>
        )}
      </div>
    </nav>
  );
}

interface CardProps {
  card: BusinessCard;
  selected: boolean;
  saved: boolean;
  onSelect: () => void;
  onOpenDetails: () => void;
  onToggleSave: () => void;
  onOpenXray?: (host: string) => void;
  onClaimBusiness?: (card: BusinessCard) => void;
}

export function BusinessDiscoveryCard({
  card,
  selected,
  saved,
  onSelect,
  onOpenDetails,
  onToggleSave,
  onOpenXray,
  onClaimBusiness,
}: CardProps) {
  const { t } = useTranslation();
  const [imgFailed, setImgFailed] = useState(false);
  const fresh = formatFreshness(card.freshness_days);
  const lane = inferCommerceLane(card);
  const phoneHref = contactHref(card.primary_contact_type, card.primary_contact);
  const waNumber =
    card.primary_contact && (card.primary_contact_type === "phone" || card.primary_contact_type === "whatsapp")
      ? card.primary_contact.replace(/[^0-9]/g, "")
      : "";
  const waHref = waNumber ? `https://wa.me/${waNumber}` : null;
  const quoteHref = waNumber
    ? `https://wa.me/${waNumber}?text=${encodeURIComponent(`Hi ${card.name}, requesting a B2B quote & catalog via Chanikya.`)}`
    : null;

  const initials = card.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "C";

  return (
    <article
      onMouseEnter={onSelect}
      className={`glass-liquid flex flex-col justify-between gap-2.5 rounded-2xl border p-4 transition ${
        selected
          ? "border-[var(--border-gold)] bg-[var(--bg-elevated)]/85 shadow-sm"
          : "border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-gold)]"
      }`}
    >
      <div className="space-y-2">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onOpenDetails}
            className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-center cursor-pointer"
            aria-label={`View ${card.name}`}
          >
            {card.photo_url && !imgFailed ? (
              <img
                src={card.photo_url}
                alt={card.name}
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[var(--accent-soft)] text-sm font-bold text-[var(--gold-ink)]">
                {initials}
              </div>
            )}
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={onOpenDetails}
                className="text-left font-heading text-sm font-bold text-[var(--ink-primary)] hover:underline cursor-pointer line-clamp-2"
              >
                {card.name}
              </button>
              <VerificationBadge level={card.verification_level} />
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--ink-muted)]">
              <span>{[card.suburb, card.city, formatCountry(card.country)].filter(Boolean).join(", ")}</span>
              {card.distance_m != null && (
                <span className="font-mono-tabular">· {formatDistance(card.distance_m)}</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {card.rating != null && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-gold)] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--gold-ink)]">
                  <Star className="h-2.5 w-2.5 fill-current" />
                  {card.rating.toFixed(1)}
                  {card.reviews_count ? ` (${card.reviews_count})` : ""}
                </span>
              )}
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                  lane === "b2b"
                    ? "border border-[var(--border-gold)] text-[var(--gold-ink)]"
                    : lane === "pro"
                      ? "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
                      : "bg-[var(--bg-canvas)] text-[var(--ink-muted)]"
                }`}
              >
                {lane === "b2b" ? "B2B Wholesale" : lane === "pro" ? "Specialist / Pro" : "Local B2C"}
              </span>
              {card.category_id && (
                <span className="rounded-md bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] font-medium capitalize text-[var(--ink-secondary)]">
                  {card.category_id.replace(/[-_.]/g, " ")}
                </span>
              )}
            </div>
          </div>
        </div>

        {card.description_owner && (
          <p className="text-[11px] text-[var(--ink-secondary)] line-clamp-2">{card.description_owner}</p>
        )}

        {card.primary_contact && (
          <div className="flex items-center gap-2 flex-wrap pt-0.5">
            <span className="font-mono-tabular text-xs font-medium text-[var(--ink-primary)]">{card.primary_contact}</span>
            <TrustBadge trust={card.primary_contact_trust} />
          </div>
        )}
        <div className={`text-[11px] ${fresh.stale ? "text-[var(--warn)]" : "text-[var(--ok)]"}`}>{fresh.text}</div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2.5 text-[11px]">
        {phoneHref && (
          <a
            href={phoneHref}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-medium hover:border-[var(--ok)]"
          >
            <Phone className="h-3 w-3 text-[var(--ok)]" /> {t("btn_call")}
          </a>
        )}
        {waHref && (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-medium hover:border-[var(--ok)]"
          >
            <MessageCircle className="h-3 w-3 text-[var(--ok)]" /> WhatsApp
          </a>
        )}
        {lane === "b2b" && quoteHref && (
          <a
            href={quoteHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--gold-ink)]"
          >
            <FileSpreadsheet className="h-3 w-3" /> B2B Quote
          </a>
        )}
        {card.domain_root && onOpenXray && (
          <button
            type="button"
            onClick={() => onOpenXray(card.domain_root!)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-medium hover:border-[var(--border-gold)] cursor-pointer"
          >
            <Globe2 className="h-3 w-3 text-[var(--brand-gold)]" /> X-Ray
          </button>
        )}
        <button
          type="button"
          onClick={onToggleSave}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-medium hover:border-[var(--border-gold)] cursor-pointer"
        >
          <Bookmark className="h-3 w-3" /> {saved ? t("btn_saved") : t("btn_save")}
        </button>
        {onClaimBusiness && (
          <button
            type="button"
            onClick={() => onClaimBusiness(card)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] px-2.5 py-1 font-medium text-[var(--gold-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
          >
            <ShieldCheck className="h-3 w-3" /> {t("btn_claim")}
          </button>
        )}
        <button
          type="button"
          onClick={onOpenDetails}
          className="ml-auto font-semibold text-[var(--brand-gold)] hover:underline cursor-pointer"
        >
          {t("btn_details")} →
        </button>
      </div>
    </article>
  );
}

export function MissingBusinessCallout({
  query,
  city,
  specificBusiness,
  onAddBusiness,
}: {
  query: string;
  city?: string | null;
  specificBusiness?: boolean;
  onAddBusiness: (name: string, city?: string, archetype?: "business" | "freelancer_pro") => void;
}) {
  const cleanName = query
    .replace(/\b(?:in|at|near|around)\s+.*$/i, "")
    .trim();
  const isMedical = /\b(dentist|dentists|dental|hospital|hospitals|clinic|clinics|doctor|doctors|medical)\b/i.test(cleanName);
  const placeSuffix = city ? ` in ${city}` : "";

  const heading = isMedical
    ? `Can’t find your clinic or hospital${placeSuffix}? Add your dental hospital or doctor profile free`
    : specificBusiness && cleanName
      ? `Own “${cleanName}” or want to list this business${placeSuffix}?`
      : `Run a business or practise as a professional${placeSuffix}? Add your listing or profile free`;

  const subtitle = isMedical
    ? "Help local patients reach your hospital, clinic, or individual doctor practice directly via verified phone & WhatsApp — zero middlemen or ad fees."
    : "Get discovered cleanly by local customers and B2B buyers with verified phone, WhatsApp, website & category placement with zero paid ads.";

  return (
    <section className="glass-liquid flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] px-5 py-4 text-xs">
      <div className="space-y-0.5 max-w-2xl">
        <div className="font-heading text-sm font-bold text-[var(--ink-primary)]">{heading}</div>
        <p className="text-[var(--ink-muted)]">{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onAddBusiness(specificBusiness ? cleanName : "", city || undefined, "business")}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 font-semibold text-[var(--accent-ink)] shadow-sm hover:opacity-90 cursor-pointer"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          {isMedical ? "Add Hospital / Clinic Free" : specificBusiness ? "Claim / Add Business Free" : "Add Business Free (60s)"}
        </button>
        {!specificBusiness && (
          <button
            type="button"
            onClick={() => onAddBusiness("", city || undefined, "freelancer_pro")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--bg-canvas)] px-4 py-2 font-semibold text-[var(--gold-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
          >
            {isMedical ? "Create Doctor Profile" : "Add Pro / Freelancer Profile"}
          </button>
        )}
      </div>
    </section>
  );
}
