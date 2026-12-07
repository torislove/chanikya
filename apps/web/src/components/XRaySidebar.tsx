import { useEffect, useState } from "react";
import { Building2, ExternalLink, Globe, Phone, ShieldCheck, Sparkles, Users, X } from "lucide-react";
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
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not check website.");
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
      aria-label="Website Check Sidebar"
      className="relative z-20 flex h-full w-full sm:w-[340px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--ink-primary)]" />
          <span className="font-heading text-xs font-semibold text-[var(--ink-primary)]">Business Website Check</span>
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
            placeholder="Check domain (e.g. company.com)"
            className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
          >
            Check
          </button>
        </div>
      </form>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading && <p className="text-xs text-[var(--ink-muted)]">Checking verified business index…</p>}
        {error && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-xs text-[var(--bad)]">{error}</div>}

        {!loading && !error && data && (
          <>
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
              <div className="flex items-center gap-2 min-w-0">
                <Globe className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
                <span className="truncate font-mono-tabular text-xs font-medium">{data.host}</span>
              </div>
              <span className={`text-[11px] font-semibold ${data.found ? "text-[var(--ok)]" : "text-[var(--ink-muted)]"}`}>
                {data.found ? "Found" : "Not listed"}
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
              <div className="space-y-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-panel)] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[var(--ink-primary)]">Showcase Page</span>
                  <VerificationBadge level={data.showcase.verification_level} />
                </div>
                <div className="text-sm font-semibold">{data.showcase.display_name}</div>
                {data.showcase.headline && <p className="text-xs text-[var(--ink-secondary)]">{data.showcase.headline}</p>}
                <button
                  type="button"
                  onClick={() => navigate(`/u/${data.showcase!.handle}`)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ink-primary)] hover:underline cursor-pointer"
                >
                  Open @{data.showcase.handle} <ExternalLink className="h-3 w-3" />
                </button>
              </div>
            )}

            {data.contacts.length > 0 && (
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                  <Phone className="h-3.5 w-3.5" /> Direct Contacts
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
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                  <Building2 className="h-3.5 w-3.5" /> Public Registry Records
                </div>
                {data.registries.map((r, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="uppercase text-[var(--ink-muted)]">{r.authority}</span>
                    <span className="font-mono-tabular text-[var(--ink-primary)]">{r.identifier}</span>
                    <span className="text-[10px] uppercase text-[var(--ok)]">{r.status}</span>
                  </div>
                ))}
              </div>
            )}

            {data.affiliated_profiles && data.affiliated_profiles.length > 0 && (
              <div className="space-y-2 rounded-xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--gold-ink)]">
                  <Users className="h-3.5 w-3.5" /> Verified Team &amp; Affiliated Makers
                </div>
                <div className="space-y-1.5">
                  {data.affiliated_profiles.map((pro) => (
                    <button
                      key={pro.handle}
                      type="button"
                      onClick={() => navigate(`/u/${pro.handle}`)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-left text-xs hover:border-[var(--border-gold)] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--ink-primary)] truncate">{pro.display_name}</div>
                        <div className="text-[10px] text-[var(--ink-muted)] truncate">@{pro.handle} · {pro.city || pro.country}</div>
                      </div>
                      <VerificationBadge level={pro.verification_level} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {data.nearby_suppliers && data.nearby_suppliers.length > 0 && (
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Nearby Complementary Suppliers
                </div>
                <div className="space-y-1.5">
                  {data.nearby_suppliers.map((sup) => (
                    <div
                      key={sup.id}
                      onClick={() => navigate(`/search?q=${encodeURIComponent(sup.name)}`)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs hover:border-[var(--border-gold)] cursor-pointer"
                    >
                      <div className="font-semibold text-[var(--ink-primary)] truncate">{sup.name}</div>
                      <div className="text-[10px] text-[var(--ink-muted)] truncate">
                        {[sup.category_id, sup.city, sup.country].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!data.found && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 space-y-2">
                <p className="text-xs text-[var(--ink-secondary)]">
                  <span className="font-mono-tabular">{data.host}</span> is not listed yet.
                </p>
                <button
                  type="button"
                  onClick={() => navigate(`/add?name=${encodeURIComponent(data.host)}`)}
                  className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
                >
                  List or claim this business (Free)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
