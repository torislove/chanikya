import { useState } from "react";
import { Check, Copy, Megaphone, MessageCircle, Share2, X } from "lucide-react";
import { api } from "../../api/client";
import type { BusinessSiteProfile, StoreItem } from "../../types";

interface ProductShareModalProps {
  profile: BusinessSiteProfile;
  item: StoreItem;
  canManage?: boolean;
  onClose: () => void;
  onSharedToSabha?: () => void;
  onGoCreateSite?: () => void;
}

export function ProductShareModal({
  profile,
  item,
  canManage = false,
  onClose,
  onSharedToSabha,
  onGoCreateSite,
}: ProductShareModalProps) {
  const [commentary, setCommentary] = useState("");
  const [sharedBy, setSharedBy] = useState("");
  const [postType, setPostType] = useState<"b2b_trade" | "b2c_offer" | "company_news">(
    item.trade_mode === "b2b" ? "b2b_trade" : "b2c_offer",
  );
  const [confirmed, setConfirmed] = useState(true);
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const deepLink = `${window.location.origin}/#/b/${profile.slug}?item=${encodeURIComponent(item.id)}`;
  const priceText =
    item.price_amount != null ? `${item.currency} ${item.price_amount.toLocaleString()} / ${item.unit}` : "Direct Quote";
  const waShareHref = `https://wa.me/?text=${encodeURIComponent(
    `${item.title} — ${priceText} from ${profile.trade_name} (${profile.city}). View product & order directly with zero middlemen: ${deepLink}`,
  )}`;

  const handleShareSabha = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setDoneMsg(null);
    try {
      const res = await api.shareProductToSabha({
        profile_slug: profile.slug,
        item_id: item.id,
        commentary: commentary.trim() || undefined,
        post_type: postType,
        shared_by_label: sharedBy.trim() || undefined,
        genuineness_confirmed: confirmed,
      });
      setDoneMsg(res.detail);
      onSharedToSabha?.();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Could not share product to Chanikya Sabha.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-3xl border border-gold/50 bg-surface p-5 sm:p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-gold">
              <Share2 className="w-3.5 h-3.5" /> Share Product / Service
            </div>
            <h3 className="font-heading text-base font-bold text-ink mt-0.5">{item.title}</h3>
            <p className="text-xs text-ink-dim">
              {profile.trade_name} · {priceText} · MOQ {item.moq} {item.unit}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-2 text-ink-dim cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Instant External Share Pills */}
        <div className="flex flex-wrap gap-2">
          <a
            href={waShareHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold"
          >
            <MessageCircle className="w-3.5 h-3.5" /> Share on WhatsApp
          </a>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(deepLink).catch(() => undefined);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-border bg-surface-2 text-xs font-semibold text-ink cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-gold" />}
            {copied ? "Direct Product Link Copied!" : "Copy Direct Product Link"}
          </button>
        </div>

        {/* 1-Click Share Directly to Chanikya Sabha */}
        {canManage ? (
          <form onSubmit={handleShareSabha} className="p-4 rounded-2xl border border-gold/40 bg-gold/5 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
              <Megaphone className="w-4 h-4 text-gold" />
              Share Official Product Spotlight to Chanikya Sabha
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={postType}
                onChange={(e) => setPostType(e.target.value as "b2b_trade" | "b2c_offer" | "company_news")}
                className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
              >
                <option value="b2c_offer">B2C Local Deal / Spotlight</option>
                <option value="b2b_trade">B2B Wholesale / Bulk Trade</option>
                <option value="company_news">Company Launch / News</option>
              </select>
              <input
                value={sharedBy}
                onChange={(e) => setSharedBy(e.target.value)}
                placeholder="Author / team name (optional)"
                className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
              />
            </div>
            <textarea
              rows={2}
              value={commentary}
              onChange={(e) => setCommentary(e.target.value)}
              placeholder="Add a note for buyers or trade groups (optional — auto-fills product specs if left blank)…"
              className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
            />
            <label className="flex items-start gap-2 text-[11px] text-ink-dim cursor-pointer">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 accent-amber-500"
              />
              I confirm this shared product spotlight is genuine and accurate.
            </label>
            {err && <div className="text-xs text-red-500 font-medium">{err}</div>}
            {doneMsg && <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">{doneMsg}</div>}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-full bg-gold text-black text-xs font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {busy ? "Sharing to Chanikya Sabha…" : "Post Product Spotlight to Chanikya Sabha"}
            </button>
          </form>
        ) : (
          <div className="p-4 rounded-2xl border border-gold/35 bg-gold/5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
              <Megaphone className="w-4 h-4 text-gold" />
              Share Directly to Chanikya Sabha
            </div>
            <p className="text-xs text-ink-dim">
              Visitors can share this product instantly via WhatsApp or Direct Product Link above. To publish official product spotlights directly onto <strong>Chanikya Sabha</strong>, open from the browser where you created your business listing.
            </p>
            {onGoCreateSite && (
              <button
                type="button"
                onClick={onGoCreateSite}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gold text-black text-xs font-bold cursor-pointer"
              >
                Create Your Free Business Website &amp; Store →
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
