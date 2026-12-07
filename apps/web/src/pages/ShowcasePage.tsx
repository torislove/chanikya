import React, { useEffect, useState } from "react";
import { Globe, Layers, Link2, Plus, Upload } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";
import type { ShowcaseSummary } from "../types";

export function ShowcasePage() {
  const { activeTab, navigate, country } = useAppState();
  const initialQ = new URLSearchParams(activeTab.route.split("?")[1] || "").get("q") || "";
  const [profiles, setProfiles] = useState<ShowcaseSummary[]>([]);
  const [q, setQ] = useState(initialQ);
  const [ptype, setPtype] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const [createdHandle, setCreatedHandle] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [linkStatus, setLinkStatus] = useState<string | null>(null);
  const [domainStatus, setDomainStatus] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const loadProfiles = () => {
    api
      .listShowcase({ q: q.trim() || undefined, profile_type: ptype || undefined })
      .then((res) => setProfiles(res.profiles))
      .catch(() => undefined);
  };

  useEffect(() => {
    loadProfiles();
  }, [ptype]);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    try {
      const created = await api.createShowcase({
        handle: String(fd.get("handle") || "").trim().toLowerCase(),
        profile_type: String(fd.get("profile_type") || "business"),
        display_name: String(fd.get("display_name") || "").trim(),
        country: String(fd.get("country") || "").trim().toUpperCase(),
        city: String(fd.get("city") || "").trim() || null,
        primary_phone: String(fd.get("primary_phone") || "").trim() || null,
        headline: String(fd.get("headline") || "").trim() || null,
        bio: String(fd.get("bio") || "").trim() || null,
        skills: String(fd.get("skills") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setCreatedHandle(created.handle);
      loadProfiles();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not create profile");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-gold)]">
            <Layers className="h-4 w-4" /> Free Business &amp; Freelancer Pages
          </div>
          <h1 className="mt-1 font-heading text-2xl font-bold">Showcase your work and attract real customers</h1>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            100% organic ranking. Upload work samples, verify your website domain, and receive direct calls or WhatsApp leads with zero commission.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
        >
          <Plus className="h-4 w-4" /> {showCreate ? "Hide Builder" : "Create Profile"}
        </button>
      </div>

      {/* Browse Directory */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && loadProfiles()}
          placeholder="Search @handle, skill, city…"
          className="flex-1 min-w-[200px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
        />
        <select
          value={ptype}
          onChange={(e) => setPtype(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
        >
          <option value="">All profile types</option>
          <option value="business">Businesses</option>
          <option value="professional">Working professionals</option>
          <option value="student_researcher">Students &amp; researchers</option>
        </select>
        <button type="button" onClick={loadProfiles} className="rounded-xl border border-[var(--border-subtle)] px-3.5 py-1.5 text-xs font-medium hover:border-[var(--border-gold)] cursor-pointer">
          Filter
        </button>
      </div>

      {/* Builder Section */}
      {showCreate && (
        <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-4">
          <h2 className="text-sm font-semibold">Create Showcase Profile</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input name="handle" required minLength={3} maxLength={40} placeholder="Handle (adityarao)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <select name="profile_type" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                <option value="business">Business</option>
                <option value="professional">Working professional</option>
                <option value="student_researcher">Student / researcher</option>
              </select>
              <input name="display_name" required maxLength={120} placeholder="Display name" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="country" required maxLength={2} defaultValue={country === "ALL" ? "IN" : country} placeholder="Country (IN)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs uppercase" />
              <input name="city" placeholder="City" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="primary_phone" placeholder="Phone (+91…)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            </div>
            <input name="headline" maxLength={160} placeholder="Headline (e.g. Industrial & product photography)" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <textarea name="bio" maxLength={2000} rows={3} placeholder="Owner-written bio (no copied directory text)" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="skills" placeholder="Skills comma-separated (CNC, CAD, Structural Audit)" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            {formError && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-xs text-[var(--bad)]">{formError}</div>}
            <button type="submit" className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
              Publish Profile
            </button>
          </form>

          {createdHandle && (
            <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] p-3 text-xs">
                <span>Created <strong>@{createdHandle}</strong> with self-listed status. Add proof below to raise your badge.</span>
                <button type="button" onClick={() => navigate(`/u/${createdHandle}`)} className="font-semibold underline cursor-pointer">
                  Open Profile →
                </button>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    try {
                      await api.addShowcaseLink(createdHandle, {
                        kind: String(fd.get("kind")),
                        url: String(fd.get("url")),
                      });
                      setLinkStatus("Link added.");
                    } catch (err) {
                      setLinkStatus(err instanceof Error ? err.message : "Failed");
                    }
                  }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold"><Link2 className="h-3.5 w-3.5 text-[var(--accent)]" /> Add Link</div>
                  <select name="kind" className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 text-xs">
                    {["linkedin", "github", "orcid", "behance", "dribbble", "website", "youtube"].map((k) => <option key={k}>{k}</option>)}
                  </select>
                  <input name="url" required placeholder="https://…" className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 text-xs" />
                  <button type="submit" className="rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)] px-3 py-1 text-xs cursor-pointer">Add</button>
                  {linkStatus && <p className="text-[11px] text-[var(--ink-muted)]">{linkStatus}</p>}
                </form>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    try {
                      const res = await api.claimDomain(createdHandle, {
                        domain: String(fd.get("domain")),
                        method: "dns_txt",
                      });
                      setDomainStatus(res.instructions);
                    } catch (err) {
                      setDomainStatus(err instanceof Error ? err.message : "Failed");
                    }
                  }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold"><Globe className="h-3.5 w-3.5 text-[var(--accent)]" /> Claim Domain</div>
                  <input name="domain" required placeholder="yourdomain.com" className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 text-xs" />
                  <button type="submit" className="rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)] px-3 py-1 text-xs cursor-pointer">Generate DNS TXT</button>
                  {domainStatus && <p className="text-[11px] text-[var(--ink-secondary)] break-all">{domainStatus}</p>}
                </form>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold"><Upload className="h-3.5 w-3.5 text-[var(--accent)]" /> Proof of Work</div>
                  <p className="text-[11px] text-[var(--ink-muted)]">Images auto-strip EXIF &amp; GPS. Identity docs refused.</p>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const res = await api.uploadShowcaseMedia(createdHandle, file);
                        setUploadStatus(`Uploaded ${res.kind} (${Math.round(res.bytes / 1024)} KB, EXIF stripped: ${res.exif_stripped})`);
                      } catch (err) {
                        setUploadStatus(err instanceof Error ? err.message : "Upload failed");
                      }
                    }}
                    className="w-full text-[11px]"
                  />
                  {uploadStatus && <p className="text-[11px] text-[var(--ink-secondary)]">{uploadStatus}</p>}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Showcase Grid */}
      {profiles.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {profiles.map((p) => (
            <button
              key={p.handle}
              type="button"
              onClick={() => navigate(`/u/${p.handle}`)}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:border-[var(--border-gold)] transition cursor-pointer space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{p.display_name}</div>
                  <div className="font-mono-tabular text-[11px] text-[var(--accent)]">@{p.handle}</div>
                </div>
                <VerificationBadge level={p.verification_level} />
              </div>
              {p.headline && <p className="text-xs text-[var(--ink-secondary)] line-clamp-2">{p.headline}</p>}
              <div className="text-[11px] text-[var(--ink-muted)]">
                {[p.profile_type.replaceAll("_", " "), p.city, formatCountry(p.country)].filter(Boolean).join(" · ")}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--ink-muted)]">
          No published showcase profiles match yet. Click <strong>Create Profile</strong> to publish the first verified portfolio.
        </div>
      )}
    </div>
  );
}
