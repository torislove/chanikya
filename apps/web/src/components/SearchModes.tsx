export const WEB_SEARCH_MODES = [
  { id: "all", label: "All" },
  { id: "sites", label: "Websites" },
  { id: "business", label: "Businesses" },
  { id: "showcase", label: "People" },
  { id: "products", label: "Products" },
  { id: "news", label: "Company news" },
  { id: "ai", label: "AI" },
] as const;

export type WebSearchMode = (typeof WEB_SEARCH_MODES)[number]["id"];

export function SearchModes({ mode, onChange }: { mode: WebSearchMode; onChange: (mode: WebSearchMode) => void }) {
  return (
    <div role="group" aria-label="Search category" className="mx-auto flex max-w-2xl flex-wrap justify-center gap-1 sm:gap-2">
      {WEB_SEARCH_MODES.map(({ id, label }) => (
        <button key={id} type="button" aria-pressed={id === mode} onClick={() => onChange(id)}
          className="min-h-9 rounded-full border border-transparent px-3 text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] aria-pressed:border-[var(--search-mode-edge)] aria-pressed:bg-[var(--search-mode-surface)] aria-pressed:text-[var(--ink-primary)]">
          {label}
        </button>
      ))}
    </div>
  );
}
