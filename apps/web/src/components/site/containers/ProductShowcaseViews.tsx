import { Camera, Check, Clock, Columns3, Play, Share2, ShoppingBag } from "lucide-react";
import { type TrayProduct, useTradeTray } from "../../../context/TradeTrayContext";
import type { BusinessSiteProfile, StoreItem } from "../../../types";
import type { ShowcaseStyleKey } from "../templateConfigs";

interface ShowcaseViewsProps {
  styleKey: ShowcaseStyleKey;
  profile: BusinessSiteProfile;
  items: StoreItem[];
  waDigits: string;
  highlightedItemId: string | null;
  onUploadItemPhoto: (itemId: string, file?: File) => Promise<void>;
  onInquire: (item: StoreItem) => void;
  onShareItem: (item: StoreItem) => void;
}

function toTray(profile: BusinessSiteProfile, item: StoreItem): TrayProduct {
  return {
    id: item.id,
    title: item.title,
    profile_slug: profile.slug,
    trade_name: profile.trade_name,
    city: profile.city,
    country: profile.country,
    whatsapp: profile.whatsapp,
    price_amount: item.price_amount,
    currency: item.currency,
    unit: item.unit,
    moq: item.moq,
    trade_mode: item.trade_mode,
    image_url: item.image_url,
    delivery_time: item.delivery_time,
    warranty_note: item.warranty_note,
    category: item.category,
  };
}

export function ProductShowcaseViews({
  styleKey,
  profile,
  items,
  waDigits,
  highlightedItemId,
  onUploadItemPhoto,
  onInquire,
  onShareItem,
}: ShowcaseViewsProps) {
  const { toggleCompare, isCompared, addToCart } = useTradeTray();

  const renderCardActions = (item: StoreItem) => {
    const tray = toTray(profile, item);
    const compared = isCompared(item.id);
    const itemPriceText =
      item.price_amount != null ? `${item.currency} ${item.price_amount.toLocaleString()}/${item.unit}` : "Quote";
    const itemWaHref = waDigits
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi ${profile.trade_name}, I saw "${item.title}" (${itemPriceText}) on your Chanikya Store.`)}`
      : null;

    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => toggleCompare(tray)}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
            compared
              ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]"
              : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
          }`}
        >
          <Columns3 className="h-3 w-3" /> {compared ? "Comparing" : "Compare"}
        </button>
        <button
          type="button"
          onClick={() => addToCart(tray)}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--gold-ink)] cursor-pointer"
        >
          <ShoppingBag className="h-3 w-3" /> + Quote
        </button>
        <button
          type="button"
          onClick={() => onShareItem(item)}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
        >
          <Share2 className="h-3 w-3" /> Share
        </button>
        <label title="Upload product photo" className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--border-gold)] hover:text-[var(--gold-ink)] cursor-pointer">
          <Camera className="h-3 w-3" />
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void onUploadItemPhoto(item.id, e.target.files?.[0])} className="hidden" />
        </label>
        {itemWaHref && (
          <a href={itemWaHref} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[var(--ok)] px-3 py-1 text-[11px] font-semibold text-white">
            WhatsApp
          </a>
        )}
        <button
          type="button"
          onClick={() => onInquire(item)}
          className="rounded-full bg-[var(--accent)] px-3.5 py-1 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
        >
          {styleKey === "service_tiers" ? "Book Package" : item.trade_mode === "b2b" ? "B2B Quote" : "Order"}
        </button>
      </div>
    );
  };

  if (styleKey === "service_tiers") {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className={`flex flex-col justify-between rounded-2xl border p-5 space-y-4 bg-[var(--bg-panel)] ${
              idx === 0 || highlightedItemId === item.id ? "border-2 border-[var(--border-gold)] shadow-sm" : "border-[var(--border-subtle)]"
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[var(--gold-ink)]">
                  {idx === 0 ? "Popular Package" : item.category || "Service Tier"}
                </span>
                {item.delivery_time && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                    <Clock className="h-3 w-3" /> {item.delivery_time}
                  </span>
                )}
              </div>
              <h3 className="font-heading text-base font-bold text-[var(--ink-primary)]">{item.title}</h3>
              <div className="font-mono-tabular text-2xl font-bold text-[var(--gold-ink)]">
                {item.price_amount != null ? `${item.currency} ${item.price_amount.toLocaleString()}` : "Custom Quote"}
                <span className="text-xs font-normal text-[var(--ink-muted)]"> / {item.unit}</span>
              </div>
              {item.description && <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{item.description}</p>}
              <ul className="space-y-1 pt-1 text-xs text-[var(--ink-secondary)]">
                {(item.highlights?.length ? item.highlights : ["Direct Booking · 0% Commission", item.warranty_note || "Verified Business Standard"]).map((h) => (
                  <li key={h} className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-[var(--ok)] shrink-0" /> {h}
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-3 border-t border-[var(--border-subtle)]">{renderCardActions(item)}</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={styleKey === "bento" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "grid gap-4 sm:grid-cols-2"}>
      {items.map((item, idx) => {
        const isHeroBento = styleKey === "bento" && idx === 0;
        const isHighlighted = highlightedItemId === item.id;
        return (
          <div
            key={item.id}
            className={`flex flex-col justify-between rounded-2xl border bg-[var(--bg-panel)] overflow-hidden transition ${
              isHeroBento ? "sm:col-span-2 lg:col-span-2" : ""
            } ${
              isHighlighted ? "border-2 border-[var(--brand-gold)] ring-2 ring-[var(--brand-gold)]/25" : "border-[var(--border-subtle)] hover:border-[var(--border-gold)]"
            }`}
          >
            {item.image_url && (
              <div className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-black/5">
                <img
                  src={item.image_url}
                  alt={item.title}
                  className={`w-full object-cover ${isHeroBento ? "h-64" : "h-44"}`}
                  loading="lazy"
                />
                {styleKey === "video_shelf" && (
                  <span className="absolute bottom-2.5 start-2.5 inline-flex items-center gap-1 rounded-full bg-black/75 px-3 py-1 text-[11px] font-bold text-white">
                    <Play className="h-3 w-3 text-[var(--brand-gold)] fill-current" /> Product Showcase
                  </span>
                )}
              </div>
            )}
            <div className="p-4 flex flex-col justify-between gap-3 flex-1">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-heading text-sm sm:text-base font-bold text-[var(--ink-primary)]">{item.title}</h3>
                  <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--gold-ink)] shrink-0">
                    {item.trade_mode}
                  </span>
                </div>
                {item.description && <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{item.description}</p>}
                {(item.delivery_time || item.warranty_note || item.sku_code) && (
                  <div className="text-[11px] text-[var(--ink-muted)] font-mono-tabular">
                    {[item.sku_code, item.delivery_time, item.warranty_note].filter(Boolean).join(" · ")}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <div>
                  <div className="font-mono-tabular text-sm font-bold text-[var(--ink-primary)]">
                    {item.price_amount != null ? `${item.currency} ${item.price_amount.toLocaleString()}` : "Request Quote"}
                    <span className="text-xs font-normal text-[var(--ink-muted)]"> / {item.unit}</span>
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[var(--ink-muted)]">MOQ: {item.moq} {item.unit}</div>
                </div>
                {renderCardActions(item)}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
