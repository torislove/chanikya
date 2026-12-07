import { useState } from "react";
import { Check, Copy, FileText, Printer, X } from "lucide-react";

export interface QuoteLineItem {
  title: string;
  seller: string;
  qty: number;
  unit: string;
  unitPrice: number | null;
  currency: string;
}

interface QuoteGeneratorModalProps {
  buyerName: string;
  buyerContact: string;
  lines: QuoteLineItem[];
  notes?: string;
  onClose: () => void;
}

export function QuoteGeneratorModal({ buyerName, buyerContact, lines, notes, onClose }: QuoteGeneratorModalProps) {
  const [taxPct, setTaxPct] = useState(18);
  const [validityDays, setValidityDays] = useState(14);
  const [copied, setCopied] = useState(false);

  const quoteRef = `CNK-QT-${Date.now().toString().slice(-6)}`;
  const today = new Date().toLocaleDateString();
  const currency = lines[0]?.currency || "INR";
  const subtotal = lines.reduce((sum, l) => sum + (l.unitPrice ? l.unitPrice * l.qty : 0), 0);
  const taxAmount = Math.round(subtotal * (taxPct / 100));
  const grandTotal = subtotal + taxAmount;

  const plainSummary = [
    `PROFORMA ESTIMATE (${quoteRef}) · ${today}`,
    `Buyer: ${buyerName || "Valued Buyer"} (${buyerContact || "Direct Contact"})`,
    ...lines.map(
      (l) =>
        `- ${l.title} (${l.seller}): ${l.qty} ${l.unit} × ${l.unitPrice != null ? `${l.currency} ${l.unitPrice}` : "Quote"}`,
    ),
    subtotal > 0 ? `Subtotal: ${currency} ${subtotal.toLocaleString()} + ${taxPct}% Tax (${currency} ${taxAmount.toLocaleString()}) = ${currency} ${grandTotal.toLocaleString()}` : "Custom Quotation Requested",
    `Valid for ${validityDays} days · 0% Commission via Chanikya Business Browser`,
  ].join("\n");

  const copySummary = () => {
    navigator.clipboard?.writeText(plainSummary).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Branded Proforma Quote Generator"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[var(--border-gold)] bg-white text-zinc-900 p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-2 border-b border-zinc-200 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700">
              <FileText className="h-4 w-4" /> Chanikya Proforma Quotation / Estimate
            </div>
            <h3 className="font-heading text-xl font-bold mt-0.5">{quoteRef}</h3>
            <p className="text-xs text-zinc-500">Issued: {today} · Valid for {validityDays} days · 0% Marketplace Markup</p>
          </div>
          <div className="no-print flex items-center gap-2">
            <button
              type="button"
              onClick={copySummary}
              className="inline-flex items-center gap-1 rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy Text"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
            <button type="button" onClick={onClose} aria-label="Close quote sheet" className="p-1.5 rounded-lg hover:bg-zinc-100 cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-xs">
          <div>
            <div className="font-bold text-zinc-500 uppercase text-[10px]">Prepared For</div>
            <div className="font-semibold text-sm mt-0.5">{buyerName || "Prospective Buyer"}</div>
            <div className="text-zinc-600">{buyerContact || "Direct Chanikya Contact"}</div>
          </div>
          <div className="no-print flex flex-wrap items-center gap-3 sm:justify-end">
            <label className="text-[11px] font-semibold text-zinc-600">
              GST / Tax %:
              <input
                type="number"
                min={0}
                max={40}
                value={taxPct}
                onChange={(e) => setTaxPct(Math.max(0, Number(e.target.value) || 0))}
                className="ms-1.5 w-14 rounded-lg border border-zinc-300 bg-white px-2 py-1 font-mono-tabular text-xs"
              />
            </label>
            <label className="text-[11px] font-semibold text-zinc-600">
              Validity (days):
              <input
                type="number"
                min={1}
                max={90}
                value={validityDays}
                onChange={(e) => setValidityDays(Math.max(1, Number(e.target.value) || 7))}
                className="ms-1.5 w-14 rounded-lg border border-zinc-300 bg-white px-2 py-1 font-mono-tabular text-xs"
              />
            </label>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-200">
          <table className="w-full text-start text-xs">
            <thead className="bg-zinc-100 border-b border-zinc-200 text-zinc-700">
              <tr>
                <th className="px-3 py-2.5 font-bold">Item &amp; Seller</th>
                <th className="px-3 py-2.5 font-bold text-end">Qty</th>
                <th className="px-3 py-2.5 font-bold text-end">Unit Price</th>
                <th className="px-3 py-2.5 font-bold text-end">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {lines.map((l, i) => (
                <tr key={i}>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold">{l.title}</div>
                    <div className="text-[11px] text-zinc-500">{l.seller}</div>
                  </td>
                  <td className="px-3 py-2.5 text-end font-mono-tabular">{l.qty} {l.unit}</td>
                  <td className="px-3 py-2.5 text-end font-mono-tabular">
                    {l.unitPrice != null ? `${l.currency} ${l.unitPrice.toLocaleString()}` : "TBD"}
                  </td>
                  <td className="px-3 py-2.5 text-end font-mono-tabular font-semibold">
                    {l.unitPrice != null ? `${l.currency} ${(l.unitPrice * l.qty).toLocaleString()}` : "Quote"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {subtotal > 0 && (
          <div className="flex flex-col items-end gap-1 text-xs font-mono-tabular">
            <div>Subtotal: <strong>{currency} {subtotal.toLocaleString()}</strong></div>
            <div className="text-zinc-600">Tax ({taxPct}%): {currency} {taxAmount.toLocaleString()}</div>
            <div className="text-base font-bold text-amber-700 border-t border-zinc-200 pt-1">
              Estimated Total: {currency} {grandTotal.toLocaleString()}
            </div>
          </div>
        )}

        {notes && <div className="text-xs text-zinc-600 border-t border-zinc-200 pt-3"><strong>Terms / Notes:</strong> {notes}</div>}
      </div>
    </div>
  );
}
