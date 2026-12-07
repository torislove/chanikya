import React, { useEffect, useState } from "react";
import { ArrowUp, ExternalLink, Globe, Link2, Plus, Rocket, Upload, Video } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";
import { VideoCallModal } from "../components/sabha/VideoCallModal";
import type { ShowcaseSummary } from "../types";

const LAUNCH_CATEGORIES = [
  { id: "", label: "All Launches & Makers" },
  { id: "saas_app", label: "SaaS & Business Apps" },
  { id: "ai_tool", label: "AI Tools & Copilots" },
  { id: "indie_app", label: "Indie Products" },
  { id: "design_agency", label: "Design & Dev Studios" },
  { id: "hardware_maker", label: "Hardware & Makers" },
  { id: "consulting_pro", label: "Pro Services & CAs" },
];

export function ShowcasePage() {
  const { activeTab, navigate, country } = useAppState();
  const initialQ = new URLSearchParams(activeTab.route.split("?")[1] || "").get("q") || "";
  const [profiles, setProfiles] = useState<ShowcaseSummary[]>([]);
  const [q, setQ] = useState(initialQ);
  const [ptype, setPtype] = useState("");
  const [categoryTag, setCategoryTag] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [activeCall, setActiveCall] = useState<{ roomId: string; title: string } | null>(null);

  const [createdHandle, setCreatedHandle] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [linkStatus, setLinkStatus] = useState<string | null>(null);
  const [domainStatus, setDomainStatus] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const loadProfiles = () => {
    api
      .listShowcase({ q: q.trim() || undefined, profile_type: ptype || undefined, category_tag: categoryTag || undefined })
      .then((res) => setProfiles(res.profiles))
      .catch(() => undefined);
  };

  useEffect(() => {
    loadProfiles();
  }, [ptype, categoryTag]);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    try {
      const created = await api.createShowcase({
        handle: String(fd.get("handle") || "").trim().toLowerCase(),
        profile_type: String(fd.get("profile_type") || "business"),
        category_tag: String(fd.get("category_tag") || "indie_app"),
        display_name: String(fd.get("display_name") || "").trim(),
        country: String(fd.get("country") || "").trim().toUpperCase(),
        city: String(fd.get("city") || "").trim() || null,
        primary_phone: String(fd.get("primary_phone") || "").trim() || null,
        headline: String(fd.get("headline") || "").trim() || null,
        pitch_summary: String(fd.get("pitch_summary") || "").trim() || null,
        live_url: String(fd.get("live_url") || "").trim() || null,
        bio: String(fd.get("bio") || "").trim() || null,
        skills: String(fd.get("skills") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setCreatedHandle(created.handle);
      loadProfiles();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not launch showcase");
    }
  };

  const handleUpvote = async (handle: string) => {
    try {
      const res = await api.upvoteShowcase(handle);
      setProfiles((prev) => prev.map((p) => (p.handle === handle ? { ...p, upvotes: res.upvotes } : p)));
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[var(--workspace-obsidian)] p-6 sm:p-8 text-[var(--workspace-pearl)]">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--brand-gold)]">
            <Rocket className="h-4 w-4" /> Chanikya Launchpad · Free Indie Apps, Startups &amp; Pro Portfolios
          </div>
          <h1 className="mt-1.5 font-heading text-2xl sm:text-4xl font-bold">
            Pitch your apps, work &amp; services — get buyers free
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs sm:text-sm opacity-80">
            100% organic discovery. Launch SaaS apps, AI tools, design studios, or student projects, collect upvotes, run live screen-share demos via HD Video Call, and convert leads with 0% commission.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-bold text-[var(--accent-ink)] cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" /> {showCreate ? "Hide Pitch Builder" : "Launch Your App / Work"}
        </button>
      </header>

      {/* Filter Categories */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {LAUNCH_CATEGORIES.map((cat) => (
            <button
              key={cat.id || "all"}
              type="button"
              onClick={() => setCategoryTag(cat.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
                categoryTag === cat.id
                  ? "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadProfiles()}
            placeholder="Search indie apps, @handles, skills, cities…"
            className="flex-1 min-w-[200px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          />
          <select
            value={ptype}
            onChange={(e) => setPtype(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          >
            <option value="">All creators</option>
            <option value="business">Businesses &amp; Startups</option>
            <option value="professional">Working Professionals</option>
            <option value="student_researcher">Students &amp; Indie Makers</option>
          </select>
          <button type="button" onClick={loadProfiles} className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer">
            Search Launchpad
          </button>
        </div>
      </div>

      {/* Launch / Pitch Builder */}
      {showCreate && (
        <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-4">
          <h2 className="font-heading text-base font-bold">Pitch a Free App, Product, Studio or Portfolio</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input name="handle" required minLength={3} maxLength={40} placeholder="Unique @handle (e.g. my-saas)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <select name="category_tag" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                {LAUNCH_CATEGORIES.filter((c) => c.id).map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
              <select name="profile_type" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                <option value="business">Startup / Business</option>
                <option value="professional">Indie Maker / Freelancer</option>
                <option value="student_researcher">Student / Researcher</option>
              </select>
              <input name="display_name" required maxLength={120} placeholder="App / Studio / Your Name *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="country" required maxLength={2} defaultValue={country === "ALL" ? "IN" : country} placeholder="Country (IN)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs uppercase" />
              <input name="city" placeholder="City" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="live_url" placeholder="Live App / Demo URL (https://…)" className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="primary_phone" placeholder="WhatsApp / Contact (+91…)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            </div>
            <input name="headline" maxLength={160} placeholder="1-line Elevator Pitch (e.g. Offline GST billing copilot for kirana & wholesalers)" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="pitch_summary" maxLength={320} placeholder="Why customers love it / key metric (e.g. Saves 12 hrs/week · Free pilot available)" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <textarea name="bio" maxLength={2000} rows={3} placeholder="Describe what you built, who it helps, pricing/pilot offer, and achievements…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="skills" placeholder="Stack & tags comma-separated (React, AI, GST Billing, Figma)" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            {formError && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-xs text-[var(--bad)]">{formError}</div>}
            <button type="submit" className="rounded-full bg-[var(--accent)] px-6 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer">
              Launch Live on Chanikya
            </button>
          </form>

          {createdHandle && (
            <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] p-3 text-xs">
                <span>Launched <strong>@{createdHandle}</strong> live! Add screenshots, links or verify your domain below:</span>
                <button type="button" onClick={() => navigate(`/u/${createdHandle}`)} className="font-semibold underline cursor-pointer">
                  Open Launch Page →
                </button>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    try {
                      await api.addShowcaseLink(createdHandle, { kind: String(fd.get("kind")), url: String(fd.get("url")) });
                      setLinkStatus("Link added.");
                    } catch (err) {
                      setLinkStatus(err instanceof Error ? err.message : "Failed");
                    }
                  }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold"><Link2 className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Add App / Repo Link</div>
                  <select name="kind" className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 text-xs">
                    {["website", "github", "youtube", "linkedin", "dribbble", "behance"].map((k) => <option key={k}>{k}</option>)}
                  </select>
                  <input name="url" required placeholder="https://…" className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 text-xs" />
                  <button type="submit" className="rounded-lg bg-[var(--accent)] px-3 py-1 text-xs font-bold text-[var(--accent-ink)] cursor-pointer">Add Link</button>
                  {linkStatus && <p className="text-[11px] text-[var(--ink-muted)]">{linkStatus}</p>}
                </form>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    try {
                      const res = await api.claimDomain(createdHandle, { domain: String(fd.get("domain")), method: "dns_txt" });
                      setDomainStatus(res.instructions);
                    } catch (err) {
                      setDomainStatus(err instanceof Error ? err.message : "Failed");
                    }
                  }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold"><Globe className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Verify Custom Domain</div>
                  <input name="domain" required placeholder="yourapp.com" className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 text-xs" />
                  <button type="submit" className="rounded-lg border border-[var(--border-subtle)] px-3 py-1 text-xs font-semibold cursor-pointer">Generate DNS TXT</button>
                  {domainStatus && <p className="text-[11px] text-[var(--ink-secondary)] break-all">{domainStatus}</p>}
                </form>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold"><Upload className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> App Screenshots / Work</div>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const res = await api.uploadShowcaseMedia(createdHandle, file);
                        setUploadStatus(`Uploaded (${Math.round(res.bytes / 1024)} KB)`);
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

      {/* Launchpad Feed Cards */}
      {profiles.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {profiles.map((p) => (
            <article key={p.handle} className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 hover:border-[var(--border-gold)] transition space-y-3.5">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" onClick={() => navigate(`/u/${p.handle}`)} className="text-start cursor-pointer">
                    <div className="font-heading text-base font-bold text-[var(--ink-primary)] hover:underline">{p.display_name}</div>
                    <div className="font-mono-tabular text-[11px] text-[var(--gold-ink)]">@{p.handle} · {(p.category_tag || "indie_app").replaceAll("_", " ").toUpperCase()}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleUpvote(p.handle)}
                    className="inline-flex flex-col items-center rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--gold-ink)] hover:opacity-90 cursor-pointer shrink-0"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                    <span className="font-mono-tabular">{p.upvotes ?? 0}</span>
                  </button>
                </div>

                {p.headline && <p className="text-xs font-semibold text-[var(--ink-primary)]">{p.headline}</p>}
                {p.pitch_summary && <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{p.pitch_summary}</p>}
                {p.help_signal && p.help_signal !== "none" && (
                  <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px]">
                    <span className="font-bold text-[var(--gold-ink)]">
                      {p.help_signal === "need_backup" ? "Need Backup" : p.help_signal === "can_help" ? "Can Help Peers" : "Available for Sprint"}
                    </span>
                    {p.help_topic && <span className="text-[var(--ink-secondary)]"> · {p.help_topic}</span>}
                  </div>
                )}

                {p.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {p.skills.slice(0, 4).map((s) => (
                      <span key={s} className="rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                  <span>{[p.city, formatCountry(p.country)].filter(Boolean).join(" · ")}</span>
                  <VerificationBadge level={p.verification_level} />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigate(`/u/${p.handle}`)}
                    className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-[11px] font-bold text-[var(--accent-ink)] cursor-pointer"
                  >
                    View Pitch →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      api.createRtcRoom({
                        title: `${p.display_name} · Live Product Pitch`,
                        host_name: "Visitor",
                        call_mode: "video",
                      }).then((room) => setActiveCall({ roomId: room.room_id, title: room.title })).catch(() => undefined);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1.5 text-[11px] font-semibold text-[var(--gold-ink)] cursor-pointer"
                  >
                    <Video className="h-3 w-3" /> Pitch Call
                  </button>
                  {p.live_url && (
                    <a
                      href={p.live_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:border-[var(--border-gold)] ms-auto"
                    >
                      <ExternalLink className="h-3 w-3" /> Try App
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--ink-muted)]">
          No indie launches or portfolios match yet. Click <strong>Launch Your App / Work</strong> to pitch first!
        </div>
      )}

      {activeCall && (
        <VideoCallModal
          roomId={activeCall.roomId}
          title={activeCall.title}
          displayName="Visitor"
          onClose={() => setActiveCall(null)}
        />
      )}
    </div>
  );
}
