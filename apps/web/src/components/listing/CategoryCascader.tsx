import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Layers, Search } from "lucide-react";
import { api } from "../../api/client";
import type { AllCategoriesResponse, AllCategoryItem, UmbrellaCatalogItem } from "../../types";

const catalogCache = new Map<string, AllCategoriesResponse>();

interface Props {
  country: string;
  value: string;
  umbrellaId?: string;
  compact?: boolean;
  placeholder?: string;
  onChange: (
    nextCategory: string,
    meta?: { umbrellaId?: string; umbrellaName?: string; subUmbrellaName?: string },
  ) => void;
}

export function CategoryCascader({
  country,
  value,
  umbrellaId,
  compact = false,
  placeholder = "Search 350+ umbrellas, trades & 1,100+ specialties (e.g. Labour Contractor, Dental Implant, Cotton Yarn…)",
  onChange,
}: Props) {
  const cc = (country && country !== "WW" && country.length === 2 ? country : "IN").toUpperCase();
  const [data, setData] = useState<AllCategoriesResponse | null>(() => catalogCache.get(cc) || null);
  const [selectedUmbrella, setSelectedUmbrella] = useState<string>(umbrellaId || "");
  const [searchText, setSearchText] = useState<string>(value || "");

  useEffect(() => {
    if (value && value !== searchText) setSearchText(value);
  }, [value]);

  useEffect(() => {
    if (umbrellaId && umbrellaId !== selectedUmbrella) setSelectedUmbrella(umbrellaId);
  }, [umbrellaId]);

  useEffect(() => {
    const cached = catalogCache.get(cc);
    if (cached) {
      setData(cached);
      return;
    }
    let cancelled = false;
    api
      .allCategories({ country: cc })
      .then((res) => {
        catalogCache.set(cc, res);
        if (!cancelled) setData(res);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [cc]);

  const umbrellas: UmbrellaCatalogItem[] = useMemo(() => data?.umbrellas || [], [data]);
  const categories: AllCategoryItem[] = useMemo(() => data?.categories || [], [data]);

  const subUmbrellas = useMemo(() => {
    if (!selectedUmbrella) return [];
    return categories.filter(
      (c) => c.parent_umbrella_id === selectedUmbrella || c.id === selectedUmbrella,
    );
  }, [categories, selectedUmbrella]);

  const activeUmbrellaObj = useMemo(
    () => umbrellas.find((u) => u.id === selectedUmbrella) || null,
    [umbrellas, selectedUmbrella],
  );

  const searchHits = useMemo(() => {
    const needle = searchText.trim().toLowerCase();
    if (!needle) {
      return subUmbrellas.slice(0, compact ? 6 : 12).map((c) => ({
        label: c.name,
        umbrellaId: c.parent_umbrella_id || c.id,
        umbrellaName: c.parent_umbrella_name || undefined,
        subUmbrella: c.sub_umbrella_name || undefined,
      }));
    }
    const hits: Array<{ label: string; umbrellaId?: string; umbrellaName?: string; subUmbrella?: string }> = [];
    const seen = new Set<string>();
    const addHit = (label: string, uId?: string, uName?: string, sName?: string) => {
      const k = label.trim().toLowerCase();
      if (!k || seen.has(k)) return;
      seen.add(k);
      hits.push({ label: label.trim(), umbrellaId: uId, umbrellaName: uName, subUmbrella: sName });
    };
    for (const cat of categories) {
      if (selectedUmbrella && cat.parent_umbrella_id !== selectedUmbrella && cat.id !== selectedUmbrella) {
        continue;
      }
      if (cat.name.toLowerCase().includes(needle)) {
        addHit(cat.name, cat.parent_umbrella_id || cat.id, cat.parent_umbrella_name || undefined, cat.sub_umbrella_name || undefined);
      }
      for (const sub of cat.subcategories || []) {
        if (sub.toLowerCase().includes(needle)) {
          addHit(sub, cat.parent_umbrella_id || cat.id, cat.parent_umbrella_name || cat.name, cat.name);
        }
      }
      if (hits.length >= (compact ? 10 : 18)) break;
    }
    return hits.slice(0, compact ? 10 : 18);
  }, [categories, subUmbrellas, searchText, selectedUmbrella, compact]);

  const subChips = useMemo(() => {
    const out: Array<{ label: string; subUmbrella?: string }> = [];
    const seen = new Set<string>();
    const push = (label: string, subUmbrella?: string) => {
      const clean = label.trim();
      const k = clean.toLowerCase();
      if (!clean || seen.has(k)) return;
      seen.add(k);
      out.push({ label: clean, subUmbrella });
    };
    if (activeUmbrellaObj) {
      for (const s of activeUmbrellaObj.subcategories || []) push(s, activeUmbrellaObj.name);
      for (const item of subUmbrellas) {
        if (!item.is_umbrella) push(item.name, item.sub_umbrella_name || item.name);
        for (const s of item.subcategories || []) push(s, item.name);
      }
    }
    return out.slice(0, compact ? 12 : 24);
  }, [activeUmbrellaObj, subUmbrellas, compact]);

  return (
    <div className="space-y-2.5">
      <div className={`grid gap-2 ${compact ? "sm:grid-cols-2" : "sm:grid-cols-[0.95fr_1.35fr]"}`}>
        <div className="relative">
          <Layers className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gold" />
          <select
            value={selectedUmbrella}
            aria-label="Select Umbrella Industry"
            onChange={(e) => {
              const uid = e.target.value;
              setSelectedUmbrella(uid);
              const uObj = umbrellas.find((u) => u.id === uid);
              if (uObj && !searchText.trim()) {
                setSearchText(uObj.name);
                onChange(uObj.name, { umbrellaId: uObj.id, umbrellaName: uObj.name });
              }
            }}
            className="w-full rounded-xl border border-border bg-card pl-8 pr-3 py-2 text-xs text-ink focus:border-gold focus:outline-none"
          >
            <option value="">All {umbrellas.length || 34} Umbrellas / Industries…</option>
            {umbrellas.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.subcategories.length})
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted" />
          <input
            value={searchText}
            onChange={(e) => {
              const next = e.target.value;
              setSearchText(next);
              onChange(next, activeUmbrellaObj ? { umbrellaId: activeUmbrellaObj.id, umbrellaName: activeUmbrellaObj.name } : undefined);
            }}
            placeholder={placeholder}
            className="w-full rounded-xl border border-border bg-card pl-8 pr-3 py-2 text-xs text-ink focus:border-gold focus:outline-none"
          />
        </div>
      </div>

      {value && !compact && (
        <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Selected trade / specialty: <span className="font-semibold">{value}</span>
          {activeUmbrellaObj ? <span className="text-muted">under {activeUmbrellaObj.name}</span> : null}
        </div>
      )}

      {selectedUmbrella && subChips.length > 0 && (
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-muted">
            Sub-Umbrellas &amp; Specialties under {activeUmbrellaObj?.name}:
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
            {subChips.map((chip) => {
              const active = value.toLowerCase() === chip.label.toLowerCase();
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    setSearchText(chip.label);
                    onChange(chip.label, {
                      umbrellaId: selectedUmbrella,
                      umbrellaName: activeUmbrellaObj?.name,
                      subUmbrellaName: chip.subUmbrella,
                    });
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition ${
                    active
                      ? "bg-gold/15 border-gold text-gold font-semibold"
                      : "bg-surface border-border text-ink hover:border-gold/50"
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {searchText.trim().length >= 2 && searchHits.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {searchHits.map((hit) => {
            const active = value.toLowerCase() === hit.label.toLowerCase();
            return (
              <button
                key={`${hit.umbrellaId || "hit"}-${hit.label}`}
                type="button"
                onClick={() => {
                  setSearchText(hit.label);
                  if (hit.umbrellaId) setSelectedUmbrella(hit.umbrellaId);
                  onChange(hit.label, {
                    umbrellaId: hit.umbrellaId,
                    umbrellaName: hit.umbrellaName,
                    subUmbrellaName: hit.subUmbrella,
                  });
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition ${
                  active
                    ? "bg-gold/15 border-gold text-gold font-semibold"
                    : "bg-surface border-border text-muted hover:text-ink hover:border-gold/40"
                }`}
              >
                {hit.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
