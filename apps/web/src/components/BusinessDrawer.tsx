import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bookmark, Building2, Clock, ExternalLink, MapPin, Phone, ShieldAlert, X } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { BusinessDetail } from "../types";
import {
  TrustBadge,
  VerificationBadge,
  VerificationLadder,
  contactHref,
  formatCountry,
  formatDistance,
  formatFreshness,
} from "./Badges";

interface BusinessDrawerProps {
  businessId: string | null;
  onClose: () => void;
}

export function BusinessDrawer({ businessId, onClose }: BusinessDrawerProps) {
  const { navigate, openXrayFor, vault, toggleSaveBusiness } = useAppState();
  const [detail, setDetail] = useState<BusinessDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!businessId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .businessDetail(businessId)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load details");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  if (!businessId) return null;

  const card = detail?.card;
  const saved = card ? vault.businesses.some((b) => b.id === card.id) : false;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/55 backdrop-blur-xs" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Business evidence drawer"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-chrome)] shadow-[var(--shadow-soft)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
              Verified Evidence Card
            </span>
            <h2 className="truncate text-base font-semibold text-[var(--ink-primary)]">
              {card ? card.name : "Loading…"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && <p className="text-xs text-[var(--ink-muted)]">Loading evidence &amp; channels…</p>}
          {error && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-xs text-[var(--bad)]">{error}</div>}

          {detail && card && (
            <>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                      <MapPin className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                      {[card.suburb, card.city, card.postcode, formatCountry(card.country)].filter(Boolean).join(", ")}
                    </div>
                    {card.distance_m != null && (
                      <div className="mt-1 font-mono-tabular text-xs text-[var(--ink-muted)]">
                        {formatDistance(card.distance_m)} away
                      </div>
                    )}
                  </div>
                  <VerificationBadge level={card.verification_level} />
                </div>

                <VerificationLadder level={card.verification_level} />

                <p className="text-[11px] text-[var(--ink-muted)]">
                  Every badge names its evidence class and check date. Chanikya is not a law firm or KYC provider.
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => toggleSaveBusiness(card)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      saved
                        ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" /> {saved ? "Saved in Vault" : "Save to Vault"}
                  </button>
                  {card.domain_root && (
                    <button
                      type="button"
                      onClick={() => {
                        openXrayFor(card.domain_root!);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      Open in X-Ray
                    </button>
                  )}
                </div>
              </div>

              {card.description_owner && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">Owner Summary</div>
                  <p className="text-xs text-[var(--ink-secondary)]">{card.description_owner}</p>
                </div>
              )}

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    <Phone className="h-3.5 w-3.5" /> Direct Contact Channels
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)]">{formatFreshness(card.freshness_days).text}</span>
                </div>
                {detail.contacts.length > 0 ? (
                  detail.contacts.map((c, idx) => {
                    const href = contactHref(c.type, c.value);
                    return (
                      <div key={idx} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <span className="mr-2 uppercase text-[10px] text-[var(--ink-muted)]">{c.type}</span>
                          {href ? (
                            <a href={href} target="_blank" rel="noopener noreferrer" className="font-mono-tabular font-medium text-[var(--ink-primary)] hover:underline">
                              {c.value}
                            </a>
                          ) : (
                            <span className="font-mono-tabular">{c.value}</span>
                          )}
                        </div>
                        <TrustBadge trust={c.trust} />
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-[var(--ink-muted)]">No direct contact recorded yet.</p>
                )}
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  <Building2 className="h-3.5 w-3.5" /> Registry &amp; Entity Facts
                </div>
                <dl className="grid grid-cols-2 gap-y-2 text-xs">
                  <dt className="text-[var(--ink-muted)]">Entity kind</dt>
                  <dd className="capitalize">{card.kind}</dd>
                  <dt className="text-[var(--ink-muted)]">Category</dt>
                  <dd className="font-mono-tabular">{card.category_id || "—"}</dd>
                  {card.website && (
                    <>
                      <dt className="text-[var(--ink-muted)]">Website</dt>
                      <dd className="truncate">
                        <a href={card.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline">
                          {card.domain_root || card.website} <ExternalLink className="h-3 w-3" />
                        </a>
                      </dd>
                    </>
                  )}
                </dl>
                {detail.registries.length > 0 ? (
                  <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
                    {detail.registries.map((r, i) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <span className="uppercase text-[var(--ink-muted)]">{r.authority}</span>
                        <span className="font-mono-tabular">{r.identifier}</span>
                        <span className="text-[10px] uppercase text-[var(--ok)]">{r.status}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--ink-muted)]">No public registry record linked yet.</p>
                )}
              </div>

              {detail.hours && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    <Clock className="h-3.5 w-3.5" /> Hours
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {Object.entries(detail.hours).map(([day, val]) => (
                      <div key={day} className="flex justify-between">
                        <span className="uppercase text-[var(--ink-muted)]">{day}</span>
                        <span className="font-mono-tabular">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                  <ShieldAlert className="h-4 w-4 text-[var(--accent)]" /> Own or manage this business?
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Claim this listing free to update phone numbers, WhatsApp, hours, and proofs. Verified owner facts outrank stale seed rows.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(`/add?name=${encodeURIComponent(card.name)}&country=${encodeURIComponent(card.country)}&business_id=${encodeURIComponent(card.id)}`);
                  }}
                  className="rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
                >
                  Claim &amp; verify listing
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
