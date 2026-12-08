import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowUp, Camera, ExternalLink, Globe, Link2, Plus, Rocket, Upload, Video } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";
import { VideoCallModal } from "../components/sabha/VideoCallModal";
import { StartupInvestorTabs } from "../components/showcase/StartupInvestorTabs";
import type { ShowcaseSummary } from "../types";

const PITCH_EXAMPLES = [
  {
    id: "saas",
    label: "SaaS Billing App",
    handle: "ledgerpulse-in",
    category_tag: "saas_app",
    profile_type: "business",
    display_name: "LedgerPulse GST & Billing",
    city: "Bengaluru",
    headline: "1-click GST invoicing & inventory sync for Indian shops & clinics",
    pitch_summary: "Saves 12 hrs/week on billing & WhatsApp payment reminders. 30-day free pilot.",
    bio: "Built for neighborhood retail stores, dental hospitals, and SME wholesalers. Works smoothly offline and online.",
    skills: "React, Offline Billing, GSTIN, WhatsApp API",
    cover: "/images/examples/saas-app-pitch.svg",
  },
  {
    id: "dental",
    label: "Dental Studio Portfolio",
    handle: "smilecraft-guntur",
    category_tag: "consulting_pro",
    profile_type: "professional",
    display_name: "Dr. Ananya Dental & Implant Studio",
    city: "Guntur",
    headline: "3D Guided Dental Implants, Aligners & Painless Root Canal Care",
    pitch_summary: "12+ years MDS experience, transparent treatment pricing & same-day digital scans.",
    bio: "Helping families across Guntur, Brodipet & Vijayawada get specialist dental care with direct booking.",
    skills: "Implantology, Orthodontics, Digital Smile Design",
    cover: "/images/examples/dental-clinic.webp",
  },
  {
    id: "cnc",
    label: "CNC Workshop",
    handle: "deccan-5axis-cnc",
    category_tag: "hardware_maker",
    profile_type: "business",
    display_name: "Deccan Precision 5-Axis CNC",
    city: "Pune",
    headline: "ISO 9001 Stainless Valve & Aerospace Component Manufacturing",
    pitch_summary: "Zero-defect precision batch machining · MOQ 50 pcs · Global export ready.",
    bio: "Precision CNC turning and 5-axis milling facility delivering rapid prototypes and production runs.",
    skills: "5-Axis CNC, SS316 Valves, ISO 9001, CAD/CAM",
    cover: "/images/examples/cnc-workshop.webp",
  },
  {
    id: "bakery",
    label: "Artisan Bakery",
    handle: "harvest-oven-hyd",
    category_tag: "indie_app",
    profile_type: "business",
    display_name: "Harvest Oven Artisan Bakery",
    city: "Hyderabad",
    headline: "Fresh Sourdough, Corporate Gift Hampers & Custom Celebrations",
    pitch_summary: "Same-day local delivery & bulk B2B cafe pastries for offices & events.",
    bio: "Handcrafted fresh pastries baked daily with natural butter and zero preservatives.",
    skills: "Corporate Gifting, Sourdough, Same-Day Delivery",
    cover: "/images/examples/local-bakery.webp",
  },
];

function fallbackCoverFor(categoryTag?: string | null): string {
  switch (categoryTag) {
    case "saas_app":
    case "ai_tool":
      return "/images/examples/saas-app-pitch.svg";
    case "hardware_maker":
      return "/images/examples/cnc-workshop.webp";
    case "consulting_pro":
      return "/images/examples/dental-clinic.webp";
    case "design_agency":
      return "/images/examples/local-bakery.webp";
    default:
      return "/images/examples/pro-portfolio.webp";
  }
}

const LAUNCH_CATEGORIES = [
  { id: "", label: "All Launches & Makers" },
  { id: "saas_app", label: "SaaS & Business Apps" },
  { id: "ai_tool", label: "AI Tools & Copilots" },
  { id: "indie_app", label: "Indie Products" },
  { id: "design_agency", label: "Design & Dev Studios" },
  { id: "hardware_maker", label: "Hardware & Makers" },
  { id: "consulting_pro", label: "Pro Services & CAs" },
];

export function ShowcasePage({ initialTab = "all" }: { initialTab?: "all" | "pitches" | "investors" }) {
  const { t } = useTranslation();
  const { activeTab, navigate, country } = useAppState();
  const [hubTab, setHubTab] = useState<"all" | "pitches" | "investors">(initialTab);
  const initialQ = new URLSearchParams(activeTab.route.split("?")[1] || "").get("q") || "";
  const [profiles, setProfiles] = useState<ShowcaseSummary[]>([]);
  const [q, setQ] = useState(initialQ);
  const [ptype, setPtype] = useState("");
  const [categoryTag, setCategoryTag] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [activeCall, setActiveCall] = useState<{ roomId: string; title: string } | null>(null);

  const [pitchHandle, setPitchHandle] = useState("");
  const [pitchCat, setPitchCat] = useState("saas_app");
  const [pitchType, setPitchType] = useState("business");
  const [pitchName, setPitchName] = useState("");
  const [pitchCity, setPitchCity] = useState("");
  const [pitchHeadline, setPitchHeadline] = useState("");
  const [pitchSummary, setPitchSummary] = useState("");
  const [pitchBio, setPitchBio] = useState("");
  const [pitchSkills, setPitchSkills] = useState("");
  const [pitchCoverPreset, setPitchCoverPreset] = useState("/images/examples/saas-app-pitch.svg");
  const [pitchCoverFile, setPitchCoverFile] = useState<File | undefined>(undefined);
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
        handle: pitchHandle.trim().toLowerCase(),
        profile_type: pitchType,
        category_tag: pitchCat,
        display_name: pitchName.trim(),
        country: String(fd.get("country") || "").trim().toUpperCase(),
        city: pitchCity.trim() || null,
        primary_phone: String(fd.get("primary_phone") || "").trim() || null,
        headline: pitchHeadline.trim() || null,
        pitch_summary: pitchSummary.trim() || null,
        live_url: String(fd.get("live_url") || "").trim() || null,
        cover_image_url: pitchCoverPreset || null,
        bio: pitchBio.trim() || null,
        skills: pitchSkills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      if (pitchCoverFile) {
        await api.uploadShowcaseMedia(created.handle, pitchCoverFile).catch(() => undefined);
      }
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
            <Rocket className="h-4 w-4" /> {t("pitch_hero_badge", "PITCH & APPS SHOWCASE · FREE WITH PHOTOS")}
          </div>
          <h1 className="mt-1.5 font-heading text-2xl sm:text-4xl font-bold">
            {t("pitch_hero_title", "Show Your Work, App, Clinic or Factory With Photos")}
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs sm:text-sm opacity-85">
            {t("pitch_hero_explain", "Pick a 1-click beginner example below or upload your cover photo and start getting customers free.")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-bold text-[var(--accent-ink)] cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" /> {showCreate ? "Hide Pitch Builder" : t("pitch_btn_launch", "Pitch Your Work / App")}
        </button>
      </header>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "all", label: "All Work & Apps Showcase" },
          { id: "pitches", label: "Startup Pitches (₹200 Verified)" },
          { id: "investors", label: "Angel Investors & VCs" },
        ].map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setHubTab(tb.id as typeof hubTab)}
            className={`rounded-full border px-4 py-2 text-xs font-bold cursor-pointer transition ${
              hubTab === tb.id
                ? "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {hubTab !== "all" ? (
        <StartupInvestorTabs
          mode={hubTab}
          onStartVideoCall={(targetName, targetHandle) => {
            api
              .createRtcRoom({
                title: `${targetName} · Live Pitch Call`,
                host_name: "Chanikya Investor / Visitor",
                profile_slug: targetHandle,
                call_mode: "video",
              })
              .then((r) => setActiveCall({ roomId: r.room_id, title: r.title }))
              .catch(() => undefined);
          }}
        />
      ) : (
        <>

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

      {/* Visual 1-Click Beginner Pitch Examples + Pre-Launch Cover Photo */}
      {showCreate && (
        <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold">Pitch a Free App, Clinic, Factory or Work Portfolio With Photos</h2>
            <span className="text-xs font-semibold text-[var(--brand-gold)]">{t("pitch_load_example", "Try Beginner Example:")}</span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {PITCH_EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setPitchHandle(`${ex.handle}-${Math.floor(100 + Math.random() * 899)}`);
                  setPitchCat(ex.category_tag);
                  setPitchType(ex.profile_type);
                  setPitchName(ex.display_name);
                  setPitchCity(ex.city);
                  setPitchHeadline(ex.headline);
                  setPitchSummary(ex.pitch_summary);
                  setPitchBio(ex.bio);
                  setPitchSkills(ex.skills);
                  setPitchCoverPreset(ex.cover);
                }}
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-left hover:border-[var(--border-gold)] transition cursor-pointer"
              >
                <img src={ex.cover} alt={ex.label} className="h-24 w-full object-cover" />
                <div className="p-2 text-xs font-semibold text-[var(--ink-primary)]">+ Load {ex.label}</div>
              </button>
            ))}
          </div>

          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input name="handle" required minLength={3} maxLength={40} value={pitchHandle} onChange={(e) => setPitchHandle(e.target.value)} placeholder="Unique @handle (e.g. my-saas)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <select name="category_tag" value={pitchCat} onChange={(e) => setPitchCat(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                {LAUNCH_CATEGORIES.filter((c) => c.id).map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
              <select name="profile_type" value={pitchType} onChange={(e) => setPitchType(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                <option value="business">Startup / Business / Clinic</option>
                <option value="professional">Indie Maker / Freelancer / Pro</option>
                <option value="student_researcher">Student / Researcher</option>
              </select>
              <input name="display_name" required maxLength={120} value={pitchName} onChange={(e) => setPitchName(e.target.value)} placeholder="App / Studio / Clinic Name *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="country" required maxLength={2} defaultValue={country === "ALL" ? "IN" : country} placeholder="Country (IN)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs uppercase" />
              <input name="city" value={pitchCity} onChange={(e) => setPitchCity(e.target.value)} placeholder="City" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="live_url" placeholder="Live App / Website URL (https://…)" className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="primary_phone" placeholder="WhatsApp / Contact (+91…)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
              <img src={pitchCoverPreset} alt="Cover preview" className="h-14 w-24 rounded-lg object-cover border border-[var(--border-gold)] shrink-0" />
              <div className="flex-1 space-y-1.5 min-w-[200px]">
                <div className="font-semibold text-[var(--ink-primary)]">Cover Photo for Your Pitch Card</div>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 font-semibold text-[var(--gold-ink)] cursor-pointer">
                    <Camera className="h-3.5 w-3.5" />
                    <span>{pitchCoverFile ? pitchCoverFile.name : "Upload Your Photo / Screenshot"}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPitchCoverFile(e.target.files?.[0])} className="hidden" />
                  </label>
                </div>
              </div>
            </div>

            <input name="headline" maxLength={160} value={pitchHeadline} onChange={(e) => setPitchHeadline(e.target.value)} placeholder="1-line Elevator Pitch (e.g. Offline GST billing copilot for shops & clinics)" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="pitch_summary" maxLength={320} value={pitchSummary} onChange={(e) => setPitchSummary(e.target.value)} placeholder="Why customers love it / key result (e.g. Saves 12 hrs/week · Free pilot available)" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <textarea name="bio" maxLength={2000} rows={3} value={pitchBio} onChange={(e) => setPitchBio(e.target.value)} placeholder="Describe what you built or offer, who it helps, pricing, and experience…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="skills" value={pitchSkills} onChange={(e) => setPitchSkills(e.target.value)} placeholder="Tags comma-separated (React, Dental Implants, GST Billing, CNC)" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            {formError && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-xs text-[var(--bad)]">{formError}</div>}
            <button type="submit" className="rounded-full bg-[var(--accent)] px-6 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer">
              Publish Pitch With Photo (Free)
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
            <article key={p.handle} className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-gold)] transition">
              <button type="button" onClick={() => navigate(`/u/${p.handle}`)} className="block w-full aspect-[16/9] overflow-hidden bg-[var(--bg-canvas)] cursor-pointer">
                <img
                  src={p.cover_url || fallbackCoverFor(p.category_tag)}
                  alt={p.display_name}
                  className="h-full w-full object-cover hover:scale-[1.02] transition"
                  loading="lazy"
                />
              </button>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-3.5">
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
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--ink-muted)]">
          No indie launches or portfolios match yet. Click <strong>Launch Your App / Work</strong> to pitch first!
        </div>
      )}
        </>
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
