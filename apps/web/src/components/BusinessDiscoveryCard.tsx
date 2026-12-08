import { useState } from "react";
import { Bookmark, Globe2, MessageCircle, Phone, PlusCircle, ShieldCheck, Star } from "lucide-react";
import type { BusinessCard } from "../types";
import {
  TrustBadge,
  VerificationBadge,
  contactHref,
  formatCountry,
  formatDistance,
  formatFreshness,
} from "./Badges";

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
  const [imgFailed, setImgFailed] = useState(false);
  const fresh = formatFreshness(card.freshness_days);
  const phoneHref = contactHref(card.primary_contact_type, card.primary_contact);
  const waHref =
    card.primary_contact && (card.primary_contact_type === "phone" || card.primary_contact_type === "whatsapp")
      ? `https://wa.me/${card.primary_contact.replace(/[^0-9]/g, "")}`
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
            <Phone className="h-3 w-3 text-[var(--ok)]" /> Call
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
          <Bookmark className="h-3 w-3" /> {saved ? "Saved" : "Save"}
        </button>
        {onClaimBusiness && card.live && (
          <button
            type="button"
            onClick={() => onClaimBusiness(card)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] px-2.5 py-1 font-medium text-[var(--gold-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
          >
            <ShieldCheck className="h-3 w-3" /> Claim
          </button>
        )}
        <button
          type="button"
          onClick={onOpenDetails}
          className="ml-auto font-semibold text-[var(--brand-gold)] hover:underline cursor-pointer"
        >
          Details →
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
    : "Get discovered cleanly by local customers with verified phone, WhatsApp, website & category placement with zero paid ads.";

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
