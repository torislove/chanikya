import { useCallback } from "react";
import { api } from "../api/client";
import { useBrowseResults } from "../api/useBrowseResults";
import { BrowseStatus } from "./BrowseStatus";

const TYPE_LABELS = { order: "Order", b2b_quote: "Quote request", general: "General enquiry" };
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function StoreInquiryInbox({ slug }: { slug: string }) {
  const load = useCallback(async (signal: AbortSignal) => {
    const response = await api.listSiteInquiries(slug, signal);
    return response.inquiries;
  }, [slug]);
  const { result, reload } = useBrowseResults(load, 0);
  return (
    <section aria-label="Enquiry inbox" className="space-y-3 rounded-[var(--panel-radius)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-semibold">Enquiry inbox</h2>
          <p className="text-xs text-[var(--ink-muted)]">Your latest 50 storefront enquiries</p>
        </div>
        <button type="button" onClick={reload} className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold">
          Refresh enquiries
        </button>
      </header>
      {result.status === "loading" && <BrowseStatus message="Loading enquiries…" />}
      {result.status === "error" && <BrowseStatus message="Enquiries could not be loaded." retry={reload} />}
      {result.status === "ready" && result.items.length === 0 && <BrowseStatus message="No enquiries yet." />}
      {result.status === "ready" && result.items.map((item) => (
        <article key={item.id} className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-4 text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <h3 className="font-semibold">{item.buyer_name}</h3>
            <time className="text-xs text-[var(--ink-muted)]" dateTime={item.created_at}>
              {dateFormat.format(new Date(item.created_at))}
            </time>
          </div>
          <p className="break-words text-xs text-[var(--ink-secondary)]">
            {TYPE_LABELS[item.inquiry_type]} · {item.item_title || "Storefront"} · Quantity {item.quantity}
          </p>
          <p className="break-words">{item.buyer_contact}</p>
          <p className="whitespace-pre-wrap break-words">{item.message}</p>
        </article>
      ))}
    </section>
  );
}
