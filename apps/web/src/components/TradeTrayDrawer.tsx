import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { flexRender } from "@tanstack/react-table";
import { type LegacyColumnDef, getCoreRowModel, useLegacyTable } from "@tanstack/react-table/legacy";
import { CheckCircle2, Columns3, FileText, MessageCircle, Send, ShoppingBag, Trash2, X } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { useTradeTray } from "../context/TradeTrayContext";
import { QuoteGeneratorModal } from "./site/QuoteGeneratorModal";

interface SpecRow {
  metric: string;
  values: Record<string, string>;
  allSame: boolean;
}

export function TradeTrayDrawer() {
  const { t } = useTranslation();
  const { navigate } = useAppState();
  const {
    compareItems,
    cartItems,
    drawerTab,
    setDrawerTab,
    removeCompare,
    clearCompare,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
  } = useTradeTray();

  const [diffOnly, setDiffOnly] = useState(false);
  const [buyerName, setBuyerName] = useState("");
  const [buyerContact, setBuyerContact] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sentMsg, setSentMsg] = useState<string | null>(null);
  const [sendErr, setSendErr] = useState<string | null>(null);
  const [showQuoteSheet, setShowQuoteSheet] = useState(false);

  const specRows: SpecRow[] = useMemo(() => {
    if (!compareItems.length) return [];
    const metrics: Array<{ metric: string; pick: (p: (typeof compareItems)[number]) => string }> = [
      { metric: "Supplier / Store", pick: (p) => p.trade_name },
      { metric: "Price / Unit", pick: (p) => (p.price_amount != null ? `${p.currency} ${p.price_amount.toLocaleString()} / ${p.unit}` : "Quote on Request") },
      { metric: "MOQ", pick: (p) => `${p.moq} ${p.unit}` },
      { metric: "Trade Mode", pick: (p) => p.trade_mode.toUpperCase() },
      { metric: "Lead Time", pick: (p) => p.delivery_time || "Same day / Confirm" },
      { metric: "Location", pick: (p) => [p.city, p.country].filter(Boolean).join(", ") || "Global" },
      { metric: "Warranty / Spec", pick: (p) => p.warranty_note || "Standard Genuine Quality" },
    ];
    return metrics
      .map(({ metric, pick }) => {
        const values: Record<string, string> = {};
        const distinct = new Set<string>();
        for (const p of compareItems) {
          const val = pick(p);
          values[p.id] = val;
          distinct.add(val);
        }
        return { metric, values, allSame: distinct.size <= 1 };
      })
      .filter((r) => !diffOnly || !r.allSame);
  }, [compareItems, diffOnly]);

  const columns = useMemo<LegacyColumnDef<SpecRow>[]>(() => {
    const base: LegacyColumnDef<SpecRow>[] = [
      {
        accessorKey: "metric",
        header: "Specification",
        cell: (info) => <span className="font-semibold text-[var(--ink-primary)]">{String(info.getValue())}</span>,
      },
    ];
    for (const item of compareItems) {
      base.push({
        id: item.id,
        header: () => (
          <div className="flex items-start justify-between gap-2 min-w-[10rem]">
            <button
              type="button"
              onClick={() => {
                setDrawerTab("closed");
                navigate(`/b/${item.profile_slug}?item=${encodeURIComponent(item.id)}`);
              }}
              className="text-start font-bold text-[var(--ink-primary)] hover:underline cursor-pointer line-clamp-2"
            >
              {item.title}
            </button>
            <button
              type="button"
              aria-label={`Remove ${item.title} from comparison`}
              onClick={() => removeCompare(item.id)}
              className="text-[var(--ink-muted)] hover:text-red-500 cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ),
        cell: (info) => <span className="font-mono-tabular text-xs">{info.row.original.values[item.id]}</span>,
      });
    }
    return base;
  }, [compareItems, navigate, removeCompare, setDrawerTab]);

  const table = useLegacyTable({
    data: specRows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const handleBulkRfqSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cartItems.length || !buyerName.trim() || !buyerContact.trim()) return;
    setSending(true);
    setSentMsg(null);
    setSendErr(null);
    let sentCount = 0;
    try {
      for (const item of cartItems) {
        await api.sendInquiry(item.profile_slug, {
          item_id: item.id,
          buyer_name: buyerName.trim(),
          buyer_contact: buyerContact.trim(),
          quantity: item.qty,
          inquiry_type: item.trade_mode === "b2b" ? "b2b_quote" : "order",
          message: note.trim() || `Bulk basket request for ${item.qty} ${item.unit} of ${item.title}.`,
        });
        sentCount += 1;
      }
      setSentMsg(`Sent ${sentCount} direct inquiry/RFQ request(s) cleanly with 0% commission!`);
      clearCart();
    } catch (err) {
      setSendErr(err instanceof Error ? err.message : "Could not send all inquiries. Check your contact details.");
    } finally {
      setSending(false);
    }
  };

  if (compareItems.length === 0 && cartItems.length === 0 && drawerTab === "closed") {
    return null;
  }

  return (
    <>
      {/* Persistent Sticky Bottom Tray Pill */}
      {drawerTab === "closed" && (
        <div className="no-print fixed bottom-16 lg:bottom-5 end-4 z-40 flex items-center gap-2 rounded-full border border-[var(--border-gold)] bg-[var(--bg-chrome)]/95 backdrop-blur-md p-1.5 shadow-xl">
          {compareItems.length > 0 && (
            <button
              type="button"
              onClick={() => setDrawerTab("compare")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)] hover:border-[var(--border-gold)] cursor-pointer"
            >
              <Columns3 className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
              <span>{t("tray_compare", "Compare")} ({compareItems.length})</span>
            </button>
          )}
          {cartItems.length > 0 && (
            <button
              type="button"
              onClick={() => setDrawerTab("cart")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>{t("tray_rfq_cart", "Quote Basket")} ({cartItems.length})</span>
            </button>
          )}
        </div>
      )}

      {/* Modal Overlay */}
      {drawerTab !== "closed" && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={() => setDrawerTab("closed")}>
          <div
            role="dialog"
            aria-label="Compare and Multi-Item Quote Drawer"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 sm:p-6 space-y-5 shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerTab("compare")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
                    drawerTab === "compare"
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "border border-[var(--border-subtle)] text-[var(--ink-secondary)]"
                  }`}
                >
                  <Columns3 className="h-3.5 w-3.5" /> Side-by-Side Compare ({compareItems.length}/4)
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab("cart")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
                    drawerTab === "cart"
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "border border-[var(--border-subtle)] text-[var(--ink-secondary)]"
                  }`}
                >
                  <ShoppingBag className="h-3.5 w-3.5" /> Multi-Item Quote Basket ({cartItems.length})
                </button>
              </div>
              <button type="button" onClick={() => setDrawerTab("closed")} aria-label="Close drawer" className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            {drawerTab === "compare" && (
              <div className="space-y-4">
                {compareItems.length === 0 ? (
                  <p className="py-8 text-center text-sm text-[var(--ink-muted)]">
                    Click <strong>Compare</strong> on any product across Storefronts or Chanikya Sabha to compare price, MOQ &amp; lead time side-by-side.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={diffOnly}
                          onChange={(e) => setDiffOnly(e.target.checked)}
                          className="accent-[var(--accent)]"
                        />
                        Highlight Differences Only
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            compareItems.forEach(addToCart);
                            setDrawerTab("cart");
                          }}
                          className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
                        >
                          Add All to Quote Basket →
                        </button>
                        <button type="button" onClick={clearCompare} className="text-xs text-[var(--ink-muted)] hover:underline cursor-pointer">
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                      <table className="w-full text-start text-xs">
                        <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]">
                          {table.getHeaderGroups().map((hg) => (
                            <tr key={hg.id}>
                              {hg.headers.map((header) => (
                                <th key={header.id} className="px-4 py-3 font-semibold text-[var(--gold-ink)] align-top">
                                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                                </th>
                              ))}
                            </tr>
                          ))}
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)]">
                          {table.getRowModel().rows.map((row) => (
                            <tr key={row.id} className="hover:bg-[var(--bg-hover)]">
                              {row.getVisibleCells().map((cell) => (
                                <td key={cell.id} className="px-4 py-3 text-[var(--ink-secondary)]">
                                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}

            {drawerTab === "cart" && (
              <div className="space-y-4">
                {sentMsg && (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] p-3 text-xs font-semibold text-[var(--ok)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" /> {sentMsg}
                  </div>
                )}
                {sendErr && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-xs text-[var(--bad)]">{sendErr}</div>}

                {cartItems.length === 0 ? (
                  <p className="py-8 text-center text-sm text-[var(--ink-muted)]">
                    Your Multi-Item Quote Basket is empty. Click <strong>+ Quote Cart</strong> on any Store Product or Search item.
                  </p>
                ) : (
                  <form onSubmit={handleBulkRfqSubmit} className="space-y-4">
                    <div className="space-y-2.5">
                      {cartItems.map((item) => {
                        const waDigits = (item.whatsapp || "").replace(/[^0-9]/g, "");
                        return (
                          <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[var(--ink-primary)] truncate">{item.title}</div>
                              <div className="text-[11px] text-[var(--ink-muted)]">
                                {item.trade_name} · {item.price_amount != null ? `${item.currency} ${item.price_amount.toLocaleString()}/${item.unit}` : "Quote"} · MOQ {item.moq}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="text-[11px] text-[var(--ink-muted)]">
                                Qty:
                                <input
                                  type="number"
                                  min={1}
                                  value={item.qty}
                                  onChange={(e) => updateCartQty(item.id, Number(e.target.value) || 1)}
                                  className="ms-1.5 w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 font-mono-tabular text-xs"
                                />
                              </label>
                              {waDigits && (
                                <a
                                  href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi ${item.trade_name}, requesting quote for ${item.qty} ${item.unit} of "${item.title}".`)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-full bg-[var(--ok)] px-2.5 py-1 text-[11px] font-semibold text-white"
                                >
                                  <MessageCircle className="h-3 w-3" /> WhatsApp
                                </a>
                              )}
                              <button
                                type="button"
                                aria-label={`Remove ${item.title}`}
                                onClick={() => removeFromCart(item.id)}
                                className="p-1.5 text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-4">
                      <input
                        required
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Your Name / Company *"
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                      />
                      <input
                        required
                        value={buyerContact}
                        onChange={(e) => setBuyerContact(e.target.value)}
                        placeholder="WhatsApp / Mobile / Email *"
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                      />
                      <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Delivery city, custom packaging, or target price notes…"
                        className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                      />
                      <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-[var(--ink-secondary)]">0% middleman markup · Delivered straight to each seller</span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowQuoteSheet(true)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-bold text-[var(--gold-ink)] cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5" /> Estimate PDF
                          </button>
                          <button
                            type="submit"
                            disabled={sending}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer disabled:opacity-50"
                          >
                            <Send className="h-3.5 w-3.5" />
                            {sending ? "Sending RFQ…" : `Send Direct RFQ (${cartItems.length} Items)`}
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {showQuoteSheet && (
        <QuoteGeneratorModal
          buyerName={buyerName}
          buyerContact={buyerContact}
          lines={cartItems.map((c) => ({
            title: c.title,
            seller: c.trade_name,
            qty: c.qty,
            unit: c.unit,
            unitPrice: c.price_amount ?? null,
            currency: c.currency,
          }))}
          notes={note}
          onClose={() => setShowQuoteSheet(false)}
        />
      )}
    </>
  );
}
