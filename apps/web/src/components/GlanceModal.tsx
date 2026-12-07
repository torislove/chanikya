import { ExternalLink, X } from "lucide-react";
import { useAppState } from "../context/AppStateContext";

export function GlanceModal() {
  const { glanceItem, setGlanceItem } = useAppState();
  if (!glanceItem) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={() => setGlanceItem(null)}
    >
      <div
        role="dialog"
        aria-label="Glance quick preview"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-6 shadow-[var(--shadow-soft)] space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--accent)]">Glance Preview</span>
            <h2 className="mt-0.5 text-base font-semibold text-[var(--ink-primary)]">{glanceItem.title}</h2>
            {glanceItem.subtitle && <p className="text-xs text-[var(--ink-muted)]">{glanceItem.subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={() => setGlanceItem(null)}
            className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="space-y-2 text-xs text-[var(--ink-secondary)]">
          {glanceItem.details.map((line, i) => (
            <li key={i} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-3 py-2">
              {line}
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
          {glanceItem.url && (
            <a
              href={glanceItem.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)]"
            >
              Open Source <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {glanceItem.actionLabel && glanceItem.onAction && (
            <button
              type="button"
              onClick={() => {
                glanceItem.onAction!();
                setGlanceItem(null);
              }}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
            >
              {glanceItem.actionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
