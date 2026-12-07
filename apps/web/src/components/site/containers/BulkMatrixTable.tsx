import { useMemo } from "react";
import { flexRender } from "@tanstack/react-table";
import { type LegacyColumnDef, getCoreRowModel, useLegacyTable } from "@tanstack/react-table/legacy";
import { Columns3, MessageCircle, ShoppingBag } from "lucide-react";
import { type TrayProduct, useTradeTray } from "../../../context/TradeTrayContext";
import type { BusinessSiteProfile, StoreItem } from "../../../types";

interface BulkMatrixTableProps {
  profile: BusinessSiteProfile;
  items: StoreItem[];
  waDigits: string;
  onInquire: (item: StoreItem) => void;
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

export function BulkMatrixTable({ profile, items, waDigits, onInquire }: BulkMatrixTableProps) {
  const { toggleCompare, isCompared, addToCart } = useTradeTray();

  const columns = useMemo<LegacyColumnDef<StoreItem>[]>(
    () => [
      {
        accessorKey: "title",
        header: "SKU / Product Specification",
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center gap-2.5 min-w-[11rem]">
              {item.image_url && (
                <img src={item.image_url} alt={item.title} className="h-11 w-11 rounded-lg object-cover border border-[var(--border-subtle)] shrink-0" />
              )}
              <div className="min-w-0">
                <div className="font-semibold text-xs text-[var(--ink-primary)] truncate">{item.title}</div>
                <div className="text-[11px] text-[var(--ink-muted)] truncate">
                  {[item.sku_code, item.category, item.delivery_time].filter(Boolean).join(" · ") || item.trade_mode.toUpperCase()}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        id: "moq",
        header: "MOQ",
        cell: ({ row }) => (
          <span className="font-mono-tabular text-xs font-semibold">
            {row.original.moq} {row.original.unit}
          </span>
        ),
      },
      {
        id: "unit_price",
        header: "Base Rate",
        cell: ({ row }) => {
          const item = row.original;
          return (
            <span className="font-mono-tabular text-xs font-bold text-[var(--ink-primary)]">
              {item.price_amount != null ? `${item.currency} ${item.price_amount.toLocaleString()}` : "Quote"}
            </span>
          );
        },
      },
      {
        id: "bulk_tier",
        header: "10x Lot (-5%)",
        cell: ({ row }) => {
          const item = row.original;
          return (
            <span className="font-mono-tabular text-xs text-[var(--gold-ink)] font-semibold">
              {item.price_amount != null ? `${item.currency} ${Math.round(item.price_amount * 0.95).toLocaleString()}` : "Tier RFQ"}
            </span>
          );
        },
      },
      {
        id: "container_tier",
        header: "Container / FCL (-10%)",
        cell: ({ row }) => {
          const item = row.original;
          return (
            <span className="font-mono-tabular text-xs text-[var(--ok)] font-semibold">
              {item.price_amount != null ? `${item.currency} ${Math.round(item.price_amount * 0.9).toLocaleString()}` : "FOB / CIF"}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const item = row.original;
          const tray = toTray(profile, item);
          const compared = isCompared(item.id);
          return (
            <div className="flex flex-wrap items-center gap-1 justify-end">
              <button
                type="button"
                onClick={() => toggleCompare(tray)}
                className={`rounded-full border px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                  compared ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]" : "border-[var(--border-subtle)] text-[var(--ink-secondary)]"
                }`}
              >
                <Columns3 className="h-3 w-3 inline me-1" />
                {compared ? "Added" : "Compare"}
              </button>
              <button
                type="button"
                onClick={() => addToCart(tray)}
                className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2 py-1 text-[10px] font-bold text-[var(--gold-ink)] cursor-pointer"
              >
                <ShoppingBag className="h-3 w-3 inline me-1" /> + Quote
              </button>
              {waDigits && (
                <a
                  href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi ${profile.trade_name}, bulk container RFQ for "${item.title}" (MOQ ${item.moq}).`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-[var(--ok)] px-2.5 py-1 text-[10px] font-semibold text-white"
                >
                  <MessageCircle className="h-3 w-3 inline" />
                </a>
              )}
              <button
                type="button"
                onClick={() => onInquire(item)}
                className="rounded-full bg-[var(--accent)] px-2.5 py-1 text-[10px] font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                RFQ
              </button>
            </div>
          );
        },
      },
    ],
    [addToCart, isCompared, onInquire, profile, toggleCompare, waDigits],
  );

  const table = useLegacyTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)]">
      <table className="w-full text-start text-xs">
        <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((header) => (
                <th key={header.id} className="px-3 py-3 font-bold text-[var(--gold-ink)] whitespace-nowrap">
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
                <td key={cell.id} className="px-3 py-3">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
