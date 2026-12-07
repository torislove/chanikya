import React, { useMemo, useState } from "react";
import { Camera, Plus, Share2, Store } from "lucide-react";
import type { BusinessSiteProfile, StoreItem } from "../../types";

interface SiteStorefrontSectionProps {
  profile: BusinessSiteProfile;
  items: StoreItem[];
  heading: string;
  currency: string;
  waDigits: string;
  highlightedItemId: string | null;
  onAddItem: (fd: FormData, photo?: File) => Promise<void>;
  onUploadItemPhoto: (itemId: string, file?: File) => Promise<void>;
  onInquire: (item: StoreItem) => void;
  onShareItem: (item: StoreItem) => void;
}

export function SiteStorefrontSection({
  profile,
  items,
  heading,
  currency,
  waDigits,
  highlightedItemId,
  onAddItem,
  onUploadItemPhoto,
  onInquire,
  onShareItem,
}: SiteStorefrontSectionProps) {
  const [tradeFilter, setTradeFilter] = useState<"all" | "b2c" | "b2b">("all");
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItemPhoto, setNewItemPhoto] = useState<File | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);

  const visibleItems = useMemo(() => {
    if (tradeFilter === "all") return items;
    return items.filter((it) => it.trade_mode === tradeFilter || it.trade_mode === "both");
  }, [items, tradeFilter]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    const form = e.currentTarget;
    try {
      await onAddItem(new FormData(form), newItemPhoto);
      setShowAddItem(false);
      setNewItemPhoto(undefined);
      form.reset();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-heading text-base font-bold">
          <Store className="h-4 w-4 text-[var(--brand-gold)]" /> {heading} ({visibleItems.length})
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-0.5 text-[11px]">
            {(
              [
                ["all", "All"],
                ["b2c", "B2C Retail"],
                ["b2b", "B2B Wholesale"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTradeFilter(id)}
                className={`px-3 py-1 rounded-full font-semibold transition cursor-pointer ${
                  tradeFilter === id
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowAddItem(!showAddItem)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Product / Service
          </button>
        </div>
      </div>

      {showAddItem && (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <input name="title" required placeholder="Product or Service Title *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="category" placeholder="Category (e.g. Bulk Boxes, Dental)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <select name="trade_mode" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
              <option value="both">Both B2B &amp; B2C</option>
              <option value="b2b">B2B Wholesale / Bulk</option>
              <option value="b2c">B2C Retail / Local</option>
            </select>
            <input name="price_amount" type="number" step="0.01" min={0} placeholder="Price (leave empty for Quote)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="currency" maxLength={3} defaultValue={currency} placeholder="Currency" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs uppercase" />
            <div className="grid grid-cols-2 gap-2">
              <input name="unit" defaultValue="unit" placeholder="Unit" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="moq" type="number" min={1} defaultValue={1} placeholder="Min Qty" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            </div>
            <input name="delivery_time" placeholder="Delivery / Appointment time (e.g. Same-day)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="warranty_note" placeholder="Warranty / Quality note (optional)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--brand-gold)] cursor-pointer truncate">
              <Camera className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{newItemPhoto ? newItemPhoto.name : "Attach Product Photo"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setNewItemPhoto(e.target.files?.[0])}
                className="hidden"
              />
            </label>
          </div>
          <textarea name="description" rows={2} placeholder="Specifications, delivery time, warranty, or service inclusions…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer disabled:opacity-50"
          >
            {submitting ? "Publishing…" : "Publish Product & Photo to Storefront"}
          </button>
        </form>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {visibleItems.map((item) => {
          const isHighlighted = highlightedItemId === item.id;
          const itemPriceText =
            item.price_amount != null ? `${item.currency} ${item.price_amount.toLocaleString()}/${item.unit}` : "Quote";
          const itemWaHref = waDigits
            ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi ${profile.trade_name}, I saw "${item.title}" (${itemPriceText}) on your Chanikya Store.`)}`
            : null;
          return (
            <div
              key={item.id}
              className={`flex flex-col justify-between gap-3 rounded-2xl border bg-[var(--bg-panel)] overflow-hidden transition ${
                isHighlighted ? "border-2 border-[var(--brand-gold)] ring-2 ring-[var(--brand-gold)]/25" : "border-[var(--border-subtle)]"
              }`}
            >
              {item.image_url && (
                <img src={item.image_url} alt={item.title} className="w-full h-40 object-cover border-b border-[var(--border-subtle)]" loading="lazy" />
              )}
              <div className="p-4 flex flex-col justify-between gap-3 flex-1">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{item.title}</h3>
                    <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--brand-gold)] shrink-0">
                      {item.trade_mode}
                    </span>
                  </div>
                  {item.description && <p className="text-xs text-[var(--ink-secondary)]">{item.description}</p>}
                  {(item.delivery_time || item.warranty_note) && (
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {[item.delivery_time, item.warranty_note].filter(Boolean).join(" · ")}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                  <div>
                    <div className="font-mono-tabular text-sm font-bold text-[var(--ink-primary)]">
                      {item.price_amount != null ? `${item.currency} ${item.price_amount.toLocaleString()}` : "Request Quote"}
                      <span className="text-xs font-normal text-[var(--ink-muted)]"> / {item.unit}</span>
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">MOQ: {item.moq} {item.unit}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onShareItem(item)}
                      title="Share to Chanikya Sabha, WhatsApp, or Copy Link"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--brand-gold)] hover:opacity-90 cursor-pointer"
                    >
                      <Share2 className="h-3 w-3" /> Share
                    </button>
                    <label title="Upload product photo (up to 5)" className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--border-gold)] hover:text-[var(--brand-gold)] cursor-pointer">
                      <Camera className="h-3 w-3" /> Photo
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void onUploadItemPhoto(item.id, e.target.files?.[0])}
                        className="hidden"
                      />
                    </label>
                    {itemWaHref && (
                      <a href={itemWaHref} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[var(--ok)] px-3 py-1.5 text-xs font-semibold text-white">
                        WhatsApp
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onInquire(item)}
                      className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
                    >
                      {item.trade_mode === "b2b" ? "B2B Quote" : "Order"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
