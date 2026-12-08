import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Bookmark,
  Building2,
  Columns2,
  ExternalLink,
  FolderOpen,
  MessageCircle,
  Phone,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, contactHref, formatCountry, formatFreshness } from "../components/Badges";
import type { VaultFolder } from "../types";

const FOLDERS: VaultFolder[] = ["All", "Suppliers", "Quotes", "Indie Makers", "Hiring"];

export function VaultPage() {
  const { t } = useTranslation();
  const {
    vault,
    toggleSaveBusiness,
    setSavedBusinessMeta,
    removeBookmark,
    navigate,
    openXrayFor,
  } = useAppState();
  const [activeFolder, setActiveFolder] = useState<VaultFolder>("All");
  const [compareMode, setCompareMode] = useState(false);

  const visibleBusinesses = useMemo(() => {
    if (activeFolder === "All") return vault.businesses;
    return vault.businesses.filter((b) => (vault.folders?.[b.id] || "Suppliers") === activeFolder);
  }, [vault.businesses, vault.folders, activeFolder]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-gold)]">
            <Bookmark className="h-4 w-4" /> Saved App Library
          </div>
          <h1 className="mt-1 font-heading text-2xl font-bold">
            {t("vault_hero_title", "Your Saved Businesses, Notes & Offline App Data")}
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Organized privately on your device inside Chanikya App — zero third-party tracking or paid ads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCompareMode((v) => !v)}
            disabled={visibleBusinesses.length < 2}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40 transition ${
              compareMode
                ? "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-primary)] hover:border-[var(--border-gold)]"
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            {compareMode ? "Card View" : "Compare Side-by-Side"}
          </button>
          <button
            type="button"
            onClick={() => navigate("/search")}
            className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
          >
            + Find &amp; Save More
          </button>
        </div>
      </div>

      {/* Smart Folders Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {FOLDERS.map((folder) => {
          const active = activeFolder === folder;
          return (
            <button
              key={folder}
              type="button"
              onClick={() => setActiveFolder(folder)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
                active
                  ? "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "liquid-glass-pill text-[var(--ink-secondary)]"
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>{folder}</span>
            </button>
          );
        })}
      </div>

      {/* Saved Businesses & Vendors */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-heading text-sm font-bold">
            <Building2 className="h-4 w-4 text-[var(--brand-gold)]" /> Saved Businesses ({visibleBusinesses.length})
          </div>
        </div>

        {visibleBusinesses.length ? (
          compareMode ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--ink-muted)]">
                    <th className="py-2 pr-3">Business</th>
                    <th className="py-2 pr-3">Location</th>
                    <th className="py-2 pr-3">Trust</th>
                    <th className="py-2 pr-3">Direct Contact</th>
                    <th className="py-2 pr-3">Freshness</th>
                    <th className="py-2">Folder</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleBusinesses.map((b) => (
                    <tr key={b.id} className="border-b border-[var(--border-subtle)]/60">
                      <td className="py-2.5 pr-3 font-semibold text-[var(--ink-primary)]">{b.name}</td>
                      <td className="py-2.5 pr-3 text-[var(--ink-secondary)]">
                        {[b.city, formatCountry(b.country)].filter(Boolean).join(", ")}
                      </td>
                      <td className="py-2.5 pr-3">
                        <VerificationBadge level={b.verification_level} />
                      </td>
                      <td className="py-2.5 pr-3 font-mono-tabular">
                        {b.primary_contact || "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-[var(--ink-muted)]">
                        {formatFreshness(b.freshness_days).text}
                      </td>
                      <td className="py-2.5 font-semibold text-[var(--gold-ink)]">
                        {vault.folders?.[b.id] || "Suppliers"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-2">
              {visibleBusinesses.map((b) => {
                const href = contactHref(b.primary_contact_type, b.primary_contact);
                const folderVal = vault.folders?.[b.id] || "Suppliers";
                const noteVal = vault.notes?.[b.id] || "";
                return (
                  <div
                    key={b.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 p-4 hover:border-[var(--border-gold)] transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="text-sm font-bold text-[var(--ink-primary)] truncate">{b.name}</div>
                        <div className="text-xs text-[var(--ink-muted)]">
                          {[b.suburb, b.city, formatCountry(b.country)].filter(Boolean).join(", ")}
                        </div>
                        <VerificationBadge level={b.verification_level} />
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          aria-label={`Folder for ${b.name}`}
                          value={folderVal}
                          onChange={(e) =>
                            setSavedBusinessMeta(b.id, {
                              folder: e.target.value as Exclude<VaultFolder, "All">,
                            })
                          }
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-[11px] font-medium"
                        >
                          {FOLDERS.filter((f) => f !== "All").map((f) => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => toggleSaveBusiness(b)}
                          className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:text-[var(--bad)] cursor-pointer"
                          title="Remove from Saved"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <input
                      value={noteVal}
                      onChange={(e) => setSavedBusinessMeta(b.id, { note: e.target.value })}
                      placeholder="Add private browser note (e.g. quoted price, MOQ)…"
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                    />

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {href && (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-bold text-[var(--accent-ink)]"
                        >
                          <Phone className="h-3 w-3" /> Call / Contact
                        </a>
                      )}
                      {b.primary_contact && b.primary_contact.startsWith("+") && (
                        <a
                          href={`https://wa.me/${b.primary_contact.replace(/[^0-9]/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-[11px] font-medium hover:border-[var(--border-gold)]"
                        >
                          <MessageCircle className="h-3 w-3 text-[var(--ok)]" /> WhatsApp
                        </a>
                      )}
                      {b.domain_root && (
                        <button
                          type="button"
                          onClick={() => openXrayFor(b.domain_root!)}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-[11px] font-medium hover:border-[var(--border-gold)] cursor-pointer"
                        >
                          <ShieldCheck className="h-3 w-3 text-[var(--brand-gold)]" /> X-Ray
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="py-8 text-center space-y-2.5">
            <p className="text-xs text-[var(--ink-muted)]">
              No saved businesses in <strong>{activeFolder}</strong> yet. Tap Save on any business, storefront, or maker across Chanikya Browser.
            </p>
            <button
              type="button"
              onClick={() => navigate("/search")}
              className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
            >
              Discover &amp; Save Businesses →
            </button>
          </div>
        )}
      </section>

      {/* Bookmarked Pages, Indie Launchpad Apps & Stores */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
        <div className="flex items-center gap-1.5 font-heading text-sm font-bold">
          <Bookmark className="h-4 w-4 text-[var(--brand-gold)]" /> Saved Stores, Indie Apps &amp; Pages ({vault.bookmarks.length})
        </div>
        {vault.bookmarks.length > 0 ? (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {vault.bookmarks.map((bm) => (
              <div
                key={bm.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => navigate(bm.route)}
                  className="min-w-0 text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-1 text-xs font-bold text-[var(--ink-primary)] group-hover:underline truncate">
                    {bm.title} <ExternalLink className="h-3 w-3 shrink-0 text-[var(--brand-gold)]" />
                  </div>
                  <div className="text-[10px] font-mono-tabular text-[var(--ink-muted)] truncate">{bm.route}</div>
                </button>
                <button
                  type="button"
                  onClick={() => removeBookmark(bm.id)}
                  className="rounded-lg p-1 text-[var(--ink-muted)] hover:text-[var(--bad)] cursor-pointer shrink-0"
                  title="Remove bookmark"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--ink-muted)]">
            Bookmark any indie maker, website storefront, or open bounty to reopen it in one tap inside Chanikya tabs.
          </p>
        )}
      </section>
    </div>
  );
}
