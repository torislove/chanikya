import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Briefcase,
  Building2,
  ExternalLink,
  GraduationCap,
  MapPin,
  MessageCircle,
  Phone,
  SlidersHorizontal,
  Sparkles,
  Volume2,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import {
  TrustBadge,
  VerificationBadge,
  contactHref,
  formatCountry,
  formatFreshness,
} from "../components/Badges";
import { BusinessDrawer } from "../components/BusinessDrawer";
import { MapPanel } from "../components/MapPanel";
import { ModeBarAboveSearch } from "../components/ModeBarAboveSearch";
import { BuddhiSparkIcon } from "../components/SanskritIcons";
import type { BuddhiResponse, OmniResponse, SearchScope } from "../types";

export function OmniResultsPage() {
  const { activeTab, country, navigate, openXrayFor, vault, toggleSaveBusiness, toggleSavePaper } = useAppState();
  const params = useMemo(() => new URLSearchParams(activeTab.route.split("?")[1] || ""), [activeTab.route]);

  const qParam = params.get("q") || "";
  const scopeParam = (params.get("scope") || "auto") as string;
  const aiParam = params.get("ai") === "1";

  const [queryInput, setQueryInput] = useState(qParam);
  const [data, setData] = useState<OmniResponse | null>(null);
  const [buddhi, setBuddhi] = useState<BuddhiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [showRefine, setShowRefine] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setQueryInput(qParam);
  }, [qParam]);

  useEffect(() => {
    if (!qParam.trim()) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    const apiScope = ["artha", "gurukul", "karya", "showcase"].includes(scopeParam) ? scopeParam : "auto";
    api
      .buddhiAsk({
        q: qParam.trim(),
        country: country !== "ALL" ? country : undefined,
        scope: apiScope,
      })
      .then((res) => {
        if (!cancelled) {
          setBuddhi(res);
          setData(res.intelligence);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not resolve intelligence");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [qParam, scopeParam, country, aiParam]);

  const speakSummary = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleSearchSubmit = (nextQ: string, scope: SearchScope) => {
    const trimmed = nextQ.trim();
    if (!trimmed) return;
    if (scope === "gurukul") {
      navigate(`/study?q=${encodeURIComponent(trimmed)}`);
      return;
    }
    if (scope === "karya") {
      navigate(`/jobs?q=${encodeURIComponent(trimmed)}`);
      return;
    }
    if (scope === "showcase") {
      navigate(`/showcase`);
      return;
    }
    navigate(`/omni?q=${encodeURIComponent(trimmed)}&scope=${scope}${scope === "buddhi" ? "&ai=1" : ""}`);
  };

  const parsed = data?.parsed;
  const cards = data?.businesses.cards || [];

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 space-y-5">
      <div className="mx-auto max-w-3xl">
        <ModeBarAboveSearch query={queryInput} onQueryChange={setQueryInput} onSubmit={handleSearchSubmit} />
      </div>

      {/* Auto-Detected Intelligence Chips + Quiet Optional Refine */}
      {parsed && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">Auto-Detected:</span>
            {(parsed.city || parsed.country) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-0.5 font-medium text-[var(--accent)]">
                <MapPin className="h-3 w-3" /> {[parsed.city, formatCountry(parsed.country)].filter(Boolean).join(", ")}
              </span>
            )}
            {parsed.category_name && (
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-medium">
                {parsed.category_name}
              </span>
            )}
            {parsed.host && (
              <span className="rounded-full border border-[color:rgba(52,199,145,0.4)] bg-[var(--ok-soft)] px-2.5 py-0.5 font-mono-tabular text-[var(--ok)]">
                X-Ray: {parsed.host}
              </span>
            )}
            <span className="text-[var(--ink-muted)]">Engine: {data?.engine}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowRefine(!showRefine)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> {showRefine ? "Hide Filters" : "Refine"}
          </button>
        </div>
      )}

      {showRefine && (
        <div className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 text-xs">
          <button type="button" onClick={() => navigate(`/search?q=${encodeURIComponent(qParam)}`)} className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 hover:border-[var(--border-gold)] cursor-pointer">
            Open Full Filter Matrix &amp; CSV/vCard Export →
          </button>
          <button type="button" onClick={() => navigate(`/study?q=${encodeURIComponent(qParam)}`)} className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 hover:border-[var(--border-gold)] cursor-pointer">
            Search Study &amp; Textbooks →
          </button>
          <button type="button" onClick={() => navigate("/jobs")} className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 hover:border-[var(--border-gold)] cursor-pointer">
            Browse All Karma Jobs →
          </button>
        </div>
      )}

      {loading && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--ink-muted)]">
          <Sparkles className="mx-auto mb-2 h-5 w-5 text-[var(--accent)] animate-pulse" />
          Gathering verified businesses, registry facts, jobs, showcase profiles &amp; open research…
        </div>
      )}

      {error && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-xs text-[var(--bad)]">{error}</div>}

      {/* Buddhi Grounded AI & Voice Brief */}
      {!loading && buddhi && (
        <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BuddhiSparkIcon className="h-4 w-4 text-[var(--accent)]" />
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
                Buddhi Intelligence Brief
              </span>
              <span className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                {buddhi.model}
              </span>
            </div>
            <button
              type="button"
              onClick={() => speakSummary(buddhi.speech_text)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium hover:border-[var(--border-gold)] cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              {speaking ? "Stop Speaking" : "Speak Answer"}
            </button>
          </div>
          <p className="text-sm leading-relaxed text-[var(--ink-primary)]">{buddhi.summary}</p>
          {buddhi.followups.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {buddhi.followups.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => handleSearchSubmit(f, "buddhi")}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-1 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Automatic X-Ray Dossier (when a domain is searched) */}
      {!loading && data?.xray && (
        <section className="rounded-2xl border border-[color:rgba(52,199,145,0.4)] bg-[var(--ok-soft)] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--ok)]">Automatic Domain X-Ray · {data.xray.host}</div>
            <div className="text-sm font-semibold">
              {data.xray.business?.name || data.xray.showcase?.display_name || "No entity matched this domain yet"}
            </div>
          </div>
          <button
            type="button"
            onClick={() => openXrayFor(data.xray!.host)}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
          >
            Open Full X-Ray Sidebar
          </button>
        </section>
      )}

      {/* Split Map + Businesses */}
      {!loading && cards.length > 0 && (
        <section className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
                Businesses &amp; Practitioners ({data?.businesses.total})
              </span>
              <button type="button" onClick={() => navigate(`/search?q=${encodeURIComponent(qParam)}`)} className="text-[var(--accent)] hover:underline cursor-pointer">
                View all &amp; export CSV/vCard →
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {cards.map((card) => {
                const fresh = formatFreshness(card.freshness_days);
                const saved = vault.businesses.some((b) => b.id === card.id);
                const phoneHref = contactHref(card.primary_contact_type, card.primary_contact);
                const waHref =
                  card.primary_contact && (card.primary_contact_type === "phone" || card.primary_contact_type === "whatsapp")
                    ? `https://wa.me/${card.primary_contact.replace(/[^0-9]/g, "")}`
                    : null;
                return (
                  <article
                    key={card.id}
                    onMouseEnter={() => setSelectedId(card.id)}
                    className="flex flex-col justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 hover:border-[var(--border-gold)] transition"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <button type="button" onClick={() => setDrawerId(card.id)} className="text-left text-sm font-semibold hover:text-[var(--accent)] cursor-pointer">
                          {card.name}
                        </button>
                        <VerificationBadge level={card.verification_level} />
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        <span className="capitalize">{card.kind}</span> · {[card.suburb, card.city, formatCountry(card.country)].filter(Boolean).join(", ")}
                      </div>
                      {card.primary_contact && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-tabular text-xs font-medium">{card.primary_contact}</span>
                          <TrustBadge trust={card.primary_contact_trust} />
                        </div>
                      )}
                      <div className={`text-[11px] ${fresh.stale ? "text-[var(--warn)]" : "text-[var(--ok)]"}`}>{fresh.text}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2 text-[11px]">
                      {phoneHref && (
                        <a href={phoneHref} className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1 font-medium">
                          <Phone className="h-3 w-3 text-[var(--ok)]" /> Call
                        </a>
                      )}
                      {waHref && (
                        <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1 font-medium">
                          <MessageCircle className="h-3 w-3 text-[var(--ok)]" /> WhatsApp
                        </a>
                      )}
                      <button type="button" onClick={() => toggleSaveBusiness(card)} className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1 cursor-pointer">
                        <Bookmark className="h-3 w-3" /> {saved ? "Saved" : "Save"}
                      </button>
                      <button type="button" onClick={() => setDrawerId(card.id)} className="ml-auto font-medium text-[var(--accent)] hover:underline cursor-pointer">
                        Evidence →
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          <div className="lg:sticky lg:top-4 lg:h-[420px]">
            <MapPanel cards={cards} selectedId={selectedId} onSelect={(id) => { setSelectedId(id); setDrawerId(id); }} />
          </div>
        </section>
      )}

      {/* Parallel Showcase, Jobs & Study Results */}
      {!loading && data && (
        <div className="grid gap-4 md:grid-cols-3">
          {data.showcase.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                <Building2 className="h-4 w-4" /> Verified Showcase ({data.showcase.length})
              </div>
              {data.showcase.map((p) => (
                <button key={p.handle} type="button" onClick={() => navigate(`/u/${p.handle}`)} className="block w-full rounded-xl border border-[var(--border-subtle)] p-2.5 text-left hover:border-[var(--border-gold)] cursor-pointer">
                  <div className="text-xs font-semibold">{p.display_name} <span className="font-mono-tabular text-[var(--accent)]">@{p.handle}</span></div>
                  <div className="text-[11px] text-[var(--ink-muted)]">{p.headline || p.profile_type}</div>
                </button>
              ))}
            </section>
          )}

          {data.jobs.items.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                <Briefcase className="h-4 w-4" /> Fee-Free Karma Jobs ({data.jobs.total})
              </div>
              {data.jobs.items.map((j) => (
                <button key={j.id} type="button" onClick={() => navigate("/jobs")} className="block w-full rounded-xl border border-[var(--border-subtle)] p-2.5 text-left hover:border-[var(--border-gold)] cursor-pointer">
                  <div className="text-xs font-semibold">{j.title}</div>
                  <div className="text-[11px] text-[var(--ink-muted)]">{j.employer_name} · {j.is_remote ? "Remote" : j.city || j.country}</div>
                </button>
              ))}
            </section>
          )}

          {data.study && data.study.items.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--info)]">
                <GraduationCap className="h-4 w-4" /> Gurukul Open Study ({data.study.count})
              </div>
              {data.study.items.map((item) => (
                <div key={item.url} className="rounded-xl border border-[var(--border-subtle)] p-2.5 space-y-1">
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold hover:text-[var(--accent)]">
                    {item.title} <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                  <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
                    <span>{item.source_label}</span>
                    <button type="button" onClick={() => toggleSavePaper(item)} className="text-[var(--accent)] hover:underline cursor-pointer">
                      Save to Vault
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}

          {data.news.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">Related Business News</div>
              {data.news.map((n) => (
                <a key={n.id} href={n.canonical_url} target="_blank" rel="noopener noreferrer" className="flex items-start justify-between gap-2 text-xs hover:text-[var(--accent)]">
                  <span>{n.headline}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                </a>
              ))}
            </section>
          )}
        </div>
      )}

      <BusinessDrawer businessId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}
