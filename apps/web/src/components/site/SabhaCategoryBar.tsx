import { useEffect, useState } from "react";
import { Bell, Check, Search, Tag } from "lucide-react";
import { api } from "../../api/client";
import type { CategoryItem } from "../../types";

interface SabhaCategoryBarProps {
  subscribedCategories: Array<{ category_id: string; category_name: string }>;
  activeCategory: string;
  onSelectCategory: (catName: string) => void;
  onToggleSubscribe: (cat: { category_id: string; category_name: string }) => void;
}

const FEATURED_CATS = [
  { id: "dentists", name: "Dentists" },
  { id: "cnc-machining", name: "CNC Machining" },
  { id: "packaging", name: "Packaging" },
  { id: "spices-agri", name: "Spices & Agri Exports" },
  { id: "chartered-accountants", name: "Chartered Accountants" },
  { id: "logistics", name: "Logistics & Freight" },
  { id: "solar-installers", name: "Solar" },
  { id: "restaurants", name: "Restaurants" },
];

export function SabhaCategoryBar({
  subscribedCategories,
  activeCategory,
  onSelectCategory,
  onToggleSubscribe,
}: SabhaCategoryBarProps) {
  const [catSearch, setCatSearch] = useState("");
  const [results, setResults] = useState<CategoryItem[]>([]);

  useEffect(() => {
    const q = catSearch.trim();
    if (!q) {
      setResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      api
        .categories({ q })
        .then((res) => setResults(res.categories.slice(0, 10)))
        .catch(() => undefined);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [catSearch]);

  const subIds = new Set(subscribedCategories.map((c) => c.category_id.toLowerCase()));

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--brand-gold)]">
          <Bell className="h-3.5 w-3.5" />
          Follow Interested Categories ({subscribedCategories.length} subscribed)
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={catSearch}
            onChange={(e) => setCatSearch(e.target.value)}
            placeholder="Search all 86+ categories to follow or filter…"
            className="w-full pl-8 pr-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] text-xs text-[var(--ink-primary)]"
          />
        </div>
      </div>

      {/* Live Search Matches across all 86+ Categories */}
      {results.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
          {results.map((cat) => {
            const isSub = subIds.has(cat.id.toLowerCase());
            return (
              <div
                key={cat.id}
                className="inline-flex items-center rounded-full border border-[var(--border-gold)] bg-[var(--bg-canvas)] text-xs overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => onSelectCategory(activeCategory === cat.name ? "" : cat.name)}
                  className="px-2.5 py-1 hover:bg-[var(--accent-soft)] text-[var(--ink-primary)] font-medium cursor-pointer"
                >
                  {cat.name}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSubscribe({ category_id: cat.id, category_name: cat.name })}
                  className={`px-2 py-1 border-l border-[var(--border-subtle)] text-[11px] font-semibold cursor-pointer ${
                    isSub ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-[var(--accent-soft)] text-[var(--brand-gold)]"
                  }`}
                >
                  {isSub ? "✓ Subscribed" : "+ Subscribe"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Category Pills (Filter + 1-Click Subscribe) */}
      <div className="flex flex-wrap items-center gap-1.5">
        {activeCategory && (
          <button
            type="button"
            onClick={() => onSelectCategory("")}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-bold text-[var(--accent-ink)] cursor-pointer"
          >
            <Tag className="h-3 w-3" /> {activeCategory} ×
          </button>
        )}
        {FEATURED_CATS.map((cat) => {
          const isSub = subIds.has(cat.id.toLowerCase());
          const isActive = activeCategory.toLowerCase() === cat.name.toLowerCase();
          return (
            <div
              key={cat.id}
              className={`inline-flex items-center rounded-full border text-[11px] overflow-hidden transition ${
                isActive
                  ? "border-[var(--brand-gold)] bg-[var(--accent-soft)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectCategory(isActive ? "" : cat.name)}
                className="px-2.5 py-1 text-[var(--ink-primary)] hover:text-[var(--brand-gold)] font-medium cursor-pointer"
              >
                {cat.name}
              </button>
              <button
                type="button"
                title={isSub ? `Unsubscribe from ${cat.name}` : `Subscribe to ${cat.name} updates`}
                onClick={() => onToggleSubscribe({ category_id: cat.id, category_name: cat.name })}
                className={`px-2 py-1 border-l border-[var(--border-subtle)] font-semibold cursor-pointer ${
                  isSub ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "text-[var(--brand-gold)] hover:bg-[var(--accent-soft)]"
                }`}
              >
                {isSub ? <Check className="h-3 w-3" /> : "+"}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
