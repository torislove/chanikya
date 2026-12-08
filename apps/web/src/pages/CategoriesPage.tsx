import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Compass, Grid2X2, MapPin, Search, Sparkles } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { AllCategoryItem } from "../types";

export function CategoriesPage() {
  const { t } = useTranslation();
  const { country, navigate } = useAppState();
  const [filterQ, setFilterQ] = useState("");
  const [cityTarget, setCityTarget] = useState("Guntur");
  const [sectorFilter, setSectorFilter] = useState("ALL");
  const [laneFilter, setLaneFilter] = useState<"all" | "b2c" | "b2b" | "pro">("all");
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
      if (laneFilter !== "all" && (it.lane || "b2c") !== laneFilter) return false;
      if (!needle) return true;
      return (
        it.name.toLowerCase().includes(needle) ||
        it.sector.toLowerCase().includes(needle) ||
        it.aliases.some((a) => a.toLowerCase().includes(needle)) ||
        (it.subcategories || []).some((s) => s.toLowerCase().includes(needle))
      );
    });
  }, [items, filterQ, sectorFilter, laneFilter]);

  const openCategorySearch = (cat: AllCategoryItem, customQuery?: string) => {
    const baseQuery = (customQuery || cat.query).trim();
    const citySuffix = cityTarget.trim() ? ` in ${cityTarget.trim()}` : "";
    const laneSuffix = cat.lane && cat.lane !== "b2c" ? `&lane=${cat.lane}` : "";
    navigate(`/omni?q=${encodeURIComponent(`${baseQuery}${citySuffix}`)}&scope=business${laneSuffix}`);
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
              {t("cat_hero_title", "Browse Every Trade, Clinic & Supplier")}
            </h1>
            <p className="text-xs text-[var(--ink-muted)]">
              {t("cat_hero_explain", "Enter your town/city below and tap any trade or specialty chip to find contacts instantly.")}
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
          {(
            [
              { id: "all", label: "All Commerce Lanes" },
              { id: "b2c", label: "Local & Consumer (B2C)" },
              { id: "b2b", label: "Wholesale & Suppliers (B2B)" },
              { id: "pro", label: "Doctors & Specialists" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLaneFilter(item.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                laneFilter === item.id
                  ? "border border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)] font-semibold"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
              }`}
            >
              {item.label}
            </button>
          ))}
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
          {visibleItems.map((cat) => {
            const subList = (cat.subcategories && cat.subcategories.length > 0 ? cat.subcategories : cat.aliases) || [];
            return (
              <div
                key={cat.id}
                className="glass-liquid group flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:border-[var(--border-gold)] transition"
              >
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => openCategorySearch(cat)}
                    className="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <span className="font-heading text-sm font-bold text-[var(--ink-primary)] group-hover:text-[var(--gold-ink)] block">
                        {cat.name}
                      </span>
                      <span className="text-[11px] font-medium capitalize text-[var(--brand-gold)]">
                        {cat.sector.replaceAll("_", " ")} · {(cat.lane || "b2c").toUpperCase()}
                      </span>
                    </div>
                    <Compass className="h-4 w-4 text-[var(--brand-gold)] shrink-0 opacity-75 group-hover:opacity-100" />
                  </button>
                  {subList.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {subList.slice(0, 6).map((sub) => (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => openCategorySearch(cat, sub)}
                          title={`Search ${sub}`}
                          className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--gold-ink)] cursor-pointer"
                        >
                          {sub}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => openCategorySearch(cat)}
                  className="flex w-full items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--ink-secondary)] hover:text-[var(--gold-ink)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="h-3 w-3 text-[var(--brand-gold)]" />
                    Search {cityTarget.trim() || activeCountry}
                  </span>
                  <span className="font-semibold text-[var(--brand-gold)]">Explore All →</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
