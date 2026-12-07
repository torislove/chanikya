import { useEffect, useMemo, useState } from "react";
import { Bookmark, Check, Copy, ExternalLink, GraduationCap, Search } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { GurukulItem, GurukulSource } from "../types";

export function StudyPage() {
  const { activeTab, vault, toggleSavePaper } = useAppState();
  const initialQ = useMemo(
    () => new URLSearchParams(activeTab.route.split("?")[1] || "").get("q") || "",
    [activeTab.route],
  );

  const [query, setQuery] = useState(initialQ);
  const [sources, setSources] = useState<GurukulSource[]>([]);
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [openAccessOnly, setOpenAccessOnly] = useState(false);
  const [results, setResults] = useState<GurukulItem[]>([]);
  const [errors, setErrors] = useState<Array<{ source: string; detail: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [catalogue, setCatalogue] = useState<{
    policies: Record<string, string>;
    sources: Array<{ id: string; name: string; pillar: string; license: string; policy: string; url: string; note: string }>;
  } | null>(null);

  useEffect(() => {
    api.gurukulSources().then((res) => {
      setSources(res.sources);
      setSelectedSources(res.sources.filter((s) => s.default).map((s) => s.id));
    }).catch(() => undefined);
    api.sources().then(setCatalogue).catch(() => undefined);
  }, []);

  const runSearch = async (qTerm: string, srcs: string[]) => {
    if (qTerm.trim().length < 2 || !srcs.length) return;
    setLoading(true);
    setSearchError(null);
    try {
      const res = await api.gurukulSearch({ q: qTerm.trim(), sources: srcs.join(","), limit: 10 });
      setResults(res.items);
      setErrors(res.errors);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Study search failed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQ && selectedSources.length) {
      setQuery(initialQ);
      runSearch(initialQ, selectedSources);
    }
  }, [initialQ, selectedSources.length]);

  const copyBibtex = (item: GurukulItem) => {
    const slug = item.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14) || "ref";
    const bib = `@misc{${slug}${item.year || ""},\n  title={${item.title}},\n  author={${item.authors || "Unknown"}},\n  year={${item.year || "n.d."}},\n  url={${item.url}}\n}`;
    navigator.clipboard?.writeText(bib).catch(() => undefined);
    setCopiedUrl(item.url);
    window.setTimeout(() => setCopiedUrl(null), 1800);
  };

  const visibleItems = openAccessOnly ? results.filter((i) => i.open_access) : results;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--info)]">
            <GraduationCap className="h-4 w-4" /> Gurukul · Open Study &amp; Research
          </div>
          <h1 className="mt-1 text-xl font-semibold">Papers, open textbooks &amp; code without paywall tricks</h1>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Every result declares its licence and links directly to the publisher. Clippings stay in your local Vault.
          </p>
        </div>
      </div>

      {/* Federated Search Box */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query, selectedSources);
          }}
          className="flex flex-wrap gap-2"
        >
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. retrieval augmented generation, organic chemistry, linear algebra…"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] py-2 pl-9 pr-3 text-sm focus:border-[var(--border-gold)] focus:outline-none"
            />
          </div>
          <button type="submit" className="rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
            Search Sources
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {sources.map((src) => {
              const on = selectedSources.includes(src.id);
              return (
                <button
                  key={src.id}
                  type="button"
                  title={src.licence}
                  onClick={() =>
                    setSelectedSources((prev) =>
                      prev.includes(src.id) ? prev.filter((x) => x !== src.id) : [...prev, src.id],
                    )
                  }
                  className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer transition ${
                    on
                      ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {src.label}
                </button>
              );
            })}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={openAccessOnly}
              onChange={(e) => setOpenAccessOnly(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Open access only
          </label>
        </div>

        {searchError && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-xs text-[var(--bad)]">{searchError}</div>}
        {errors.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {errors.map((e) => (
              <span key={e.source} className="rounded-md border border-[var(--border-gold)] bg-[var(--warn-soft)] px-2 py-0.5 text-[11px] text-[var(--warn)]">
                {e.source} unavailable ({e.detail})
              </span>
            ))}
          </div>
        )}

        {loading && <p className="text-xs text-[var(--ink-muted)]">Querying selected open sources in parallel…</p>}

        {!loading && visibleItems.length > 0 && (
          <div className="divide-y divide-[var(--border-subtle)]">
            {visibleItems.map((item) => {
              const saved = vault.papers.some((p) => p.url === item.url);
              const copied = copiedUrl === item.url;
              return (
                <article key={item.url} className="py-3.5 first:pt-1 last:pb-0 space-y-1.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)]"
                    >
                      {item.title} <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    </a>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] uppercase">{item.source_label}</span>
                      {item.year && <span className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono-tabular text-[10px]">{item.year}</span>}
                      {item.open_access && <span className="rounded border border-[color:rgba(52,199,145,0.4)] bg-[var(--ok-soft)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--ok)]">Open Access</span>}
                    </div>
                  </div>
                  {item.authors && <div className="text-xs text-[var(--ink-muted)]">{item.authors}</div>}
                  {item.summary && <p className="text-xs text-[var(--ink-secondary)]">{item.summary}</p>}
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
                    <span className="text-[var(--ink-muted)]">{item.licence}</span>
                    <button
                      type="button"
                      onClick={() => copyBibtex(item)}
                      className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      {copied ? <Check className="h-3 w-3 text-[var(--ok)]" /> : <Copy className="h-3 w-3" />}
                      {copied ? "BibTeX copied" : "Copy BibTeX"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSavePaper(item)}
                      className={`inline-flex items-center gap-1 cursor-pointer ${saved ? "text-[var(--accent)] font-medium" : "text-[var(--ink-secondary)] hover:text-[var(--accent)]"}`}
                    >
                      <Bookmark className="h-3 w-3" /> {saved ? "Saved in Vault" : "Save to Vault"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Open Knowledge Licence Catalogue */}
      {catalogue && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Source &amp; Licence Directory</h2>
            <span className="text-xs text-[var(--ink-muted)]">{catalogue.sources.length} vetted open sources</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {catalogue.sources.map((src) => (
              <a
                key={src.id}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5 space-y-1.5 hover:border-[var(--border-gold)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">{src.name}</span>
                  <span className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--ok)]">
                    {src.policy.replaceAll("_", " ")}
                  </span>
                </div>
                <div className="text-[11px] font-medium text-[var(--accent)]">{src.license}</div>
                <p className="text-xs text-[var(--ink-muted)]">{src.note}</p>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
