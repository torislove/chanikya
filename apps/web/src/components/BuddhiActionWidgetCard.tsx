import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { BuddhiActionWidget } from "../types";

export function BuddhiActionWidgetCard({ widget }: { widget: BuddhiActionWidget }) {
  const { navigate } = useAppState();
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (widget.type === "business_form") {
    return <BusinessInlineForm initial={widget.data} status={status} busy={busy} setStatus={setStatus} setBusy={setBusy} />;
  }

  if (widget.type === "job_form") {
    return <JobInlineForm initial={widget.data} status={status} busy={busy} setStatus={setStatus} setBusy={setBusy} />;
  }

  if (widget.type === "showcase_form") {
    return (
      <ShowcaseInlineForm
        initial={widget.data}
        status={status}
        busy={busy}
        setStatus={setStatus}
        setBusy={setBusy}
        onOpenProfile={(h) => navigate(`/u/${h}`)}
      />
    );
  }

  return null;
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
  const [city, setCity] = useState(String(initial.city || "Bengaluru"));
  const [country, setCountry] = useState(String(initial.country || "IN"));
  const [phone, setPhone] = useState(String(initial.phone || ""));
  const [website, setWebsite] = useState(String(initial.website || ""));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const contacts: Array<{ type: string; value: string }> = [];
      if (phone.trim()) contacts.push({ type: "phone", value: phone.trim() });
      if (website.trim()) contacts.push({ type: "website", value: website.trim() });
      const res = await api.submitBusiness({
        name,
        category_id: String(initial.category_id || "general-services"),
        country,
        city,
        contacts,
        owner_attested: true,
      });
      setStatus(`${res.detail} (ID: ${res.id})`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not submit business.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 space-y-2 text-[11px]">
      <div className="font-semibold text-[var(--ink-primary)]">List Your Business (Free)</div>
      <div className="grid grid-cols-2 gap-1.5">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Business name" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (+91...)" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="Website URL" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input required value={country} onChange={(e) => setCountry(e.target.value.toUpperCase())} maxLength={2} placeholder="Country (IN, US, UK)" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 col-span-2" />
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button type="submit" disabled={busy} className="rounded-lg bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer">
          {busy ? "Submitting…" : "List Business"}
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
      setStatus(err instanceof Error ? err.message : "Could not post job.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 space-y-2 text-[11px]">
      <div className="font-semibold text-[var(--ink-primary)]">Post a Fee-Free Job</div>
      <div className="grid grid-cols-2 gap-1.5">
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Job title" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input required value={employer} onChange={(e) => setEmployer(e.target.value)} placeholder="Company name" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input required value={applyValue} onChange={(e) => setApplyValue(e.target.value)} placeholder="Apply email or phone" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button type="submit" disabled={busy} className="rounded-lg bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer">
          {busy ? "Posting…" : "Publish Job"}
        </button>
        {status && <span className="text-[var(--ok)]">{status}</span>}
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
        profile_type: String(initial.profile_type || "business"),
        headline: headline || undefined,
        country: String(initial.country || "IN"),
        city,
        skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setStatus(`Published @${res.handle}`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not create Showcase page.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 space-y-2 text-[11px]">
      <div className="font-semibold text-[var(--ink-primary)]">Create Free Showcase Page</div>
      <div className="grid grid-cols-2 gap-1.5">
        <input required value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@handle" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Business or your name" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Headline (e.g. Custom Furniture Studio)" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 col-span-2" />
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
        <input value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Services / skills" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1" />
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button type="submit" disabled={busy} className="rounded-lg bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer">
          {busy ? "Creating…" : "Publish Page"}
        </button>
        {status && (
          <>
            <span className="text-[var(--ok)]">{status}</span>
            {handle && (
              <button type="button" onClick={() => onOpenProfile(handle.replace(/^@/, "").toLowerCase())} className="font-medium underline cursor-pointer">
                View @{handle.replace(/^@/, "").toLowerCase()} →
              </button>
            )}
          </>
        )}
      </div>
    </form>
  );
}
