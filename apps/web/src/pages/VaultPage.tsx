import { Bookmark, Building2, Download, ExternalLink, GraduationCap, Trash2 } from "lucide-react";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";

export function VaultPage() {
  const { vault, toggleSaveBusiness, toggleSavePaper, removeBookmark, navigate } = useAppState();

  const exportVaultJson = () => {
    const blob = new Blob([JSON.stringify(vault, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chanikya-local-vault.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
            <Bookmark className="h-4 w-4" /> Local-First Vault
          </div>
          <h1 className="mt-1 text-xl font-semibold">Your saved businesses, research papers &amp; bookmarks — stored locally</h1>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Zero cloud lock-in, zero account required. Export your entire vault as JSON anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={exportVaultJson}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2 text-xs font-medium hover:border-[var(--border-gold)] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Export JSON
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Saved Businesses */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
            <Building2 className="h-4 w-4" /> Saved Businesses ({vault.businesses.length})
          </div>
          {vault.businesses.length ? (
            <div className="space-y-2.5">
              {vault.businesses.map((b) => (
                <div key={b.id} className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold">{b.name}</div>
                    <div className="text-xs text-[var(--ink-muted)]">
                      {[b.city, formatCountry(b.country)].filter(Boolean).join(", ")} · {b.primary_contact || "No contact"}
                    </div>
                    <VerificationBadge level={b.verification_level} />
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSaveBusiness(b)}
                    className="rounded-lg p-1 text-[var(--ink-muted)] hover:text-[var(--bad)] cursor-pointer"
                    title="Remove"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--ink-muted)]">Save businesses from Discovery cards to build your clean prospecting list.</p>
          )}
        </section>

        {/* Saved Research Papers */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[var(--info)]">
            <GraduationCap className="h-4 w-4" /> Saved Study Papers ({vault.papers.length})
          </div>
          {vault.papers.length ? (
            <div className="space-y-2.5">
              {vault.papers.map((p) => (
                <div key={p.url} className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3">
                  <div className="space-y-1 min-w-0">
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold hover:text-[var(--accent)]">
                      {p.title} <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                    <div className="text-[11px] text-[var(--ink-muted)]">{p.source_label} · {p.year || "undated"} · {p.licence}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSavePaper(p)}
                    className="rounded-lg p-1 text-[var(--ink-muted)] hover:text-[var(--bad)] cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--ink-muted)]">Save papers and textbooks from Gurukul Study.</p>
          )}
        </section>
      </div>

      {/* Bookmarks */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Bookmarks ({vault.bookmarks.length})</h2>
        {vault.bookmarks.length ? (
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {vault.bookmarks.map((bm) => (
              <div key={bm.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs">
                <button type="button" onClick={() => navigate(bm.route)} className="truncate font-medium hover:text-[var(--accent)] cursor-pointer">
                  {bm.title}
                </button>
                <button type="button" onClick={() => removeBookmark(bm.id)} className="text-[var(--ink-muted)] hover:text-[var(--bad)] cursor-pointer">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--ink-muted)]">Click the bookmark star in the browser toolbar to save any route.</p>
        )}
      </section>
    </div>
  );
}
