import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Camera, Plus, Printer, Search, Store } from "lucide-react";
import type { BusinessSiteProfile, StoreItem } from "../../types";
import { BulkMatrixTable } from "./containers/BulkMatrixTable";
import { ProductShowcaseViews } from "./containers/ProductShowcaseViews";
import { SHOWCASE_STYLES, type ShowcaseStyleKey } from "./templateConfigs";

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
  const { t } = useTranslation();
  const studioStyle = ((profile.studio_config || {}) as Record<string, unknown>).showcase_style as ShowcaseStyleKey | undefined;
  const [showcaseStyle, setShowcaseStyle] = useState<ShowcaseStyleKey>(studioStyle || "lookbook");
  const [tradeFilter, setTradeFilter] = useState<"all" | "b2c" | "b2b">("all");
  const [storeQuery, setStoreQuery] = useState("");
  const [sortBy, setSortBy] = useState<"default" | "price_asc" | "moq_asc">("default");
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItemPhoto, setNewItemPhoto] = useState<File | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (studioStyle) setShowcaseStyle(studioStyle);
  }, [studioStyle]);

  const visibleItems = useMemo(() => {
    const q = storeQuery.trim().toLowerCase();
    const list = items.filter((it) => {
      if (tradeFilter !== "all" && it.trade_mode !== tradeFilter && it.trade_mode !== "both") return false;
      if (q && ![it.title, it.description, it.category, it.sku_code].filter(Boolean).join(" ").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    if (sortBy === "price_asc") {
      return [...list].sort((a, b) => (a.price_amount ?? 1e12) - (b.price_amount ?? 1e12));
    }
    if (sortBy === "moq_asc") {
      return [...list].sort((a, b) => a.moq - b.moq);
    }
    return list;
  }, [items, tradeFilter, storeQuery, sortBy]);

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
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-heading text-base font-bold">
          <Store className="h-4 w-4 text-[var(--brand-gold)]" /> {heading} ({visibleItems.length})
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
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
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> {t("print_catalog", "Print / PDF Line Sheet")}
          </button>
          <button
            type="button"
            onClick={() => setShowAddItem(!showAddItem)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Product / Service
          </button>
        </div>
      </div>

      {/* Multi-Container Showcase Switcher + Search Inside Store */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {SHOWCASE_STYLES.map((st) => (
            <button
              key={st.key}
              type="button"
              aria-pressed={showcaseStyle === st.key}
              onClick={() => setShowcaseStyle(st.key)}
              title={st.summary}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition cursor-pointer ${
                showcaseStyle === st.key
                  ? "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1 text-xs">
            <Search className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
            <input
              aria-label="Filter store catalog"
              value={storeQuery}
              onChange={(e) => setStoreQuery(e.target.value)}
              placeholder="Search SKUs in store…"
              className="w-36 bg-transparent text-xs focus:outline-none"
            />
          </div>
          <select
            aria-label="Sort store catalog"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "default" | "price_asc" | "moq_asc")}
            className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1 text-xs"
          >
            <option value="default">Featured Order</option>
            <option value="price_asc">Lowest Price</option>
            <option value="moq_asc">Lowest MOQ</option>
          </select>
        </div>
      </div>

      {showAddItem && (
        <form onSubmit={handleSubmit} className="no-print rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-4 space-y-3">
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

      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 text-center text-xs text-[var(--ink-muted)]">
          No products or services match your store filter yet.
        </div>
      ) : showcaseStyle === "bulk_matrix" ? (
        <BulkMatrixTable profile={profile} items={visibleItems} waDigits={waDigits} onInquire={onInquire} />
      ) : (
        <ProductShowcaseViews
          styleKey={showcaseStyle}
          profile={profile}
          items={visibleItems}
          waDigits={waDigits}
          highlightedItemId={highlightedItemId}
          onUploadItemPhoto={onUploadItemPhoto}
          onInquire={onInquire}
          onShareItem={onShareItem}
        />
      )}
    </section>
  );
}
