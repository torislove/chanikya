import { useEffect, useState } from "react";
import { Building2, ExternalLink, Globe, Newspaper, Phone, ShieldCheck, X } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { XRayResult } from "../types";
import { TrustBadge, VerificationBadge, contactHref, formatCountry } from "./Badges";

export function XRaySidebar() {
  const { xrayOpen, setXrayOpen, xrayHost, setXrayHost, navigate } = useAppState();
  const [input, setInput] = useState(xrayHost);
  const [data, setData] = useState<XRayResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setInput(xrayHost);
  }, [xrayHost]);

  useEffect(() => {
    if (!xrayOpen || !xrayHost) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .xray(xrayHost)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to inspect host");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [xrayOpen, xrayHost]);

  if (!xrayOpen) return null;

  return (
    <aside
      aria-label="X-Ray Business Sidebar"
      className="flex h-full w-full sm:w-[340px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-chrome)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">X-Ray Intelligence</span>
        </div>
        <button
          type="button"
          onClick={() => setXrayOpen(false)}
          className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim()) setXrayHost(input.trim());
        }}
        className="border-b border-[var(--border-subtle)] p-3"
      >
        <div className="flex gap-1.5">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Inspect domain (e.g. company.in)"
            className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:border-[var(--border-gold)] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
          >
            Scan
          </button>
        </div>
      </form>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading && <p className="text-xs text-[var(--ink-muted)]">Scanning public registry &amp; index…</p>}
        {error && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-xs text-[var(--bad)]">{error}</div>}

        {!loading && !error && data && (
          <>
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
              <div className="flex items-center gap-2 min-w-0">
                <Globe className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
                <span className="truncate font-mono-tabular text-xs font-medium">{data.host}</span>
              </div>
              <span className={`text-[10px] font-semibold uppercase ${data.found ? "text-[var(--ok)]" : "text-[var(--ink-muted)]"}`}>
                {data.found ? "Matched" : "Unindexed"}
              </span>
            </div>

            {data.business && (
              <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{data.business.name}</h3>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {[data.business.city, formatCountry(data.business.country)].filter(Boolean).join(", ")}
                    </p>
                  </div>
                  <VerificationBadge level={data.business.verification_level} />
                </div>
                {data.business.description_owner && (
                  <p className="text-xs text-[var(--ink-secondary)]">{data.business.description_owner}</p>
                )}
              </div>
            )}

            {data.showcase && (
              <div className="space-y-2 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">Verified Showcase</span>
                  <VerificationBadge level={data.showcase.verification_level} />
                </div>
                <div className="text-sm font-semibold">{data.showcase.display_name}</div>
                {data.showcase.headline && <p className="text-xs text-[var(--ink-secondary)]">{data.showcase.headline}</p>}
                <button
                  type="button"
                  onClick={() => navigate(`/u/${data.showcase!.handle}`)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Open @{data.showcase.handle} <ExternalLink className="h-3 w-3" />
                </button>
              </div>
            )}

            {data.contacts.length > 0 && (
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  <Phone className="h-3.5 w-3.5" /> Direct Channels
                </div>
                <div className="space-y-1.5">
                  {data.contacts.map((c, i) => {
                    const href = contactHref(c.type, c.value);
                    return (
                      <div key={i} className="flex items-center justify-between gap-2 text-xs">
                        {href ? (
                          <a href={href} target="_blank" rel="noopener noreferrer" className="font-mono-tabular text-[var(--ink-primary)] hover:underline truncate">
                            {c.value}
                          </a>
                        ) : (
                          <span className="font-mono-tabular truncate">{c.value}</span>
                        )}
                        <TrustBadge trust={c.trust} />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {data.registries.length > 0 && (
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  <Building2 className="h-3.5 w-3.5" /> Registry Facts
                </div>
                {data.registries.map((r, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="uppercase text-[var(--ink-muted)]">{r.authority}</span>
                    <span className="font-mono-tabular text-[var(--ink-primary)]">{r.identifier}</span>
                    <span className="text-[10px] uppercase text-[var(--ok)]">{r.status}</span>
                  </div>
                ))}
                <p className="text-[11px] text-[var(--ink-muted)]">Registry facts show public status with date — never a legal guarantee.</p>
              </div>
            )}

            {data.news.length > 0 && (
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  <Newspaper className="h-3.5 w-3.5" /> Recent Headlines
                </div>
                {data.news.map((item) => (
                  <a
                    key={item.id}
                    href={item.canonical_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
                  >
                    {item.headline}
                  </a>
                ))}
              </div>
            )}

            {!data.found && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 space-y-2">
                <p className="text-xs text-[var(--ink-secondary)]">
                  No verified profile or indexed business matches <span className="font-mono-tabular">{data.host}</span> yet.
                </p>
                <button
                  type="button"
                  onClick={() => navigate(`/add?name=${encodeURIComponent(data.host)}`)}
                  className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
                >
                  List or claim this business
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
