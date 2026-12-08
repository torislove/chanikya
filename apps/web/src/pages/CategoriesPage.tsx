import { useEffect, useMemo, useState } from "react";
import { Compass, Grid2X2, MapPin, Search, Sparkles } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { AllCategoryItem } from "../types";

export function CategoriesPage() {
  const { country, navigate } = useAppState();
  const [filterQ, setFilterQ] = useState("");
  const [cityTarget, setCityTarget] = useState("Guntur");
  const [sectorFilter, setSectorFilter] = useState("ALL");
  const [items, setItems] = useState<AllCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const activeCountry = country === "ALL" ? "IN" : country;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .allCategories({ country: activeCountry })
      .then((res) => {
        if (!cancelled) setItems(res.categories || []);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCountry]);

  const sectors = useMemo(() => {
    const unique = Array.from(new Set(items.map((it) => it.sector).filter(Boolean)));
    return ["ALL", ...unique];
  }, [items]);

  const visibleItems = useMemo(() => {
    const needle = filterQ.trim().toLowerCase();
    return items.filter((it) => {
      if (sectorFilter !== "ALL" && it.sector !== sectorFilter) return false;
      if (!needle) return true;
      return (
        it.name.toLowerCase().includes(needle) ||
        it.sector.toLowerCase().includes(needle) ||
        it.aliases.some((a) => a.toLowerCase().includes(needle))
      );
    });
  }, [items, filterQ, sectorFilter]);

  const openCategorySearch = (cat: AllCategoryItem) => {
    const citySuffix = cityTarget.trim() ? ` in ${cityTarget.trim()}` : "";
    navigate(`/omni?q=${encodeURIComponent(`${cat.query}${citySuffix}`)}&scope=all`);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-5">
      <header className="glass-liquid rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--gold-ink)]">
              <Grid2X2 className="h-3.5 w-3.5" /> {items.length} Business Categories · {activeCountry}
            </div>
            <h1 className="font-heading text-2xl font-bold text-[var(--ink-primary)]">
              Browse Every Trade, Store &amp; Specialist
            </h1>
            <p className="text-xs text-[var(--ink-muted)]">
              Pick any city or town below, choose a category card, and launch instant discovery across verified local listings.
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-[1.4fr_1fr]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              value={filterQ}
              onChange={(e) => setFilterQ(e.target.value)}
              placeholder="Filter categories (e.g., Paints, Photography, CNC, Dental, Solar…)"
              aria-label="Filter categories"
              className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] py-2.5 pl-10 pr-4 text-sm focus:border-[var(--border-gold)] focus:outline-none"
            />
          </div>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--brand-gold)]" />
            <input
              value={cityTarget}
              onChange={(e) => setCityTarget(e.target.value)}
              placeholder="City or town (e.g. Guntur, Chilakaluripet, Dubai)"
              aria-label="Target city or town"
              className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] py-2.5 pl-10 pr-4 text-sm focus:border-[var(--border-gold)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {sectors.map((sec) => {
            const active = sectorFilter === sec;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => setSectorFilter(sec)}
                className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition cursor-pointer ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
                }`}
              >
                {sec === "ALL" ? "All Sectors" : sec.replaceAll("_", " ")}
              </button>
            );
          })}
        </div>
      </header>

      {loading ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--ink-muted)]">
          Loading category catalog…
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center space-y-2">
          <p className="text-sm font-medium">No matching categories in the filter.</p>
          <button
            type="button"
            onClick={() => {
              setFilterQ("");
              setSectorFilter("ALL");
            }}
            className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => openCategorySearch(cat)}
              className="glass-liquid group flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:border-[var(--border-gold)] transition cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-heading text-sm font-bold text-[var(--ink-primary)] group-hover:text-[var(--gold-ink)]">
                    {cat.name}
                  </span>
                  <Compass className="h-4 w-4 text-[var(--brand-gold)] shrink-0 opacity-75 group-hover:opacity-100" />
                </div>
                <div className="text-[11px] font-medium capitalize text-[var(--brand-gold)]">
                  {cat.sector.replaceAll("_", " ")}
                </div>
                {cat.aliases.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {cat.aliases.slice(0, 4).map((al) => (
                      <span
                        key={al}
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] text-[var(--ink-muted)]"
                      >
                        {al}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--ink-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-[var(--brand-gold)]" />
                  Search {cityTarget.trim() || activeCountry}
                </span>
                <span className="font-semibold text-[var(--brand-gold)]">Explore →</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
