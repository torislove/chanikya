import { useTranslation } from "react-i18next";

export const WEB_SEARCH_MODES = [
  { id: "all", key: "lane_all", fallback: "All" },
  { id: "b2c", key: "lane_b2c", fallback: "Local (B2C)" },
  { id: "b2b", key: "lane_b2b", fallback: "Wholesale & Labs (B2B)" },
  { id: "sites", key: "nav_sites", fallback: "Websites" },
  { id: "business", key: "nav_businesses", fallback: "Businesses" },
  { id: "showcase", key: "lane_pro", fallback: "Doctors & Pros" },
  { id: "products", key: "nav_sabha", fallback: "Products" },
  { id: "news", key: "varta_tab_label", fallback: "Chanikya Vārtā (News)" },
] as const;

export type WebSearchMode = (typeof WEB_SEARCH_MODES)[number]["id"];

export function SearchModes({ mode, onChange }: { mode: WebSearchMode; onChange: (mode: WebSearchMode) => void }) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label="Search category" className="mx-auto flex max-w-2xl flex-wrap justify-center gap-1 sm:gap-2">
      {WEB_SEARCH_MODES.map(({ id, key, fallback }) => (
        <button key={id} type="button" aria-pressed={id === mode} onClick={() => onChange(id)}
          className="min-h-9 rounded-full border border-transparent px-3 text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] aria-pressed:border-[var(--search-mode-edge)] aria-pressed:bg-[var(--search-mode-surface)] aria-pressed:text-[var(--ink-primary)] cursor-pointer">
          {t(key) || fallback}
        </button>
      ))}
    </div>
  );
}
