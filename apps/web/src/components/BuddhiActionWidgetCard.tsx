import { useState } from "react";
import { CheckCircle2, Download, FileText, Printer } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { BuddhiActionWidget, PatraResumeDraft } from "../types";

export function BuddhiActionWidgetCard({ widget }: { widget: BuddhiActionWidget }) {
  const { saveKoshaNote, navigate } = useAppState();
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (widget.type === "patra_resume") {
    return <PatraInlineCard initial={widget.data as unknown as PatraResumeDraft} />;
  }

  if (widget.type === "kosha_note") {
    return <KoshaInlineCard initialTitle={String(widget.data.title || "")} initialBody={String(widget.data.body || "")} onSave={saveKoshaNote} onOpenVault={() => navigate("/vault")} />;
  }

  if (widget.type === "business_form") {
    return <BusinessInlineForm initial={widget.data} status={status} busy={busy} setStatus={setStatus} setBusy={setBusy} />;
  }

  if (widget.type === "job_form") {
    return <JobInlineForm initial={widget.data} status={status} busy={busy} setStatus={setStatus} setBusy={setBusy} />;
  }

  if (widget.type === "showcase_form") {
    return <ShowcaseInlineForm initial={widget.data} status={status} busy={busy} setStatus={setStatus} setBusy={setBusy} onOpenProfile={(h) => navigate(`/u/${h}`)} />;
  }

  return null;
}

function PatraInlineCard({ initial }: { initial: PatraResumeDraft }) {
  const [name, setName] = useState(initial.name || "Aarav Sharma");
  const [label, setLabel] = useState(initial.label || "Specialist");
  const [city, setCity] = useState(initial.city || "Bengaluru");
  const [country, setCountry] = useState(initial.country || "IN");
  const [email, setEmail] = useState(initial.email || "");
  const [phone, setPhone] = useState(initial.phone || "");
  const [summary, setSummary] = useState(initial.summary || "");
  const [skillsText, setSkillsText] = useState((initial.skills || []).join(", "));
  const [expRole, setExpRole] = useState(initial.experience?.[0]?.role || label);
  const [expOrg, setExpOrg] = useState(initial.experience?.[0]?.company || "Project / Apprenticeship");
  const [expPeriod, setExpPeriod] = useState(initial.experience?.[0]?.period || "2024 – Present");
  const [expSummary, setExpSummary] = useState(initial.experience?.[0]?.summary || "");

  const skills = skillsText.split(",").map((s) => s.trim()).filter(Boolean);

  const downloadJson = () => {
    const doc = {
      $schema: "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
      basics: { name, label, email, phone, summary, location: { city, countryCode: country } },
      skills: [{ name: "Core Skills", keywords: skills }],
      work: [{ name: expOrg, position: expRole, startDate: expPeriod, summary: expSummary }],
      education: initial.education || [],
    };
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(name || "patra").toLowerCase().replace(/\s+/g, "-")}-patra-resume.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const printPdf = () => {
    const win = window.open("", "_blank", "width=820,height=920");
    if (!win) return;
    const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));
    win.document.write(`<!doctype html><html><head><title>${esc(name)} — Patra ATS Resume</title>
<style>body{font-family:system-ui,Segoe UI,sans-serif;max-width:720px;margin:36px auto;color:#111;line-height:1.5;font-size:13px}h1{margin:0;font-size:22px}h2{font-size:12px;text-transform:uppercase;letter-spacing:.12em;border-bottom:1px solid #ccc;padding-bottom:4px;margin-top:18px}.meta{color:#444;margin-top:4px}</style>
</head><body><h1>${esc(name)}</h1><div class="meta">${esc(label)} · ${esc(city)}, ${esc(country)} ${email ? `· ${esc(email)}` : ""} ${phone ? `· ${esc(phone)}` : ""}</div>
<h2>Summary</h2><p>${esc(summary)}</p>
<h2>Skills</h2><p>${esc(skills.join(" · "))}</p>
<h2>Experience</h2><p><strong>${esc(expRole)}</strong> — ${esc(expOrg)} (${esc(expPeriod)})<br/>${esc(expSummary)}</p>
</body></html>`);
    win.document.close();
    win.print();
  };

  return (
    <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--bg-elevated)]/85 p-3 space-y-2 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[var(--accent)]">
          <FileText className="h-3.5 w-3.5" /> Patra ATS Resume Builder
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Target role" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={country} onChange={(e) => setCountry(e.target.value.toUpperCase())} placeholder="Country (IN)" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
      </div>
      <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} placeholder="Professional summary" className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
      <input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="Comma-separated skills" className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
      <div className="grid grid-cols-3 gap-1">
        <input value={expRole} onChange={(e) => setExpRole(e.target.value)} placeholder="Role" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={expOrg} onChange={(e) => setExpOrg(e.target.value)} placeholder="Company" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={expPeriod} onChange={(e) => setExpPeriod(e.target.value)} placeholder="Period" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
      </div>
      <input value={expSummary} onChange={(e) => setExpSummary(e.target.value)} placeholder="Outcome / impact line" className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
      <div className="flex flex-wrap gap-1.5 pt-1">
        <button type="button" onClick={printPdf} className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 font-semibold text-[var(--accent-ink)] cursor-pointer">
          <Printer className="h-3 w-3" /> Print / Save PDF
        </button>
        <button type="button" onClick={downloadJson} className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-gold)] px-2.5 py-1.5 font-medium text-[var(--accent)] cursor-pointer">
          <Download className="h-3 w-3" /> JSON Resume
        </button>
      </div>
    </div>
  );
}

function KoshaInlineCard({
  initialTitle,
  initialBody,
  onSave,
  onOpenVault,
}: {
  initialTitle: string;
  initialBody: string;
  onSave: (title: string, body: string) => void;
  onOpenVault: () => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const [saved, setSaved] = useState(false);

  return (
    <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--bg-elevated)]/85 p-3 space-y-2 text-[11px]">
      <div className="font-bold uppercase tracking-wider text-[var(--info)]">Kosha Markdown Study Note</div>
      <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 font-mono-tabular" />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            onSave(title, body);
            setSaved(true);
          }}
          className="rounded-lg bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--accent-ink)] cursor-pointer"
        >
          {saved ? "Saved to Kosha" : "Save Offline Note"}
        </button>
        {saved && (
          <button type="button" onClick={onOpenVault} className="text-[var(--accent)] hover:underline cursor-pointer">
            Open Kosha Vault →
          </button>
        )}
      </div>
    </div>
  );
}

function BusinessInlineForm({
  initial,
  status,
  busy,
  setStatus,
  setBusy,
}: {
  initial: Record<string, unknown>;
  status: string | null;
  busy: boolean;
  setStatus: (s: string | null) => void;
  setBusy: (b: boolean) => void;
}) {
  const [name, setName] = useState(String(initial.name || ""));
  const [city, setCity] = useState(String(initial.city || "Pune"));
  const [country, setCountry] = useState(String(initial.country || "IN"));
  const [phone, setPhone] = useState(String(initial.phone || ""));
  const [website, setWebsite] = useState(String(initial.website || ""));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await api.submitBusiness({
        submission_type: "new_business",
        name,
        category_id: String(initial.category_id || "general-services"),
        country,
        city,
        phone: phone || undefined,
        website: website || undefined,
      });
      setStatus(`${res.detail} (ID: ${res.id})`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not submit business.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-[var(--border-gold)] bg-[var(--bg-elevated)]/85 p-3 space-y-2 text-[11px]">
      <div className="font-bold uppercase tracking-wider text-[var(--u-artha)]">Add / Claim Business (Zero Ad Fee)</div>
      <div className="grid grid-cols-2 gap-1.5">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Business name" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (+91...)" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="Website URL" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input required value={country} onChange={(e) => setCountry(e.target.value.toUpperCase())} maxLength={3} placeholder="Country (IN, US, AE)" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 col-span-2" />
      </div>
      <div className="flex items-center gap-2">
        <button type="submit" disabled={busy} className="rounded-lg bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer">
          {busy ? "Submitting…" : `Submit (${country})`}
        </button>
        {status && <span className="inline-flex items-center gap-1 text-[var(--ok)]"><CheckCircle2 className="h-3 w-3" /> {status}</span>}
      </div>
    </form>
  );
}

function JobInlineForm({
  initial,
  status,
  busy,
  setStatus,
  setBusy,
}: {
  initial: Record<string, unknown>;
  status: string | null;
  busy: boolean;
  setStatus: (s: string | null) => void;
  setBusy: (b: boolean) => void;
}) {
  const [title, setTitle] = useState(String(initial.title || ""));
  const [employer, setEmployer] = useState(String(initial.employer_name || ""));
  const [city, setCity] = useState(String(initial.city || "Bengaluru"));
  const [applyValue, setApplyValue] = useState(String(initial.apply_value || ""));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await api.createJob({
        title,
        employer_name: employer,
        country: String(initial.country || "IN"),
        city,
        job_type: String(initial.job_type || "full_time"),
        description: `${title} role with direct fee-free employer apply channel.`,
        apply_channel: applyValue.includes("@") ? "email" : "phone",
        apply_value: applyValue || "careers@example.org",
      });
      setStatus(`${res.detail} (ID: ${res.id})`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not post role.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-[var(--border-gold)] bg-[var(--bg-elevated)]/85 p-3 space-y-2 text-[11px]">
      <div className="font-bold uppercase tracking-wider text-[var(--u-karya)]">Post Fee-Free Role (Kārya)</div>
      <div className="grid grid-cols-2 gap-1.5">
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Role title" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input required value={employer} onChange={(e) => setEmployer(e.target.value)} placeholder="Company / shop" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input required value={applyValue} onChange={(e) => setApplyValue(e.target.value)} placeholder="Direct email or phone" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
      </div>
      <div className="flex items-center gap-2">
        <button type="submit" disabled={busy} className="rounded-lg bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer">
          {busy ? "Posting…" : "Publish Role"}
        </button>
        {status && <span className="inline-flex items-center gap-1 text-[var(--ok)]">{status}</span>}
      </div>
    </form>
  );
}

function ShowcaseInlineForm({
  initial,
  status,
  busy,
  setStatus,
  setBusy,
  onOpenProfile,
}: {
  initial: Record<string, unknown>;
  status: string | null;
  busy: boolean;
  setStatus: (s: string | null) => void;
  setBusy: (b: boolean) => void;
  onOpenProfile: (handle: string) => void;
}) {
  const [handle, setHandle] = useState(String(initial.handle || ""));
  const [displayName, setDisplayName] = useState(String(initial.display_name || ""));
  const [headline, setHeadline] = useState(String(initial.headline || ""));
  const [city, setCity] = useState(String(initial.city || "Bengaluru"));
  const [skills, setSkills] = useState(String(initial.skills || ""));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const cleanHandle = handle.replace(/^@/, "").toLowerCase();
      const res = await api.createShowcase({
        handle: cleanHandle,
        display_name: displayName,
        profile_type: String(initial.profile_type || "freelancer"),
        headline: headline || undefined,
        country: String(initial.country || "IN"),
        city,
        skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setStatus(`Published @${res.handle} (${res.verification_level})`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not create Showcase profile.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-[var(--border-gold)] bg-[var(--bg-elevated)]/85 p-3 space-y-2 text-[11px]">
      <div className="font-bold uppercase tracking-wider text-[var(--u-showcase)]">Enroll @handle Showcase Profile</div>
      <div className="grid grid-cols-2 gap-1.5">
        <input required value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@handle" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Display name" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Headline (e.g. CNC Specialist)" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 col-span-2" />
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Skills (comma separated)" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button type="submit" disabled={busy} className="rounded-lg bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer">
          {busy ? "Enrolling…" : "Publish Showcase"}
        </button>
        {status && (
          <>
            <span className="text-[var(--ok)]">{status}</span>
            {handle && (
              <button type="button" onClick={() => onOpenProfile(handle.replace(/^@/, "").toLowerCase())} className="text-[var(--accent)] hover:underline cursor-pointer">
                View @{handle.replace(/^@/, "").toLowerCase()} →
              </button>
            )}
          </>
        )}
      </div>
    </form>
  );
}
