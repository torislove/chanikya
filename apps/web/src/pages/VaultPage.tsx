import { Bookmark, Building2, Download, Trash2 } from "lucide-react";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";

export function VaultPage() {
  const { vault, toggleSaveBusiness, navigate } = useAppState();

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(vault.businesses, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chanikya-saved-leads.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    const headers = ["Name", "City", "Country", "Contact", "Website", "Verification"];
    const rows = vault.businesses.map((b) =>
      [b.name, b.city || "", b.country, b.primary_contact || "", b.website || "", b.verification_level]
        .map((v) => `"${String(v).replaceAll('"', '""')}"`)
        .join(","),
    );
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chanikya-saved-leads.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-gold)]">
            <Bookmark className="h-4 w-4" /> Saved Business Leads
          </div>
          <h1 className="mt-1 font-heading text-2xl font-bold">Your saved businesses &amp; contacts</h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Stored privately on this device. Export your business leads as CSV or JSON anytime.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={!vault.businesses.length}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={exportJson}
            disabled={!vault.businesses.length}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-medium hover:border-[var(--border-strong)] disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> JSON
          </button>
        </div>
      </div>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
        <div className="flex items-center gap-1.5 font-heading text-sm font-semibold">
          <Building2 className="h-4 w-4 text-[var(--brand-gold)]" /> Saved Businesses ({vault.businesses.length})
        </div>
        {vault.businesses.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {vault.businesses.map((b) => (
              <div key={b.id} className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{b.name}</div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    {[b.suburb, b.city, formatCountry(b.country)].filter(Boolean).join(", ")} · {b.primary_contact || "No contact"}
                  </div>
                  <VerificationBadge level={b.verification_level} />
                </div>
                <button
                  type="button"
                  onClick={() => toggleSaveBusiness(b)}
                  className="rounded-lg p-1 text-[var(--ink-muted)] hover:text-[var(--bad)] cursor-pointer shrink-0"
                  title="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-6 text-center space-y-2">
            <p className="text-xs text-[var(--ink-muted)]">No saved businesses yet. Save businesses from search to build your outreach list.</p>
            <button
              type="button"
              onClick={() => navigate("/search")}
              className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
            >
              Search Businesses →
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
