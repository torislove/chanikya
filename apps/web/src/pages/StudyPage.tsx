import { useEffect, useMemo, useState } from "react";
import { Bookmark, Check, Copy, Eye, ExternalLink, GraduationCap, Search, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { KoshaVaultSvg, PatraScrollSvg } from "../components/PillarIcons";
import type { GurukulItem, GurukulSource } from "../types";

export function StudyPage() {
  const { activeTab, vault, toggleSavePaper, setGlanceItem, koshaNotes, saveKoshaNote, deleteKoshaNote, navigate, askBuddhi } = useAppState();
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

  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [patraOpen, setPatraOpen] = useState(false);
  const [patraName, setPatraName] = useState("");
  const [patraSkills, setPatraSkills] = useState("");
  const [patraSummary, setPatraSummary] = useState("");

  const [catalogue, setCatalogue] = useState<{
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

  const exportPatraJsonResume = () => {
    const resume = {
      basics: { name: patraName || "Student Name", summary: patraSummary },
      skills: patraSkills.split(",").map((s) => ({ name: s.trim() })).filter((s) => s.name),
      publications: vault.papers.map((p) => ({ name: p.title, url: p.url, releaseDate: String(p.year || "") })),
    };
    const blob = new Blob([JSON.stringify(resume, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "patra-json-resume.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleItems = openAccessOnly ? results.filter((i) => i.open_access) : results;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--u-gurukul)]">
            <GraduationCap className="h-4 w-4" /> Gurukul · Dedicated Student &amp; Research Universe
          </div>
          <h1 className="mt-1 text-xl font-semibold">Free papers, textbooks, offline Kosha notes &amp; Patra ATS Resume</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPatraOpen(!patraOpen)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[color:rgba(92,168,246,0.4)] bg-[var(--info-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--info)] cursor-pointer"
          >
            <PatraScrollSvg className="h-4 w-4" /> Patra ATS Resume
          </button>
          <button
            type="button"
            onClick={() => navigate("/jobs")}
            className="rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium hover:border-[var(--border-gold)] cursor-pointer"
          >
            Student Internships →
          </button>
        </div>
      </div>

      {/* Patra JSON Resume Quick Studio */}
      {patraOpen && (
        <section className="rounded-2xl border border-[color:rgba(92,168,246,0.4)] bg-[var(--bg-panel)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--info)]">
              <PatraScrollSvg className="h-4 w-4" /> Patra · Open-Source JSON Resume Builder
            </span>
            <button type="button" onClick={exportPatraJsonResume} className="rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
              Export JSON Resume ({vault.papers.length} papers attached)
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={patraName} onChange={(e) => setPatraName(e.target.value)} placeholder="Full name" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input value={patraSkills} onChange={(e) => setPatraSkills(e.target.value)} placeholder="Skills (Python, CAD, Thermodynamics…)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
          </div>
          <textarea value={patraSummary} onChange={(e) => setPatraSummary(e.target.value)} rows={2} placeholder="One-paragraph summary of projects and study focus…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
        </section>
      )}

      {/* Search + Kosha Split */}
      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(query, selectedSources);
            }}
            className="flex flex-wrap gap-2"
          >
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search OpenAlex, arXiv, PubMed, OpenStax, Gutenberg…"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] py-2 pl-9 pr-3 text-sm focus:border-[var(--border-gold)] focus:outline-none"
              />
            </div>
            <button type="submit" className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
              Search
            </button>
            {query.trim().length >= 2 && (
              <button
                type="button"
                onClick={() => askBuddhi(`Explain ${query} and recommend open textbooks`, { scope: "gurukul" })}
                className="rounded-xl border border-[color:rgba(92,168,246,0.4)] bg-[var(--info-soft)] px-3 py-2 text-xs font-semibold text-[var(--info)] cursor-pointer"
              >
                Ask Buddhi
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {sources.map((src) => {
                const on = selectedSources.includes(src.id);
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() =>
                      setSelectedSources((prev) =>
                        prev.includes(src.id) ? prev.filter((x) => x !== src.id) : [...prev, src.id],
                      )
                    }
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                      on ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-[var(--border-subtle)] text-[var(--ink-muted)]"
                    }`}
                  >
                    {src.label}
                  </button>
                );
              })}
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-secondary)] cursor-pointer">
              <input type="checkbox" checked={openAccessOnly} onChange={(e) => setOpenAccessOnly(e.target.checked)} className="accent-[var(--accent)]" />
              Open access
            </label>
          </div>

          {searchError && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-xs text-[var(--bad)]">{searchError}</div>}
          {errors.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {errors.map((e) => (
                <span key={e.source} className="rounded bg-[var(--warn-soft)] px-2 py-0.5 text-[11px] text-[var(--warn)]">
                  {e.source} unavailable
                </span>
              ))}
            </div>
          )}

          {loading && <p className="text-xs text-[var(--ink-muted)]">Querying free academic repositories…</p>}

          <div className="divide-y divide-[var(--border-subtle)]">
            {visibleItems.map((item) => {
              const saved = vault.papers.some((p) => p.url === item.url);
              const copied = copiedUrl === item.url;
              return (
                <article key={item.url} className="py-3.5 first:pt-1 last:pb-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold hover:text-[var(--accent)]">
                      {item.title} <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    </a>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] uppercase">{item.source_label}</span>
                      {item.open_access && <span className="rounded bg-[var(--ok-soft)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--ok)]">OA</span>}
                    </div>
                  </div>
                  {item.authors && <div className="text-xs text-[var(--ink-muted)]">{item.authors}</div>}
                  {item.summary && <p className="text-xs text-[var(--ink-secondary)] line-clamp-3">{item.summary}</p>}
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        setGlanceItem({
                          title: item.title,
                          subtitle: `${item.source_label} · ${item.year || "undated"} · ${item.licence}`,
                          details: [item.authors || "Authors unlisted", item.summary || "No abstract excerpt returned by metadata API."],
                          url: item.url,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[var(--info)] hover:underline cursor-pointer"
                    >
                      <Eye className="h-3 w-3" /> Glance
                    </button>
                    <button type="button" onClick={() => copyBibtex(item)} className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer">
                      {copied ? <Check className="h-3 w-3 text-[var(--ok)]" /> : <Copy className="h-3 w-3" />} {copied ? "Copied" : "BibTeX"}
                    </button>
                    <button type="button" onClick={() => toggleSavePaper(item)} className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer">
                      <Bookmark className="h-3 w-3" /> {saved ? "Saved" : "Save"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Kosha Offline Markdown Notes */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3 h-fit">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[var(--u-gurukul)]">
            <KoshaVaultSvg className="h-4 w-4" /> Kosha · Offline Study Notes
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!noteBody.trim()) return;
              saveKoshaNote(noteTitle, noteBody);
              setNoteTitle("");
              setNoteBody("");
            }}
            className="space-y-2"
          >
            <input value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="Topic / chapter title" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs" />
            <textarea value={noteBody} onChange={(e) => setNoteBody(e.target.value)} rows={4} placeholder="Write Markdown notes, formulas, or key takeaways offline…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-mono-tabular" />
            <button type="submit" className="rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
              Save Note Locally
            </button>
          </form>

          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            {koshaNotes.map((n) => (
              <div key={n.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span>{n.title}</span>
                  <button type="button" onClick={() => deleteKoshaNote(n.id)} className="text-[var(--ink-muted)] hover:text-[var(--bad)] cursor-pointer">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="whitespace-pre-line text-[11px] text-[var(--ink-secondary)]">{n.body}</p>
              </div>
            ))}
            {!koshaNotes.length && <p className="text-[11px] text-[var(--ink-muted)]">No study notes yet — saved 100% locally in your browser.</p>}
          </div>
        </section>
      </div>

      {catalogue && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Vetted Open Sources ({catalogue.sources.length})</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {catalogue.sources.map((src) => (
              <a key={src.id} href={src.url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3 space-y-1 hover:border-[var(--border-gold)]">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{src.name}</span>
                  <span className="text-[10px] uppercase text-[var(--ok)]">{src.policy.replaceAll("_", " ")}</span>
                </div>
                <div className="text-[11px] text-[var(--accent)]">{src.license}</div>
                <p className="text-[11px] text-[var(--ink-muted)]">{src.note}</p>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
