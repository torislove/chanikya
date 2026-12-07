import { useCallback, useState } from "react";
import { FileText, MessageCircle } from "lucide-react";
import { api } from "../api/client";
import { useBrowseResults } from "../api/useBrowseResults";
import type { StoreInquiry } from "../types";
import { BrowseStatus } from "./BrowseStatus";
import { QuoteGeneratorModal } from "./site/QuoteGeneratorModal";

const TYPE_LABELS = { order: "Order", b2b_quote: "Quote request", general: "General enquiry" };
const STATUS_STAGES: Array<{ id: "new" | "contacted" | "quoted" | "won"; label: string }> = [
  { id: "new", label: "New" },
  { id: "contacted", label: "Contacted" },
  { id: "quoted", label: "Quoted" },
  { id: "won", label: "Won" },
];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function StoreInquiryInbox({ slug }: { slug: string }) {
  const load = useCallback(async (signal: AbortSignal) => {
    const response = await api.listSiteInquiries(slug, signal);
    return response.inquiries;
  }, [slug]);
  const { result, reload } = useBrowseResults(load, 0);
  const [statusMap, setStatusMap] = useState<Record<string, "new" | "contacted" | "quoted" | "won">>({});
  const [quoteTarget, setQuoteTarget] = useState<StoreInquiry | null>(null);

  const changeStatus = async (item: StoreInquiry, next: "new" | "contacted" | "quoted" | "won") => {
    setStatusMap((prev) => ({ ...prev, [item.id]: next }));
    try {
      await api.updateInquiryStatus(slug, item.id, next);
    } catch {
      // revert visually via reload on failure
      reload();
    }
  };

  return (
    <section aria-label="Enquiry inbox" className="space-y-3 rounded-[var(--panel-radius)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-semibold">Lead CRM &amp; Enquiry Inbox</h2>
          <p className="text-xs text-[var(--ink-muted)]">Track buyer quotes from New → Contacted → Quoted → Won &amp; print PDF estimates</p>
        </div>
        <button type="button" onClick={reload} className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold cursor-pointer">
          Refresh leads
        </button>
      </header>
      {result.status === "loading" && <BrowseStatus message="Loading enquiries…" />}
      {result.status === "error" && <BrowseStatus message="Enquiries could not be loaded." retry={reload} />}
      {result.status === "ready" && result.items.length === 0 && <BrowseStatus message="No enquiries yet." />}
      {result.status === "ready" && result.items.map((item) => {
        const currentStatus = statusMap[item.id] || item.status || "new";
        const digits = item.buyer_contact.replace(/[^0-9]/g, "");
        return (
          <article key={item.id} className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold">{item.buyer_name}</h3>
                <span className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[var(--gold-ink)]">
                  {currentStatus}
                </span>
              </div>
              <time className="text-xs text-[var(--ink-muted)]" dateTime={item.created_at}>
                {dateFormat.format(new Date(item.created_at))}
              </time>
            </div>
            <p className="break-words text-xs text-[var(--ink-secondary)]">
              {TYPE_LABELS[item.inquiry_type]} · {item.item_title || "Storefront"} · Qty {item.quantity} · <span className="font-mono-tabular">{item.buyer_contact}</span>
            </p>
            <p className="whitespace-pre-wrap break-words text-xs text-[var(--ink-primary)]">{item.message}</p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex flex-wrap gap-1">
                {STATUS_STAGES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => void changeStatus(item, st.id)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold border cursor-pointer ${
                      currentStatus === st.id
                        ? "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "border-[var(--border-subtle)] text-[var(--ink-muted)] hover:border-[var(--border-gold)]"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {digits.length >= 8 && (
                  <a
                    href={`https://wa.me/${digits}?text=${encodeURIComponent(`Hi ${item.buyer_name}, thanks for your inquiry regarding ${item.item_title || "our store"} (Qty ${item.quantity}).`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--ok)] px-3 py-1 text-[11px] font-semibold text-white"
                  >
                    <MessageCircle className="h-3 w-3" /> Quick Reply
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setQuoteTarget(item)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-bold text-[var(--gold-ink)] cursor-pointer"
                >
                  <FileText className="h-3 w-3" /> Estimate PDF
                </button>
              </div>
            </div>
          </article>
        );
      })}

      {quoteTarget && (
        <QuoteGeneratorModal
          buyerName={quoteTarget.buyer_name}
          buyerContact={quoteTarget.buyer_contact}
          lines={[
            {
              title: quoteTarget.item_title || "Custom Storefront Order",
              seller: slug,
              qty: quoteTarget.quantity,
              unit: "unit",
              unitPrice: quoteTarget.item_price ?? null,
              currency: quoteTarget.item_currency || "INR",
            },
          ]}
          notes={quoteTarget.message}
          onClose={() => setQuoteTarget(null)}
        />
      )}
    </section>
  );
}
